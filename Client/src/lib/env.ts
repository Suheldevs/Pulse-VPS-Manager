import Constants from 'expo-constants';

/**
 * Base URL of the Pulse backend.
 * - Android emulator reaches host machine via 10.0.2.2 (default in app.json).
 * - Physical device: set EXPO_PUBLIC_API_URL to your LAN IP, e.g. http://192.168.1.20:4000
 */
export const API_URL: string =
  process.env.EXPO_PUBLIC_API_URL ??
  (Constants.expoConfig?.extra?.apiUrl as string | undefined) ??
  'https://pulse-mzjt.onrender.com';

/** Socket.IO uses the same origin as the REST API. */
export const SOCKET_URL = API_URL;
