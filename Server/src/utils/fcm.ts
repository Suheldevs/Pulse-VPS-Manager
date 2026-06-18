import { cert, initializeApp, type App } from 'firebase-admin/app';
import { getMessaging, type MulticastMessage } from 'firebase-admin/messaging';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { prisma } from '../config/prisma';

let app: App | null = null;

function init(): App | null {
  if (app) return app;
  if (!env.FIREBASE_SERVICE_ACCOUNT) return null;
  try {
    const serviceAccount = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
    app = initializeApp({ credential: cert(serviceAccount) });
    logger.info('FCM initialized');
    return app;
  } catch (err) {
    logger.error('Failed to init FCM (check FIREBASE_SERVICE_ACCOUNT)', err);
    return null;
  }
}

export function fcmEnabled(): boolean {
  return init() !== null;
}

export interface PushMessage {
  /** Alert title; omit for silent data-only (live-metric) updates. */
  title?: string;
  body?: string;
  /** String map delivered to the app for custom handling (e.g. live metrics). */
  data?: Record<string, string>;
  /** Android channel id (e.g. 'alerts' or 'live-metrics'). */
  channelId?: string;
  /** Ongoing/sticky notification (the live-metric badge). */
  ongoing?: boolean;
}

/**
 * Send a message to a set of FCM tokens. Invalid/expired tokens are pruned.
 * No-ops (logs) when FIREBASE_SERVICE_ACCOUNT isn't configured.
 */
export async function sendPush(tokens: string[], msg: PushMessage): Promise<void> {
  if (!tokens.length) return;
  const application = init();
  if (!application) {
    logger.info(`[fcm disabled] would send to ${tokens.length} tokens: ${msg.title ?? '(data)'}`);
    return;
  }

  const message: MulticastMessage = {
    tokens,
    data: msg.data,
    android: {
      priority: 'high',
      // For live data-only updates we set collapseKey so they coalesce.
      collapseKey: msg.ongoing ? 'live-metrics' : undefined,
      ...(msg.title
        ? {
            notification: {
              title: msg.title,
              body: msg.body,
              channelId: msg.channelId ?? 'alerts',
              ...(msg.ongoing ? { sticky: true } : {}),
            },
          }
        : {}),
    },
    // iOS gets discrete alerts only (no live badge).
    ...(msg.title
      ? { apns: { payload: { aps: { alert: { title: msg.title, body: msg.body }, sound: 'default' } } } }
      : {}),
  };

  try {
    const res = await getMessaging(application).sendEachForMulticast(message);
    if (res.failureCount > 0) {
      const stale: string[] = [];
      res.responses.forEach((r, i: number) => {
        const code = r.error?.code;
        if (
          code === 'messaging/registration-token-not-registered' ||
          code === 'messaging/invalid-registration-token'
        ) {
          stale.push(tokens[i]);
        }
      });
      if (stale.length) {
        await prisma.deviceToken.deleteMany({ where: { token: { in: stale } } });
        logger.info(`pruned ${stale.length} stale FCM tokens`);
      }
    }
  } catch (err) {
    logger.error('FCM send failed', err);
  }
}
