import { EventConfig, Handlers } from 'motia';
import { z } from 'zod';
import { GithubService } from '../../services/github';
import * as fs from 'fs/promises';
import * as path from 'path';

const inputSchema = z.object({
  repoUrl: z.string().url(),
});

export const config: EventConfig = {
  type: 'event',
  name: 'ResearchRepo',
  subscribes: ['research-repo'],
  emits: ['research-complete'],
  input: inputSchema,
  flows: ['github-research'],
};

const githubService = new GithubService();

export const handler: Handlers['ResearchRepo'] = async (input, { logger, emit }) => {
  const { repoUrl } = input;
  const repoName = repoUrl.split('/').pop()?.replace('.git', '') || 'repo';
  const localPath = path.join('/tmp', repoName);

  logger.info(`Starting research for repo: ${repoUrl}`);

  try {
    await fs.rm(localPath, { recursive: true, force: true });
    logger.info(`Cloning ${repoUrl} to ${localPath}...`);
    await githubService.cloneRepo(repoUrl, localPath);

    logger.info(`Analyzing the contents of ${localPath}...`);
    const analysis = await githubService.analyzeRepo(localPath);

    logger.info(`Successfully researched repo: ${repoUrl}`, { analysis });

    await emit({
        topic: 'research-complete',
        data: {
            repoUrl,
            analysis
        }
    })

  } catch (error) {
    logger.error(`Failed to research repo: ${repoUrl}`, { error });
  } finally {
    await fs.rm(localPath, { recursive: true, force: true });
    logger.info(`Cleaned up temporary directory: ${localPath}`);
  }
};