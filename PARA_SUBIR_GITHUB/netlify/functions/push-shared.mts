import { createHash } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import {
  sendNotification,
  setVapidDetails,
  type PushSubscription,
} from 'web-push';

export interface StoredPushRecord {
  id: string;
  subscription: PushSubscription;
  createdAt: number;
  updatedAt: number;
  lastActiveAt: number;
  lastNotifiedAt?: number;
  lastMvpNotifiedWeek?: string;
  userAgent?: string;
}

const STORE_NAME = 'entrenagochy-push';
const SUB_PREFIX = 'sub/';

export function getVapidConfig(): {
  configured: boolean;
  publicKey: string;
  privateKey: string;
  subject: string;
} {
  const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (
    process.env.VAPID_SUBJECT || 'mailto:entrenagochy@futurvilamarxant.es'
  ).trim();

  const configured = Boolean(publicKey && privateKey);
  if (configured) {
    setVapidDetails(subject, publicKey, privateKey);
  }
  return { configured, publicKey, privateKey, subject };
}

export function getPushStore() {
  return getStore(STORE_NAME);
}

export function subscriptionKey(endpoint: string): string {
  const hash = createHash('sha256').update(endpoint).digest('hex').slice(0, 32);
  return `${SUB_PREFIX}${hash}`;
}

export async function listAllSubscriptions(): Promise<StoredPushRecord[]> {
  const store = getPushStore();
  const { blobs } = await store.list({ prefix: SUB_PREFIX });
  const records: StoredPushRecord[] = [];
  for (const item of blobs) {
    const rec = (await store.get(item.key, { type: 'json' })) as StoredPushRecord | null;
    if (rec?.subscription?.endpoint) {
      records.push(rec);
    }
  }
  return records;
}

export async function sendPushSafe(
  record: StoredPushRecord,
  payload: { title: string; body: string; url?: string; tag?: string }
): Promise<'sent' | 'expired' | 'failed'> {
  try {
    await sendNotification(record.subscription, JSON.stringify(payload), {
      TTL: 60 * 60 * 6,
      urgency: 'normal',
    });
    return 'sent';
  } catch (err: unknown) {
    const statusCode =
      typeof err === 'object' && err !== null && 'statusCode' in err
        ? Number((err as { statusCode?: number }).statusCode)
        : 0;
    if (statusCode === 404 || statusCode === 410) {
      await getPushStore().delete(record.id).catch(() => {});
      return 'expired';
    }
    return 'failed';
  }
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}
