import { prisma } from '../../config/prisma';
import { HttpError } from '../../middleware/errorHandler';
import { exec } from '../../utils/ssh-pool';
import { METRICS_COMMAND, parseMetrics } from '../../utils/parsers';
import { generate } from '../../utils/gemini';
import { buildAnalyzePrompt } from './prompt';
import type { AiAnalysis } from '../../types/contract';

/** Extract a JSON object from a model response that may be fenced or prose-wrapped. */
function parseJsonResponse(text: string): AiAnalysis {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) {
    return { issue: 'Could not parse AI response', suggestion: text.slice(0, 500) };
  }
  try {
    const obj = JSON.parse(match[0]);
    return {
      issue: String(obj.issue ?? 'Unknown'),
      suggestion: String(obj.suggestion ?? ''),
      command: obj.command ? String(obj.command) : undefined,
    };
  } catch {
    return { issue: 'Could not parse AI response', suggestion: text.slice(0, 500) };
  }
}

export async function analyzeServer(serverId: number): Promise<AiAnalysis> {
  const server = await prisma.server.findUnique({ where: { id: serverId } });
  if (!server) throw new HttpError(404, `Server ${serverId} not found`);

  const [{ stdout: metricsRaw }, { stdout: pm2Status }, { stdout: logs }] = await Promise.all([
    exec(serverId, METRICS_COMMAND),
    exec(serverId, 'pm2 jlist || pm2 status || true'),
    exec(serverId, 'tail -n 100 /var/log/nginx/error.log 2>/dev/null || true'),
  ]);

  const prompt = buildAnalyzePrompt({
    serverName: server.name,
    metrics: parseMetrics(metricsRaw),
    pm2Status,
    logs,
  });
  return parseJsonResponse(await generate(prompt));
}

export async function chat(message: string, serverId?: number): Promise<string> {
  let context = '';
  if (serverId) {
    const server = await prisma.server.findUnique({ where: { id: serverId } });
    if (server) context = `\n\nContext: managing server "${server.name}" (${server.host}).`;
  }
  return generate(`${message}${context}`);
}
