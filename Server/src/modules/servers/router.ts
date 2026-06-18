import { Router } from 'express';
import { asyncHandler, HttpError } from '../../middleware/errorHandler';
import { validateBody } from '../../middleware/validate';
import { createServerSchema, updateServerSchema } from './schema';
import * as service from './service';

export const serversRouter = Router();

function idParam(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Invalid server id');
  return id;
}

serversRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.json(await service.listServers());
  })
);

serversRouter.post(
  '/',
  validateBody(createServerSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await service.createServer(req.body));
  })
);

serversRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    res.json(await service.getServer(idParam(req.params.id)));
  })
);

serversRouter.put(
  '/:id',
  validateBody(updateServerSchema),
  asyncHandler(async (req, res) => {
    res.json(await service.updateServer(idParam(req.params.id), req.body));
  })
);

serversRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    await service.deleteServer(idParam(req.params.id));
    res.status(204).send();
  })
);

serversRouter.get(
  '/:id/status',
  asyncHandler(async (req, res) => {
    res.json(await service.fetchAndStoreStatus(idParam(req.params.id)));
  })
);

const RANGES = ['1h', '6h', '24h', '7d'] as const;

serversRouter.get(
  '/:id/metrics/history',
  asyncHandler(async (req, res) => {
    const range = RANGES.includes(req.query.range as never)
      ? (req.query.range as (typeof RANGES)[number])
      : '24h';
    res.json(await service.getMetricsHistory(idParam(req.params.id), range));
  })
);
