import { useMutation } from '@tanstack/react-query';
import { api } from './client';

export interface DeployInput {
  serverId: number;
  branch?: string;
  dir?: string;
}

/** Triggers a deploy; progress arrives over Socket.IO (deploy:log / deploy:error). */
export function useTriggerDeploy() {
  return useMutation({
    mutationFn: ({ serverId, branch, dir }: DeployInput) =>
      api.post<{ serverId: number; started: boolean }>(
        `/deploy/${serverId}`,
        { branch, dir },
        serverId
      ),
  });
}
