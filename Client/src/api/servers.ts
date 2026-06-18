import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type {
  CreateServerInput,
  MetricsDTO,
  MetricsHistory,
  MetricsRange,
  ServerDTO,
  UpdateServerInput,
} from '../types/contract';

const keys = {
  all: ['servers'] as const,
  detail: (id: number) => ['servers', id] as const,
  status: (id: number) => ['servers', id, 'status'] as const,
  history: (id: number, range: MetricsRange) => ['servers', id, 'history', range] as const,
};

export function useServers() {
  return useQuery({ queryKey: keys.all, queryFn: () => api.get<ServerDTO[]>('/servers') });
}

export function useServer(id: number) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => api.get<ServerDTO>(`/servers/${id}`),
    enabled: Number.isFinite(id),
  });
}

/**
 * Live status pulse. `unlocked` gates polling: for servers whose password isn't
 * remembered, pass false until the user has supplied the password this session,
 * so we don't hammer the backend with 428s.
 */
export function useServerStatus(id: number, unlocked = true) {
  return useQuery({
    queryKey: keys.status(id),
    queryFn: () => api.get<MetricsDTO>(`/servers/${id}/status`, id),
    enabled: Number.isFinite(id) && unlocked,
    refetchInterval: 15_000,
  });
}

/** Downsampled metrics history for graphs. */
export function useServerMetricsHistory(id: number, range: MetricsRange) {
  return useQuery({
    queryKey: keys.history(id, range),
    queryFn: () =>
      api.get<MetricsHistory>(`/servers/${id}/metrics/history?range=${range}`, id),
    enabled: Number.isFinite(id),
    refetchInterval: 30_000,
  });
}

export function useCreateServer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateServerInput) => api.post<ServerDTO>('/servers', input),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }),
  });
}

export function useUpdateServer(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateServerInput) => api.put<ServerDTO>(`/servers/${id}`, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.all });
      qc.invalidateQueries({ queryKey: keys.detail(id) });
    },
  });
}

export function useDeleteServer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.del<void>(`/servers/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }),
  });
}
