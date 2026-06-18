import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, HttpError } from '../../middleware/errorHandler';
import { validateBody } from '../../middleware/validate';
import * as service from './service';

export const notificationsRouter = Router();

function idParam(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Invalid server id');
  return id;
}

const registerSchema = z.object({
  token: z.string().min(1),
  platform: z.enum(['android', 'ios']),
});

const unregisterSchema = z.object({ token: z.string().min(1) });

const subscriptionSchema = z.object({
  enabled: z.boolean().optional(),
  liveMetrics: z.boolean().optional(),
  notifyStatus: z.boolean().optional(),
  notifyThreshold: z.boolean().optional(),
  notifyDeploy: z.boolean().optional(),
  cpuThreshold: z.number().int().min(1).max(100).optional(),
  ramThreshold: z.number().int().min(1).max(100).optional(),
  diskThreshold: z.number().int().min(1).max(100).optional(),
});

// Register / refresh this device's FCM token.
notificationsRouter.post(
  '/register',
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    await service.registerDevice(req.user!.sub, req.body.token, req.body.platform);
    res.status(204).send();
  })
);

notificationsRouter.post(
  '/unregister',
  validateBody(unregisterSchema),
  asyncHandler(async (req, res) => {
    await service.unregisterDevice(req.body.token);
    res.status(204).send();
  })
);

notificationsRouter.get(
  '/subscription/:serverId',
  asyncHandler(async (req, res) => {
    res.json(await service.getSubscription(req.user!.sub, idParam(req.params.serverId)));
  })
);

notificationsRouter.put(
  '/subscription/:serverId',
  validateBody(subscriptionSchema),
  asyncHandler(async (req, res) => {
    res.json(await service.setSubscription(req.user!.sub, idParam(req.params.serverId), req.body));
  })
);
