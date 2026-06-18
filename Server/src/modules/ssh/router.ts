import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, HttpError } from '../../middleware/errorHandler';
import { validateBody } from '../../middleware/validate';
import { exec } from '../../utils/ssh-pool';
import { assertSafeCommand } from '../../utils/sanitize';
import { recordCommand } from '../../utils/audit';
import { METRICS_COMMAND, parseMetrics } from '../../utils/parsers';
import { netRates, toMetricsDTO } from '../../utils/metrics';
import { guardCommand } from '../../utils/commandRisk';

export const sshRouter = Router();

const execSchema = z.object({
  command: z.string().min(1),
  // Set by AI/template buttons the user clicked; allows pipes/redirects.
  trusted: z.boolean().optional(),
  // Set after the user clears the danger confirmation modal.
  confirmed: z.boolean().optional(),
});

function idParam(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Invalid server id');
  return id;
}

sshRouter.post(
  '/:id/exec',
  validateBody(execSchema),
  asyncHandler(async (req, res) => {
    const { trusted, confirmed } = req.body;
    // Hard guard: danger commands require confirmation; metacharacters only for trusted;
    // members can't run destructive commands.
    const command = guardCommand(
      req.body.command,
      { trusted, confirmed, role: req.user?.role },
      assertSafeCommand
    );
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
    const parsed = parseMetrics(stdout);
    res.json(toMetricsDTO(parsed, netRates(parsed, null)));
  })
);
