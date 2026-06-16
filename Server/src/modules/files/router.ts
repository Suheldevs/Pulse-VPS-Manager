import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, HttpError } from '../../middleware/errorHandler';
import { validateBody } from '../../middleware/validate';
import * as service from './service';

export const filesRouter = Router();

function idParam(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Invalid server id');
  return id;
}

function requirePath(raw: unknown): string {
  if (typeof raw !== 'string' || raw.trim() === '') throw new HttpError(400, 'path is required');
  return raw;
}

const writeSchema = z.object({
  path: z.string().min(1),
  content: z.string(),
});

// GET /api/files/:serverId/list?path=.
filesRouter.get(
  '/:serverId/list',
  asyncHandler(async (req, res) => {
    const path = typeof req.query.path === 'string' ? req.query.path : '.';
    res.json(await service.listDir(idParam(req.params.serverId), path));
  })
);

// GET /api/files/:serverId/read?path=/abs/file
filesRouter.get(
  '/:serverId/read',
  asyncHandler(async (req, res) => {
    const path = requirePath(req.query.path);
    res.json(await service.readFileContent(idParam(req.params.serverId), path));
  })
);

// PUT /api/files/:serverId/write { path, content }
filesRouter.put(
  '/:serverId/write',
  validateBody(writeSchema),
  asyncHandler(async (req, res) => {
    const { path, content } = req.body;
    res.json(await service.writeFileContent(idParam(req.params.serverId), path, content));
  })
);
