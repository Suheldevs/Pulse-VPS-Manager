import { Router } from 'express';
import { asyncHandler } from '../../middleware/errorHandler';
import { prisma } from '../../config/prisma';

export const activityRouter = Router();

function clampLimit(raw: unknown, fallback = 100): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(Math.trunc(n), 1), 500);
}

// GET /api/activity/audit?limit=
activityRouter.get(
  '/audit',
  asyncHandler(async (req, res) => {
    const take = clampLimit(req.query.limit);
    res.json(await prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take }));
  })
);

// GET /api/activity/history?serverId=&limit=
activityRouter.get(
  '/history',
  asyncHandler(async (req, res) => {
    const take = clampLimit(req.query.limit);
    const serverId = req.query.serverId ? Number(req.query.serverId) : undefined;
    res.json(
      await prisma.commandHistory.findMany({
        where: serverId ? { serverId } : undefined,
        orderBy: { createdAt: 'desc' },
        take,
      })
    );
  })
);
