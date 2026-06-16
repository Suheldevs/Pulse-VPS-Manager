import { z } from 'zod';

export const createCommandSchema = z.object({
  name: z.string().min(1),
  command: z.string().min(1),
  category: z.string().min(1),
  serverId: z.number().int().positive().nullable().optional(),
});

export const updateCommandSchema = createCommandSchema.partial();

export const runCommandSchema = z.object({
  serverId: z.number().int().positive(),
});

export type CreateCommandBody = z.infer<typeof createCommandSchema>;
export type UpdateCommandBody = z.infer<typeof updateCommandSchema>;
