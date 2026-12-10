import type { PushSubscription } from 'web-push';
import {
  getPushStore,
  getVapidConfig,
  jsonResponse,
  StoredPushRecord,
  subscriptionKey,
} from './push-shared.mts';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const { configured } = getVapidConfig();
  if (!configured) {
    return jsonResponse(
      { error: 'Faltan las variables VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY en Netlify.' },
      503
    );
  }

  let body: {
    subscription?: PushSubscription;
    lastActiveAt?: number;
    userAgent?: string;
  };
  try {
    body = (await req.json()) as {
      subscription?: PushSubscription;
      lastActiveAt?: number;
      userAgent?: string;
    };
  } catch {
    return jsonResponse({ error: 'JSON inválido' }, 400);
  }

  const sub = body?.subscription;
  if (!sub || !sub.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) {
    return jsonResponse({ error: 'Suscripción Push incompleta' }, 400);
  }

  const now = Date.now();
  const id = subscriptionKey(sub.endpoint);
  const store = getPushStore();
  const existing = (await store.get(id, { type: 'json' })) as StoredPushRecord | null;

  const record: StoredPushRecord = {
    id,
    subscription: sub,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    lastActiveAt:
      typeof body.lastActiveAt === 'number' && Number.isFinite(body.lastActiveAt)
        ? Math.min(now, body.lastActiveAt)
        : now,
    lastNotifiedAt: existing?.lastNotifiedAt,
    lastMvpNotifiedWeek: existing?.lastMvpNotifiedWeek,
    userAgent: body.userAgent?.slice(0, 160) ?? existing?.userAgent,
  };

  await store.setJSON(id, record);
  return jsonResponse({ ok: true, id });
}
