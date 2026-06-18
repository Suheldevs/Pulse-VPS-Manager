import type { MetricsDTO } from '../../types/contract';

export function buildAnalyzePrompt(args: {
  serverName: string;
  metrics: MetricsDTO;
  pm2Status: string;
  logs: string;
  knowledge?: string;
}): string {
  const { serverName, metrics, pm2Status, logs, knowledge } = args;
  return `You are a senior DevOps engineer analyzing a Linux VPS named "${serverName}".

${knowledge ? `Known inventory & context:\n${knowledge}\n` : ''}

Current metrics:
- CPU usage: ${metrics.cpu}%
- Load average: ${metrics.load1} / ${metrics.load5} / ${metrics.load15} (1/5/15 min)
- RAM: ${metrics.ramUsed}MB / ${metrics.ramTotal}MB
- Swap: ${metrics.swapUsed}MB / ${metrics.swapTotal}MB
- Disk: ${metrics.diskUsed}GB / ${metrics.diskTotal}GB
- Network: down ${metrics.netRxKbps} KB/s, up ${metrics.netTxKbps} KB/s
- Processes: ${metrics.processCount}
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
