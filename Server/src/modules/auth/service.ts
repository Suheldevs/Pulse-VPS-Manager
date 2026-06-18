import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { HttpError } from '../../middleware/errorHandler';
import type { AuthResponse, Role, UserDTO } from '../../types/contract';

export interface TokenPayload {
  sub: number;
  email: string;
  role: Role;
}

function sign(user: { id: number; email: string; role: Role }): string {
  const payload: TokenPayload = { sub: user.id, email: user.email, role: user.role };
  const options: jwt.SignOptions = { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] };
  return jwt.sign(payload, env.JWT_SECRET, options);
}

export function verifyToken(token: string): TokenPayload {
  try {
    return jwt.verify(token, env.JWT_SECRET) as unknown as TokenPayload;
  } catch {
    throw new HttpError(401, 'Invalid or expired token');
  }
}

function toDTO(u: { id: number; email: string; role: Role }): UserDTO {
  return { id: u.id, email: u.email, role: u.role };
}

/** Register a user. The very first account becomes the OWNER; the rest are MEMBERs. */
export async function register(email: string, password: string): Promise<AuthResponse> {
  const normalized = email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email: normalized } });
  if (existing) throw new HttpError(409, 'Email already registered');

  const count = await prisma.user.count();
  const role: Role = count === 0 ? 'OWNER' : 'MEMBER';
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({ data: { email: normalized, passwordHash, role } });
  return { token: sign(user), user: toDTO(user) };
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  const normalized = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: normalized } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'Invalid email or password');
  }
  return { token: sign(user), user: toDTO(user) };
}

export async function getUser(id: number): Promise<UserDTO> {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new HttpError(404, 'User not found');
  return toDTO(user);
}
