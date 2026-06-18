import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { AiAnalysis, ChatMessageDTO, ChatReply } from '../types/contract';

const keys = {
  history: (serverId: number) => ['ai', 'history', serverId] as const,
};

export function useAnalyzeServer() {
  return useMutation({
    mutationFn: (serverId: number) =>
      api.post<AiAnalysis>(`/ai/analyze/${serverId}`, undefined, serverId),
  });
}

/** Persisted chat history for a server (chats without a server aren't stored). */
export function useChatHistory(serverId?: number) {
  return useQuery({
    queryKey: keys.history(serverId ?? -1),
    queryFn: () => api.get<ChatMessageDTO[]>(`/ai/chat/${serverId}/history`, serverId),
    enabled: Number.isFinite(serverId),
  });
}

export function useAiChat(serverId?: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ message }: { message: string }) =>
      api.post<ChatReply>('/ai/chat', { message, serverId }, serverId),
    onSuccess: () => {
      if (serverId != null) qc.invalidateQueries({ queryKey: keys.history(serverId) });
    },
  });
}

export function useClearChatHistory(serverId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.del<void>(`/ai/chat/${serverId}/history`, serverId),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.history(serverId) }),
  });
}
