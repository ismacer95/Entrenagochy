import type { PushSubscription } from 'web-push';
import {
  getVapidConfig,
  jsonResponse,
  sendPushSafe,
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
      { error: 'Faltan VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY en Netlify.' },
      503
    );
  }

  let body: { subscription?: PushSubscription };
  try {
    body = (await req.json()) as { subscription?: PushSubscription };
  } catch {
    return jsonResponse({ error: 'JSON inválido' }, 400);
  }

  const sub = body?.subscription;
  if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) {
    return jsonResponse({ error: 'Suscripción inválida' }, 400);
  }

  const record: StoredPushRecord = {
    id: subscriptionKey(sub.endpoint),
    subscription: sub,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    lastActiveAt: Date.now(),
  };

  const result = await sendPushSafe(record, {
    title: 'Entrenagochy · ¡Aviso de prueba!',
    body: 'El recordatorio diario (22 h tras tu última visita) está activo en este móvil.',
    url: '/',
    tag: 'entrenagochy-test',
  });

  if (result !== 'sent') {
    return jsonResponse({ ok: false, result }, 502);
  }
  return jsonResponse({ ok: true, result });
}
