import { Router } from 'express';
import { asyncHandler, HttpError } from '../../middleware/errorHandler';
import * as service from './service';

export const knowledgeRouter = Router();

function idParam(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Invalid server id');
  return id;
}

// Live refresh — re-collect, redact, and re-embed config/log files.
// The per-session password (if any) flows via the request scope.
knowledgeRouter.post(
  '/:id/refresh',
  asyncHandler(async (req, res) => {
    const id = idParam(req.params.id);
    await service.collectKnowledge(id);
    res.json({ ok: true });
  })
);

// Direct semantic search (handy for debugging / a future search UI).
knowledgeRouter.get(
  '/:id/search',
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    if (!q) throw new HttpError(400, 'q is required');
    res.json(await service.searchKnowledge(idParam(req.params.id), q));
  })
);
