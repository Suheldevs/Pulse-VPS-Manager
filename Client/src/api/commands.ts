import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { CommandTemplateDTO, ExecResult } from '../types/contract';

const keys = {
  all: ['commands'] as const,
  byServer: (serverId?: number) => ['commands', { serverId }] as const,
};

export function useCommands(serverId?: number) {
  return useQuery({
    queryKey: keys.byServer(serverId),
    queryFn: () =>
      api.get<CommandTemplateDTO[]>(serverId ? `/commands?serverId=${serverId}` : '/commands'),
  });
}

export interface CreateCommandInput {
  name: string;
  command: string;
  category: string;
  serverId?: number | null;
}

export function useCreateCommand() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCommandInput) => api.post<CommandTemplateDTO>('/commands', input),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }),
  });
}

export function useDeleteCommand() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.del<void>(`/commands/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }),
  });
}

export function useRunCommand() {
  return useMutation({
    mutationFn: ({
      id,
      serverId,
      confirmed,
    }: {
      id: number;
      serverId: number;
      confirmed?: boolean;
    }) => api.post<ExecResult>(`/commands/${id}/run`, { serverId, confirmed }, serverId),
  });
}
