import { prisma } from '../../config/prisma';
import { HttpError } from '../../middleware/errorHandler';
import { exec } from '../../utils/ssh-pool';
import { METRICS_COMMAND, parseMetrics } from '../../utils/parsers';
import { netRates, toMetricsDTO } from '../../utils/metrics';
import { generate } from '../../utils/gemini';
import { classifyCommand } from '../../utils/commandRisk';
import { buildAnalyzePrompt } from './prompt';
import { buildServerContext } from './context';
import type { AiAnalysis, AiCommand, ChatMessageDTO, ChatReply } from '../../types/contract';

const HISTORY_LIMIT = 10;
const MAX_COMMANDS = 2;

/** First {...} blob from a model response that may be fenced or prose-wrapped. */
function extractJson(text: string): Record<string, unknown> | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

function parseAnalysis(text: string): AiAnalysis {
  const obj = extractJson(text);
  if (!obj) return { issue: 'Could not parse AI response', suggestion: text.slice(0, 500) };
  const command = obj.command ? String(obj.command) : undefined;
  return {
    issue: String(obj.issue ?? 'Unknown'),
    suggestion: String(obj.suggestion ?? ''),
    command,
    // Risk is always decided here, never trusted from the model.
    risk: command ? classifyCommand(command) : undefined,
  };
}

export async function analyzeServer(serverId: number): Promise<AiAnalysis> {
  const server = await prisma.server.findUnique({ where: { id: serverId } });
  if (!server) throw new HttpError(404, `Server ${serverId} not found`);

  const [{ stdout: metricsRaw }, { stdout: pm2Status }, { stdout: logs }] = await Promise.all([
    exec(serverId, METRICS_COMMAND),
    exec(serverId, 'pm2 jlist || pm2 status || true'),
    exec(serverId, 'tail -n 100 /var/log/nginx/error.log 2>/dev/null || true'),
  ]);

  const parsed = parseMetrics(metricsRaw);
  // Augment the live snapshot with stored inventory + relevant config/log knowledge.
  const knowledge = await buildServerContext(serverId, 'health issues errors misconfiguration');
  const prompt = buildAnalyzePrompt({
    serverName: server.name,
    metrics: toMetricsDTO(parsed, netRates(parsed, null)),
    pm2Status,
    logs,
    knowledge,
  });
  return parseAnalysis(await generate(prompt));
}

export async function getChatHistory(serverId: number): Promise<ChatMessageDTO[]> {
  const rows = await prisma.chatMessage.findMany({
    where: { serverId },
    orderBy: { createdAt: 'asc' },
    take: 100,
  });
  return rows.map((m) => ({
    id: m.id,
    role: m.role as 'user' | 'ai',
    content: m.content,
    createdAt: m.createdAt.toISOString(),
  }));
}

export async function clearChatHistory(serverId: number): Promise<void> {
  await prisma.chatMessage.deleteMany({ where: { serverId } });
}

/** Build the structured ChatReply from a raw model response, classifying each command. */
function parseChatReply(text: string): ChatReply {
  const obj = extractJson(text);
  if (!obj) return { reply: text.trim(), commands: [] };

  const rawCommands = Array.isArray(obj.commands) ? obj.commands : [];
  const commands: AiCommand[] = rawCommands
    .slice(0, MAX_COMMANDS)
    .map((c): AiCommand | null => {
      const cmd = typeof c?.cmd === 'string' ? c.cmd.trim() : '';
      if (!cmd) return null;
      return {
        cmd,
        description: typeof c?.description === 'string' ? c.description : '',
        risk: classifyCommand(cmd), // authoritative; model hint ignored
      };
    })
    .filter((c): c is AiCommand => c !== null);

  return { reply: String(obj.reply ?? text).trim(), commands };
}

/**
 * Context-aware chat. With a serverId it assembles full VPS knowledge (inventory +
 * RAG over configs/logs), threads recent conversation memory, and persists the turn.
 * Returns prose plus up to 2 actionable commands the UI renders as buttons.
 */
export async function chat(message: string, serverId?: number): Promise<ChatReply> {
  if (!serverId) {
    return parseChatReply(await generate(buildChatPrompt(message, '', '')));
  }

  const server = await prisma.server.findUnique({ where: { id: serverId } });
  if (!server) throw new HttpError(404, `Server ${serverId} not found`);

  const [context, recent] = await Promise.all([
    buildServerContext(serverId, message),
    prisma.chatMessage.findMany({
      where: { serverId },
      orderBy: { createdAt: 'desc' },
      take: HISTORY_LIMIT,
    }),
  ]);

  const history = recent
    .reverse()
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n');

  const result = parseChatReply(await generate(buildChatPrompt(message, context, history)));

  await prisma.chatMessage.createMany({
    data: [
      { serverId, role: 'user', content: message },
      { serverId, role: 'ai', content: result.reply },
    ],
  });

  return result;
}

function buildChatPrompt(message: string, context: string, history: string): string {
  return [
    `You are Pulse, an expert DevOps assistant managing the Linux VPS below.`,
    `Use the provided context (system facts, metrics, domains, services, config/log snippets) to answer accurately and concisely.`,
    `If you reference a config or log, cite its path. If unsure or data is missing, say so.`,
    ``,
    `Respond ONLY with minified JSON of this shape:`,
    `{"reply": string, "commands": [{"cmd": string, "description": string, "risk": "safe"|"caution"|"danger"}]}`,
    `- "reply" is your conversational answer (markdown allowed).`,
    `- Include "commands" ONLY when the user wants to perform an action; otherwise use an empty array.`,
    `- At most 2 commands. Keep each a single command line. Prefer the safest option.`,
    ``,
    context,
    ``,
    history ? `## Conversation so far\n${history}\n` : '',
    `User: ${message}`,
  ].join('\n');
}
