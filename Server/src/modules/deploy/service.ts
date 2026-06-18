import type { Server as IoServer } from 'socket.io';
import { exec } from '../../utils/ssh-pool';
import { shellQuote } from '../../utils/sanitize';
import { recordAudit, recordCommand } from '../../utils/audit';
import { notifyDeploy } from '../notifications/service';
import { logger } from '../../config/logger';

export interface DeployOptions {
  branch?: string;
  dir?: string;
}

interface Step {
  step: string;
  command: string;
}

function buildSteps(opts: DeployOptions): Step[] {
  const branch = opts.branch?.trim() || 'main';
  const dir = opts.dir?.trim() || '.';
  const cd = `cd ${shellQuote(dir)} &&`;
  return [
    { step: 'git pull', command: `${cd} git pull origin ${shellQuote(branch)}` },
    { step: 'npm install', command: `${cd} npm install --production` },
    { step: 'npm run build', command: `${cd} npm run build` },
    { step: 'pm2 restart all', command: `${cd} pm2 restart all` },
  ];
}

/**
 * Run the deploy chain step-by-step over SSH, streaming progress to the client.
 * Stops on first failing step and emits deploy:error.
 */
export async function runDeploy(
  io: IoServer,
  serverId: number,
  opts: DeployOptions
): Promise<void> {
  const steps = buildSteps(opts);
  recordAudit('DEPLOY_START', `server:${serverId}`, opts.branch ?? 'main');
  for (const [i, { step, command }] of steps.entries()) {
    try {
      const result = await exec(serverId, command);
      const { stdout, stderr, code } = result;
      recordCommand({ serverId, command, source: 'deploy', result });
      const output = stdout + (stderr ? `\n${stderr}` : '');
      if (code !== 0) {
        const message = `Step "${step}" failed (exit ${code}): ${stderr || stdout}`;
        io.emit('deploy:error', { serverId, message });
        void notifyDeploy(serverId, false, message);
        return;
      }
      const done = i === steps.length - 1;
      io.emit('deploy:log', { serverId, step, output, done });
      if (done) void notifyDeploy(serverId, true, `Deployed ${opts.branch ?? 'main'} successfully`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logger.error(`Deploy step "${step}" errored`, message);
      io.emit('deploy:error', { serverId, message: `Step "${step}" errored: ${message}` });
      void notifyDeploy(serverId, false, `Step "${step}" errored: ${message}`);
      return;
    }
  }
}
