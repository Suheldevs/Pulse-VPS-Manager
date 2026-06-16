import crypto from 'crypto';
import { env } from '../config/env';

const ALG = 'aes-256-cbc';
const KEY = Buffer.from(env.ENCRYPTION_KEY, 'hex'); // 32 bytes

/** Encrypts plaintext → "ivHex:cipherHex" (random IV per record). */
export function encrypt(text: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALG, KEY, iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return `${iv.toString('hex')}:${encrypted.toString('hex')}`;
}

/** Decrypts "ivHex:cipherHex" → plaintext. */
export function decrypt(data: string): string {
  const [ivHex, encHex] = data.split(':');
  if (!ivHex || !encHex) throw new Error('Invalid encrypted payload');
  const iv = Buffer.from(ivHex, 'hex');
  const decipher = crypto.createDecipheriv(ALG, KEY, iv);
  return Buffer.concat([
    decipher.update(Buffer.from(encHex, 'hex')),
    decipher.final(),
  ]).toString('utf8');
}
