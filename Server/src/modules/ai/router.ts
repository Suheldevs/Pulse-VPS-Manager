import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, HttpError } from '../../middleware/errorHandler';
import { validateBody } from '../../middleware/validate';
import * as service from './service';

export const aiRouter = Router();

const chatSchema = z.object({
  message: z.string().min(1),
  serverId: z.number().int().positive().optional(),
});

function idParam(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Invalid server id');
  return id;
}

aiRouter.post(
  '/analyze/:serverId',
  asyncHandler(async (req, res) => {
    res.json(await service.analyzeServer(idParam(req.params.serverId)));
  })
);

aiRouter.post(
  '/chat',
  validateBody(chatSchema),
  asyncHandler(async (req, res) => {
    res.json({ reply: await service.chat(req.body.message, req.body.serverId) });
  })
);
