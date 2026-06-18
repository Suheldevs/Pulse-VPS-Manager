import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { DirListing, FileContent, WriteResult } from '../types/contract';

const keys = {
  list: (serverId: number, path: string) => ['files', serverId, 'list', path] as const,
  read: (serverId: number, path: string) => ['files', serverId, 'read', path] as const,
};

export function useDirListing(serverId: number, path: string) {
  return useQuery({
    queryKey: keys.list(serverId, path),
    queryFn: () =>
      api.get<DirListing>(`/files/${serverId}/list?path=${encodeURIComponent(path)}`, serverId),
    enabled: Number.isFinite(serverId),
  });
}

export function useFileContent(serverId: number, path: string | null) {
  return useQuery({
    queryKey: keys.read(serverId, path ?? ''),
    queryFn: () =>
      api.get<FileContent>(
        `/files/${serverId}/read?path=${encodeURIComponent(path as string)}`,
        serverId
      ),
    enabled: Number.isFinite(serverId) && !!path,
  });
}

export function useWriteFile(serverId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ path, content }: { path: string; content: string }) =>
      api.put<WriteResult>(`/files/${serverId}/write`, { path, content }, serverId),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: keys.read(serverId, vars.path) });
    },
  });
}
