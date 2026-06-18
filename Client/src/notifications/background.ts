/**
 * Registered at module-load time (imported at the top of app/_layout.tsx) so it's
 * active before React mounts — required by react-native-firebase. Handles data-only
 * messages (e.g. the live-metric update) while the app is backgrounded or quit.
 *
 * Wrapped in try/catch so a missing native module / google-services.json (e.g. when
 * run in Expo Go or before Firebase is configured) doesn't crash app startup.
 */
try {
  // Lazy require so the import itself can't throw at module eval.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const messaging = require('@react-native-firebase/messaging').default;
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const notifee = require('@notifee/react-native').default;
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { handleMessage } = require('./push');

  messaging().setBackgroundMessageHandler(async (msg: { data?: Record<string, string> }) => {
    await handleMessage(msg.data);
  });

  notifee.onBackgroundEvent(async () => {
    /* taps handled when the app opens */
  });
} catch (err) {
  // Firebase not available (Expo Go / not yet configured) — notifications disabled.
  // eslint-disable-next-line no-console
  console.warn('[notifications] background handler not registered:', (err as Error)?.message);
}
