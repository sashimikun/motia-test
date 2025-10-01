import { ApiRouteConfig, Handlers } from 'motia';
import { z } from 'zod';

const bodySchema = z.object({
  repoUrl: z.string().url(),
});

export const config: ApiRouteConfig = {
  type: 'api',
  name: 'ResearchRepo',
  path: '/research',
  method: 'POST',
  emits: ['research-repo'],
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

export const handler: Handlers['ResearchRepo'] = async (req, { emit, logger }) => {
  try {
    const { repoUrl } = bodySchema.parse(req.body);
    await emit({
      topic: 'research-repo',
      data: { repoUrl },
    });
    return {
      status: 202,
      body: { message: 'Accepted' },
    };
  } catch (error: any) {
    logger.error('Failed to process research request', { error: error.message });
    if (error instanceof z.ZodError) {
      return {
        status: 400,
        body: { error: 'Invalid request body' },
      };
    }
    return {
      status: 500,
      body: { error: 'Failed to process research request' },
    };
  }
};