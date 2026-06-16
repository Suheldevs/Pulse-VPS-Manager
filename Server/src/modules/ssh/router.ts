import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, HttpError } from '../../middleware/errorHandler';
import { validateBody } from '../../middleware/validate';
import { exec } from '../../utils/ssh-pool';
import { assertSafeCommand } from '../../utils/sanitize';
import { recordCommand } from '../../utils/audit';
import { METRICS_COMMAND, parseMetrics } from '../../utils/parsers';

export const sshRouter = Router();

const execSchema = z.object({ command: z.string().min(1) });

function idParam(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Invalid server id');
  return id;
}

sshRouter.post(
  '/:id/exec',
  validateBody(execSchema),
  asyncHandler(async (req, res) => {
    const command = assertSafeCommand(req.body.command);
    const serverId = idParam(req.params.id);
    const result = await exec(serverId, command);
    recordCommand({ serverId, command, source: 'exec', result });
    res.json(result);
  })
);

sshRouter.get(
  '/:id/metrics',
  asyncHandler(async (req, res) => {
    const { stdout } = await exec(idParam(req.params.id), METRICS_COMMAND);
    res.json(parseMetrics(stdout));
  })
);
