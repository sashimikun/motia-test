import { StateGraph, START, END } from '@langchain/langgraph';
import { ChatOpenAI } from '@langchain/openai';
import { GithubService } from './github';
import * as path from 'path';

// The structured output we want to generate
interface RepoAnalysis {
  summary: string;
  language: string;
  frameworks: string[];
  setup_instructions: string;
  key_files: { file: string; explanation: string }[];
}

// The state for our LangGraph agent
interface AgentState {
  localPath: string;
  repoStructure?: string[];
  readmeContent?: string;
  keyFiles?: string[];
  fileContents?: { file: string; content: string }[];
  analysis?: RepoAnalysis;
}

export class LangGraphService {
  private workflow: StateGraph<AgentState>;
  private llm = new ChatOpenAI({ modelName: 'gpt-4', temperature: 0 });
  private githubService = new GithubService();

  constructor() {
    this.workflow = new StateGraph({
      channels: {
        localPath: { value: (x, y) => y, default: () => '' },
        repoStructure: { value: (x, y) => y, default: () => undefined },
        readmeContent: { value: (x, y) => y, default: () => undefined },
        keyFiles: { value: (x, y) => y, default: () => undefined },
        fileContents: { value: (x, y) => y, default: () => undefined },
        analysis: { value: (x, y) => y, default: () => undefined },
      },
    });
    this.defineWorkflow();
  }

  private defineWorkflow() {
    this.workflow
      // Read the README file and get the repository structure
      .addNode('read_initial_info', async (state: AgentState) => {
        const [readmeContent, repoStructure] = await Promise.all([
          this.githubService.getReadmeContent(state.localPath),
          this.githubService.getRepoStructure(state.localPath),
        ]);
        return {
          readmeContent: readmeContent || 'README not found',
          repoStructure,
        };
      })
      // Identify the key files to analyze
      .addNode('identify_key_files', async (state: AgentState) => {
        const prompt = `
          Based on the following README content and file structure, identify the key files for understanding this repository.
          Return a JSON array of file paths.

          README:
          ${state.readmeContent}

          File Structure:
          ${JSON.stringify(state.repoStructure, null, 2)}
        `;
        const response = await this.llm.invoke(prompt);
        try {
          const keyFiles = JSON.parse(response.content as string);
          return { keyFiles };
        } catch (error) {
          console.error('Failed to parse key files from LLM response', error);
          return { keyFiles: [] }; // Return empty array to prevent crash
        }
      })
      // Read the content of the key files
      .addNode('analyze_files', async (state: AgentState) => {
        if (!state.keyFiles) return {};
        const fileContents = await Promise.all(
          state.keyFiles.map(async (file) => {
            const content = await this.githubService.readFileContent(
              path.join(state.localPath, file)
            );
            return { file, content };
          })
        );
        return { fileContents };
      })
      // Synthesize the final analysis
      .addNode('synthesize_analysis', async (state: AgentState) => {
        const prompt = `
          Analyze the following repository information and generate a structured JSON output.

          README:
          ${state.readmeContent}

          File Structure:
          ${JSON.stringify(state.repoStructure, null, 2)}

          Key File Contents:
          ${JSON.stringify(state.fileContents, null, 2)}

          Generate a JSON object with the following structure:
          {
            "summary": "A high-level overview of the project's purpose and functionality.",
            "language": "The primary programming language used.",
            "frameworks": ["A list of the key frameworks and libraries detected."],
            "setup_instructions": "A summary of how to set up and run the project.",
            "key_files": [{ "file": "file_path", "explanation": "A brief explanation of the file's role." }]
          }
        `;
        const response = await this.llm.invoke(prompt);
        try {
          const analysis = JSON.parse(response.content as string);
          return { analysis };
        } catch (error) {
          console.error('Failed to parse analysis from LLM response', error);
          // Return a partial analysis with an error message
          return {
            analysis: {
              summary: 'Failed to generate analysis due to an error.',
              language: 'unknown',
              frameworks: [],
              setup_instructions: 'Failed to parse setup instructions.',
              key_files: [],
            },
          };
        }
      })
      .addEdge(START, 'read_initial_info')
      .addEdge('read_initial_info', 'identify_key_files')
      .addEdge('identify_key_files', 'analyze_files')
      .addEdge('analyze_files', 'synthesize_analysis')
      .addEdge('synthesize_analysis', END);
  }

  async analyzeRepo(localPath: string): Promise<any> {
    const app = this.workflow.compile();
    const result = await app.invoke({ localPath });
    return result.analysis;
  }
}