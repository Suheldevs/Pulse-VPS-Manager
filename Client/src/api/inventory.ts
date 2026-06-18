import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { InventoryDTO, PackageDTO } from '../types/contract';

const keys = {
  inventory: (id: number) => ['inventory', id] as const,
  packages: (id: number, q: string) => ['inventory', id, 'packages', q] as const,
};

export function useInventory(serverId: number) {
  return useQuery({
    queryKey: keys.inventory(serverId),
    queryFn: () => api.get<InventoryDTO>(`/inventory/${serverId}`, serverId),
    enabled: Number.isFinite(serverId),
  });
}

export function usePackages(serverId: number, q: string) {
  return useQuery({
    queryKey: keys.packages(serverId, q),
    queryFn: () =>
      api.get<PackageDTO[]>(`/inventory/${serverId}/packages?q=${encodeURIComponent(q)}`, serverId),
    enabled: Number.isFinite(serverId),
  });
}

/** Live refresh: re-collect inventory over SSH (and re-embed knowledge server-side). */
export function useRefreshInventory(serverId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const inv = await api.post<InventoryDTO>(`/inventory/${serverId}/refresh`, undefined, serverId);
      // Also refresh the RAG knowledge base (best-effort; ignore failures).
      await api.post(`/knowledge/${serverId}/refresh`, undefined, serverId).catch(() => undefined);
      return inv;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.inventory(serverId) }),
  });
}
