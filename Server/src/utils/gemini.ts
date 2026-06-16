import { GoogleGenerativeAI } from '@google/generative-ai';
import { env } from '../config/env';
import { HttpError } from '../middleware/errorHandler';

const client = env.GEMINI_API_KEY ? new GoogleGenerativeAI(env.GEMINI_API_KEY) : null;
const MODEL = 'gemini-flash-latest';

function model() {
  if (!client) throw new HttpError(503, 'GEMINI_API_KEY not configured');
  return client.getGenerativeModel({ model: MODEL });
}

export async function generate(prompt: string): Promise<string> {
  const result = await model().generateContent(prompt);
  return result.response.text();
}
