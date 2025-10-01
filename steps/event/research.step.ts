import { EventConfig, Handlers } from 'motia';
import { z } from 'zod';
import * as fs from 'fs/promises';
import { GithubService } from '../../services/github';
import { LangGraphService } from '../../services/langgraph';

const inputSchema = z.object({
  repoUrl: z.string().url(),
});

export const config: EventConfig = {
  type: 'event',
  name: 'AnalyzeRepo',
  subscribes: ['research-repo'],
  emits: ['analysis-complete'],
  input: inputSchema,
};

export const handler: Handlers['AnalyzeRepo'] = async (input, { logger, emit }) => {
  const { repoUrl } = input;
  const githubService = new GithubService();
  const langGraphService = new LangGraphService();
  const localPath = `/tmp/repo-${Date.now()}`;

  try {
    await githubService.cloneRepo(repoUrl, localPath);
    logger.info(`Cloned repo ${repoUrl} to ${localPath}`);

    const analysis = await langGraphService.analyzeRepo(localPath);
    logger.info('Repo analysis complete', { repoUrl });

    await emit({
      topic: 'analysis-complete',
      data: { ...analysis, repoUrl },
    });

  } catch (error: any) {
    logger.error('Failed to analyze repo', { error: error.message });
  } finally {
    try {
      await fs.rm(localPath, { recursive: true, force: true });
      logger.info(`Cleaned up temporary directory: ${localPath}`);
    } catch (cleanupError: any) {
      logger.error('Failed to clean up temporary directory', { error: cleanupError.message });
    }
  }
};