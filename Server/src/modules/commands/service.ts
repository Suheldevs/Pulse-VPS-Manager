import type { CommandTemplate } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { HttpError } from '../../middleware/errorHandler';
import { exec } from '../../utils/ssh-pool';
import { assertSafeCommand } from '../../utils/sanitize';
import { guardCommand } from '../../utils/commandRisk';
import { recordAudit, recordCommand } from '../../utils/audit';
import type { CommandTemplateDTO, ExecResult } from '../../types/contract';
import type { CreateCommandBody, UpdateCommandBody } from './schema';

function toDTO(c: CommandTemplate): CommandTemplateDTO {
  return {
    id: c.id,
    name: c.name,
    command: c.command,
    category: c.category,
    serverId: c.serverId,
    createdAt: c.createdAt.toISOString(),
  };
}

export async function listCommands(serverId?: number): Promise<CommandTemplateDTO[]> {
  const rows = await prisma.commandTemplate.findMany({
    where: serverId ? { serverId } : undefined,
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(toDTO);
}

export async function createCommand(input: CreateCommandBody): Promise<CommandTemplateDTO> {
  const row = await prisma.commandTemplate.create({ data: input });
  return toDTO(row);
}

export async function updateCommand(
  id: number,
  input: UpdateCommandBody
): Promise<CommandTemplateDTO> {
  const existing = await prisma.commandTemplate.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, `Command ${id} not found`);
  const row = await prisma.commandTemplate.update({ where: { id }, data: input });
  return toDTO(row);
}

export async function deleteCommand(id: number): Promise<void> {
  const existing = await prisma.commandTemplate.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, `Command ${id} not found`);
  await prisma.commandTemplate.delete({ where: { id } });
}

export async function runCommand(
  id: number,
  serverId: number,
  confirmed?: boolean,
  role?: 'OWNER' | 'MEMBER'
): Promise<ExecResult> {
  const template = await prisma.commandTemplate.findUnique({ where: { id } });
  if (!template) throw new HttpError(404, `Command ${id} not found`);
  // Templates are user-authored (trusted → metacharacters allowed), but a
  // destructive template still requires explicit confirmation.
  const command = guardCommand(
    template.command,
    { trusted: true, confirmed, role },
    assertSafeCommand
  );
  const result = await exec(serverId, command);
  recordCommand({ serverId, command, source: 'template', result });
  recordAudit('COMMAND_RUN', `server:${serverId}`, template.name);
  return result;
}
