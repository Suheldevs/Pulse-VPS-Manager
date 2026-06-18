import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { SubscriptionDTO } from '../types/contract';

const keys = {
  subscription: (serverId: number) => ['notifications', 'subscription', serverId] as const,
};

export function useSubscription(serverId: number) {
  return useQuery({
    queryKey: keys.subscription(serverId),
    queryFn: () => api.get<SubscriptionDTO>(`/notifications/subscription/${serverId}`),
    enabled: Number.isFinite(serverId),
  });
}

export function useSetSubscription(serverId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (prefs: Partial<Omit<SubscriptionDTO, 'serverId'>>) =>
      api.put<SubscriptionDTO>(`/notifications/subscription/${serverId}`, prefs),
    onSuccess: (data) => qc.setQueryData(keys.subscription(serverId), data),
  });
}
