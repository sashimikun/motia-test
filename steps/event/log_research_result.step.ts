import { EventConfig, Handlers } from 'motia';
import { z } from 'zod';

const inputSchema = z.object({
  repoUrl: z.string().url(),
  analysis: z.any(),
});

export const config: EventConfig = {
  type: 'event',
  name: 'LogResearchResult',
  subscribes: ['research-complete'],
  emits: [],
  input: inputSchema,
  flows: ['github-research'],
};

export const handler: Handlers['LogResearchResult'] = async (input, { logger }) => {
  const { repoUrl, analysis } = input;
  logger.info(`Research complete for repo: ${repoUrl}`, { analysis });
};