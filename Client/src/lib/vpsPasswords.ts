import { useSyncExternalStore } from 'react';

/**
 * Session-only store for SSH passwords of servers whose password is NOT remembered.
 *
 * Lives purely in memory — never persisted to disk/AsyncStorage — so it is cleared
 * when the app is killed, and the user is asked again next session. The API client
 * reads from here to attach the `x-vps-password` header; socket callers read it to
 * include the password in their handshake payloads.
 */
const passwords = new Map<number, string>();
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((l) => l());
}

export function setVpsPassword(serverId: number, password: string): void {
  passwords.set(serverId, password);
  emit();
}

export function clearVpsPassword(serverId: number): void {
  if (passwords.delete(serverId)) emit();
}

export function getVpsPassword(serverId: number): string | undefined {
  return passwords.get(serverId);
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** Reactive: re-renders when this server's session password is set or cleared. */
export function useHasVpsPassword(serverId: number): boolean {
  return useSyncExternalStore(
    subscribe,
    () => passwords.has(serverId),
    () => passwords.has(serverId)
  );
}
