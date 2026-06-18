import { Router } from 'express';
import { asyncHandler, HttpError } from '../../middleware/errorHandler';
import * as service from './service';

export const inventoryRouter = Router();

function idParam(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Invalid server id');
  return id;
}

inventoryRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    res.json(await service.getInventory(idParam(req.params.id)));
  })
);

inventoryRouter.get(
  '/:id/packages',
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    res.json(await service.searchPackages(idParam(req.params.id), q));
  })
);

// Live refresh — the per-session password (if any) flows via the request scope.
inventoryRouter.post(
  '/:id/refresh',
  asyncHandler(async (req, res) => {
    const id = idParam(req.params.id);
    await service.collectInventory(id);
    res.json(await service.getInventory(id));
  })
);
