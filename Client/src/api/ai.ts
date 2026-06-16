import { useMutation } from '@tanstack/react-query';
import { api } from './client';
import type { AiAnalysis } from '../types/contract';

export function useAnalyzeServer() {
  return useMutation({
    mutationFn: (serverId: number) => api.post<AiAnalysis>(`/ai/analyze/${serverId}`),
  });
}

export function useAiChat() {
  return useMutation({
    mutationFn: ({ message, serverId }: { message: string; serverId?: number }) =>
      api.post<{ reply: string }>('/ai/chat', { message, serverId }),
  });
}
