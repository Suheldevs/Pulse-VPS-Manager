import { useMutation } from '@tanstack/react-query';
import { api } from './client';
import type { ExecResult } from '../types/contract';

/** Run a single command over SSH (backend sanitizes it). */
export function useExec() {
  return useMutation({
    mutationFn: ({
      serverId,
      command,
      confirmed,
      trusted,
    }: {
      serverId: number;
      command: string;
      confirmed?: boolean;
      trusted?: boolean;
    }) => api.post<ExecResult>(`/ssh/${serverId}/exec`, { command, confirmed, trusted }, serverId),
  });
}
