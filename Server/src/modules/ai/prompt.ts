import type { MetricsDTO } from '../../types/contract';

export function buildAnalyzePrompt(args: {
  serverName: string;
  metrics: MetricsDTO;
  pm2Status: string;
  logs: string;
}): string {
  const { serverName, metrics, pm2Status, logs } = args;
  return `You are a senior DevOps engineer analyzing a Linux VPS named "${serverName}".

Current metrics:
- CPU usage: ${metrics.cpu}%
- RAM: ${metrics.ramUsed}MB / ${metrics.ramTotal}MB
- Disk: ${metrics.diskUsed}GB / ${metrics.diskTotal}GB
- Uptime: ${metrics.uptime}

PM2 process status:
${pm2Status || '(none)'}

Last log lines:
${logs || '(no logs)'}

Identify the single most important issue (if any) and how to fix it.
Respond ONLY with minified JSON of shape:
{"issue": string, "suggestion": string, "command"?: string}
If everything looks healthy, set issue to "No critical issues detected".`;
}
