import { z } from 'zod';

const environment = z.enum(['PRODUCTION', 'STAGING', 'DEVELOPMENT']);

export const createServerSchema = z.object({
  name: z.string().min(1),
  host: z.string().min(1),
  port: z.number().int().min(1).max(65535).default(22),
  username: z.string().min(1),
  password: z.string().min(1),
  rememberPassword: z.boolean().default(true),
  environment: environment.default('PRODUCTION'),
});

export const updateServerSchema = z
  .object({
    name: z.string().min(1),
    host: z.string().min(1),
    port: z.number().int().min(1).max(65535),
    username: z.string().min(1),
    password: z.string().min(1),
    rememberPassword: z.boolean(),
    environment,
  })
  .partial();

export type CreateServerBody = z.infer<typeof createServerSchema>;
export type UpdateServerBody = z.infer<typeof updateServerSchema>;
