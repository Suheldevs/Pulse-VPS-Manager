import { prisma } from '../config/prisma';
import { logger } from '../config/logger';
import type { ExecResult } from '../types/contract';

/**
 * Fire-and-forget audit + command-history recorders. They never throw into the
 * request path — a logging failure must not break the actual operation.
 */

export function recordAudit(action: string, target?: string, detail?: string): void {
  try {
    prisma.auditLog
      .create({ data: { action, target, detail } })
      .catch((e) => logger.warn('audit write failed', e));
  } catch (e) {
    logger.warn('audit write failed', e);
  }
}

export function recordCommand(args: {
  serverId?: number | null;
  command: string;
  source: 'exec' | 'template' | 'deploy';
  result?: ExecResult;
}): void {
  const { serverId, command, source, result } = args;
  try {
    prisma.commandHistory
      .create({
        data: {
          serverId: serverId ?? null,
          command,
          source,
          exitCode: result?.code ?? null,
          stdout: result?.stdout?.slice(0, 10_000),
          stderr: result?.stderr?.slice(0, 10_000),
        },
      })
      .catch((e) => logger.warn('command-history write failed', e));
  } catch (e) {
    logger.warn('command-history write failed', e);
  }
}
