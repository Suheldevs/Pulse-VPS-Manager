import { useMutation } from '@tanstack/react-query';
import { api } from './client';
import type { ExecResult } from '../types/contract';

/** Run a single command over SSH (backend sanitizes it). */
export function useExec() {
  return useMutation({
    mutationFn: ({ serverId, command }: { serverId: number; command: string }) =>
      api.post<ExecResult>(`/ssh/${serverId}/exec`, { command }),
  });
}
