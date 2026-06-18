import * as SecureStore from 'expo-secure-store';

/**
 * The JWT lives in the device keychain (SecureStore) and is mirrored in memory so
 * the API client can attach it synchronously to every request.
 */
const KEY = 'pulse_auth_token';
let cached: string | null = null;

export async function loadToken(): Promise<string | null> {
  cached = await SecureStore.getItemAsync(KEY);
  return cached;
}

export async function saveToken(token: string): Promise<void> {
  cached = token;
  await SecureStore.setItemAsync(KEY, token);
}

export async function clearToken(): Promise<void> {
  cached = null;
  await SecureStore.deleteItemAsync(KEY);
}

/** Synchronous read for the request interceptor. */
export function getToken(): string | null {
  return cached;
}
