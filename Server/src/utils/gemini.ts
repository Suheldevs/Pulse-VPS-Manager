import { GoogleGenerativeAI } from '@google/generative-ai';
import { env } from '../config/env';
import { HttpError } from '../middleware/errorHandler';

const client = env.GEMINI_API_KEY ? new GoogleGenerativeAI(env.GEMINI_API_KEY) : null;
const MODEL = 'gemini-flash-latest';
const EMBED_MODEL = 'text-embedding-004'; // 768 dims
export const EMBED_DIMS = 768;

function model() {
  if (!client) throw new HttpError(503, 'GEMINI_API_KEY not configured');
  return client.getGenerativeModel({ model: MODEL });
}

export async function generate(prompt: string): Promise<string> {
  const result = await model().generateContent(prompt);
  return result.response.text();
}

/** Embed a single piece of text into a 768-dim vector. */
export async function embed(text: string): Promise<number[]> {
  if (!client) throw new HttpError(503, 'GEMINI_API_KEY not configured');
  const m = client.getGenerativeModel({ model: EMBED_MODEL });
  const res = await m.embedContent(text);
  return res.embedding.values;
}

/** Embed many texts; sequential to stay within rate limits. */
export async function embedBatch(texts: string[]): Promise<number[][]> {
  const out: number[][] = [];
  for (const t of texts) out.push(await embed(t));
  return out;
}

/** Whether the AI/embedding features are configured. */
export function aiEnabled(): boolean {
  return client !== null;
}
