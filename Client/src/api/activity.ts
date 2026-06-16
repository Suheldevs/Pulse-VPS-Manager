import { useQuery } from '@tanstack/react-query';
import { api } from './client';
import type { AuditLogDTO, CommandHistoryDTO } from '../types/contract';

export function useAuditLog(limit = 100) {
  return useQuery({
    queryKey: ['activity', 'audit', limit],
    queryFn: () => api.get<AuditLogDTO[]>(`/activity/audit?limit=${limit}`),
  });
}

export function useCommandHistory(serverId?: number, limit = 100) {
  return useQuery({
    queryKey: ['activity', 'history', serverId ?? 'all', limit],
    queryFn: () =>
      api.get<CommandHistoryDTO[]>(
        `/activity/history?limit=${limit}${serverId ? `&serverId=${serverId}` : ''}`
      ),
  });
}
