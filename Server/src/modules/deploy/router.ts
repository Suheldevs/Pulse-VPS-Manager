import { Router } from 'express';
import type { Server as IoServer } from 'socket.io';
import { z } from 'zod';
import { asyncHandler, HttpError } from '../../middleware/errorHandler';
import { validateBody } from '../../middleware/validate';
import { runDeploy } from './service';

const deploySchema = z.object({
  branch: z.string().min(1).optional(),
  dir: z.string().min(1).optional(),
});

function idParam(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Invalid server id');
  return id;
}

/** Deploy router needs the Socket.IO instance to stream progress. */
export function createDeployRouter(io: IoServer): Router {
  const router = Router();
  router.post(
    '/:serverId',
    validateBody(deploySchema),
    asyncHandler(async (req, res) => {
      const serverId = idParam(req.params.serverId);
      // Fire-and-stream: respond immediately, progress arrives over the socket.
      res.status(202).json({ serverId, started: true });
      void runDeploy(io, serverId, req.body);
    })
  );
  return router;
}
