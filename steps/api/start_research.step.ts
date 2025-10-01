import { ApiRouteConfig, Handlers } from 'motia';
import { z } from 'zod';

const bodySchema = z.object({
  repoUrl: z.string().url(),
});

export const config: ApiRouteConfig = {
  type: 'api',
  name: 'StartResearch',
  path: '/research',
  method: 'POST',
  emits: ['research-repo'],
  flows: ['github-research'],
  bodySchema,
  responseSchema: {
    202: z.object({
      message: z.string(),
    }),
    400: z.object({
      error: z.string(),
    }),
  },
};

export const handler: Handlers['StartResearch'] = async (req, { emit, logger }) => {
  try {
    const { repoUrl } = bodySchema.parse(req.body);
    logger.info(`Received request to research repo: ${repoUrl}`);

    await emit({
      topic: 'research-repo',
      data: {
        repoUrl,
      },
    });

    return {
      status: 202,
      body: {
        message: 'Accepted. Repo research started.',
      },
    };
  } catch (error) {
    logger.error('Failed to start research', { error });
    return {
      status: 400,
      body: {
        error: 'Invalid request body.',
      },
    };
  }
};