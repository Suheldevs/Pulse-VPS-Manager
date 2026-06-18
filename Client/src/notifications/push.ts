import { Platform } from 'react-native';
import messaging from '@react-native-firebase/messaging';
import notifee, { AndroidImportance, AndroidVisibility } from '@notifee/react-native';
import { api } from '../api/client';

const ALERTS_CHANNEL = 'alerts';
const LIVE_CHANNEL = 'live-metrics';
const LIVE_NOTIFICATION_ID = 'live-metrics'; // stable id → updates in place

/** Create the Android notification channels (no-op on iOS). */
export async function createChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await notifee.createChannel({ id: ALERTS_CHANNEL, name: 'Alerts', importance: AndroidImportance.HIGH });
    await notifee.createChannel({
      id: LIVE_CHANNEL,
      name: 'Live metrics',
      importance: AndroidImportance.LOW, // quiet, ongoing
      visibility: AndroidVisibility.PUBLIC,
    });
  } catch {
    /* notifee unavailable */
  }
}

/** Ask for notification permission, register the FCM token with the backend. */
export async function requestAndRegister(): Promise<boolean> {
  try {
    const status = await messaging().requestPermission();
    const granted =
      status === messaging.AuthorizationStatus.AUTHORIZED ||
      status === messaging.AuthorizationStatus.PROVISIONAL;
    if (!granted) return false;

    await createChannels();
    const token = await messaging().getToken();
    await api.post('/notifications/register', {
      token,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
    });
    return true;
  } catch (err) {
    // Firebase not configured / not available in this build.
    // eslint-disable-next-line no-console
    console.warn('[notifications] register failed:', (err as Error)?.message);
    return false;
  }
}

/** Render/refresh the ongoing live-metric notification (Android). */
export async function showLiveMetrics(data: Record<string, string>): Promise<void> {
  if (Platform.OS !== 'android') return;
  const pct = (used?: string, total?: string): string => {
    const u = Number(used);
    const t = Number(total);
    return Number.isFinite(u) && Number.isFinite(t) && t > 0 ? `${Math.round((u / t) * 100)}%` : '?';
  };
  const cpu = Number.isFinite(Number(data.cpu)) ? data.cpu : '?';
  const ram = pct(data.ramUsed, data.ramTotal);
  const disk = pct(data.diskUsed, data.diskTotal);

  await notifee.displayNotification({
    id: LIVE_NOTIFICATION_ID,
    title: `${data.name ?? 'Server'} · live`,
    body: `CPU ${cpu}%  ·  RAM ${ram}  ·  Disk ${disk}  ·  ↓${data.netRxKbps ?? 0}KB/s`,
    android: {
      channelId: LIVE_CHANNEL,
      ongoing: true, // sticky, can't be swiped away
      onlyAlertOnce: true,
      smallIcon: 'ic_launcher',
      importance: AndroidImportance.LOW,
    },
  });
}

/** Route an incoming FCM message to the right UI. */
export async function handleMessage(data: Record<string, string> | undefined): Promise<void> {
  if (!data) return;
  if (data.type === 'live') {
    await showLiveMetrics(data);
  }
  // status/threshold/deploy arrive with a notification payload → shown by the OS.
}

/** Foreground listener: data-only live updates won't auto-display, so handle them. */
export function setupForegroundHandler(): () => void {
  try {
    return messaging().onMessage(async (msg) => {
      await handleMessage(msg.data as Record<string, string> | undefined);
    });
  } catch {
    return () => {}; // Firebase unavailable — no-op unsubscribe.
  }
}
