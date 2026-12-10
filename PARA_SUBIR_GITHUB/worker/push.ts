import { buildPushPayload, type PushSubscription } from '@block65/webcrypto-web-push';
import { ensureSchema, Env, jsonResponse, sha256Hex } from './env';
import { getCurrentIsoWeekInfo } from './mvp';

export interface StoredPushRecord {
  id: string;
  endpoint: string;
  subscription: PushSubscription;
  createdAt: number;
  updatedAt: number;
  lastActiveAt: number;
  lastNotifiedAt: number | null;
  lastMvpNotifiedWeek: string | null;
  userAgent: string | null;
}

interface PushDbRow {
  id: string;
  endpoint: string;
  subscription_json: string;
  created_at: number;
  updated_at: number;
  last_active_at: number;
  last_notified_at: number | null;
  last_mvp_notified_week: string | null;
  user_agent: string | null;
}

export function getVapidConfig(env: Env): {
  configured: boolean;
  publicKey: string;
  privateKey: string;
  subject: string;
} {
  const publicKey = (env.VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (
    env.VAPID_SUBJECT || 'mailto:entrenagochy@futurvilamarxant.es'
  ).trim();
  return {
    configured: Boolean(publicKey && privateKey),
    publicKey,
    privateKey,
    subject,
  };
}

export async function listAllSubscriptions(
  db: D1Database
): Promise<StoredPushRecord[]> {
  await ensureSchema(db);
  const { results } = await db
    .prepare(
      `SELECT id, endpoint, subscription_json, created_at, updated_at, last_active_at,
              last_notified_at, last_mvp_notified_week, user_agent
       FROM push_subscriptions ORDER BY last_active_at DESC`
    )
    .all<PushDbRow>();

  const list: StoredPushRecord[] = [];
  for (const row of results) {
    try {
      const sub = JSON.parse(row.subscription_json) as PushSubscription;
      if (sub?.endpoint && sub.keys?.auth && sub.keys?.p256dh) {
        list.push({
          id: row.id,
          endpoint: row.endpoint,
          subscription: {
            endpoint: sub.endpoint,
            expirationTime: sub.expirationTime ?? null,
            keys: sub.keys,
          },
          createdAt: row.created_at,
          updatedAt: row.updated_at,
          lastActiveAt: row.last_active_at,
          lastNotifiedAt: row.last_notified_at,
          lastMvpNotifiedWeek: row.last_mvp_notified_week,
          userAgent: row.user_agent,
        });
      }
    } catch {
      // ignore invalid subscription row
    }
  }
  return list;
}

async function sendPushSafe(
  env: Env,
  record: StoredPushRecord,
  message: { title: string; body: string; url?: string; tag?: string }
): Promise<'sent' | 'expired' | 'failed'> {
  const vapid = getVapidConfig(env);
  if (!vapid.configured) return 'failed';

  try {
    const payload = await buildPushPayload(
      {
        data: JSON.stringify(message),
        options: {
          ttl: 60 * 60 * 6,
          urgency: 'normal',
        },
      },
      record.subscription,
      {
        subject: vapid.subject,
        publicKey: vapid.publicKey,
        privateKey: vapid.privateKey,
      }
    );

    const res = await fetch(record.subscription.endpoint, {
      method: payload.method,
      headers: payload.headers,
      body: payload.body as unknown as BodyInit,
    });

    if (res.status === 404 || res.status === 410) {
      await env.DB.prepare('DELETE FROM push_subscriptions WHERE id = ?')
        .bind(record.id)
        .run()
        .catch(() => {});
      return 'expired';
    }

    return res.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

export async function handlePushConfig(env: Env): Promise<Response> {
  const { configured, publicKey } = getVapidConfig(env);
  return jsonResponse({
    configured,
    publicKey: configured ? publicKey : null,
    inactivityHours: 22,
    frequency: 'once_per_day',
  });
}

export async function handlePushSubscribe(
  req: Request,
  env: Env
): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const { configured } = getVapidConfig(env);
  if (!configured) {
    return jsonResponse(
      { error: 'Faltan las variables VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY en Cloudflare.' },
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

  await ensureSchema(env.DB);
  const now = Date.now();
  const id = (await sha256Hex(sub.endpoint)).slice(0, 32);
  const cleanSub: PushSubscription = {
    endpoint: sub.endpoint,
    expirationTime: sub.expirationTime ?? null,
    keys: {
      auth: sub.keys.auth,
      p256dh: sub.keys.p256dh,
    },
  };
  const lastActive =
    typeof body.lastActiveAt === 'number' && Number.isFinite(body.lastActiveAt)
      ? Math.min(now, body.lastActiveAt)
      : now;
  const ua = body.userAgent?.slice(0, 160) ?? null;

  await env.DB.prepare(
    `INSERT INTO push_subscriptions (
      id, endpoint, subscription_json, created_at, updated_at, last_active_at, user_agent
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      endpoint = excluded.endpoint,
      subscription_json = excluded.subscription_json,
      updated_at = excluded.updated_at,
      last_active_at = excluded.last_active_at,
      user_agent = COALESCE(excluded.user_agent, push_subscriptions.user_agent)`
  )
    .bind(id, sub.endpoint, JSON.stringify(cleanSub), now, now, lastActive, ua)
    .run();

  return jsonResponse({ ok: true, id });
}

export async function handlePushUnsubscribe(
  req: Request,
  db: D1Database
): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  try {
    const body = (await req.json()) as { endpoint?: string };
    if (!body?.endpoint) {
      return jsonResponse({ error: 'Falta endpoint' }, 400);
    }
    await ensureSchema(db);
    const id = (await sha256Hex(body.endpoint)).slice(0, 32);
    await db.prepare('DELETE FROM push_subscriptions WHERE id = ?').bind(id).run();
    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ error: 'JSON inválido' }, 400);
  }
}

export async function handlePushHeartbeat(
  req: Request,
  db: D1Database
): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  let body: { endpoint?: string; lastActiveAt?: number };
  try {
    body = (await req.json()) as { endpoint?: string; lastActiveAt?: number };
  } catch {
    return jsonResponse({ error: 'JSON inválido' }, 400);
  }
  if (!body?.endpoint) {
    return jsonResponse({ error: 'Falta endpoint' }, 400);
  }

  await ensureSchema(db);
  const now = Date.now();
  const id = (await sha256Hex(body.endpoint)).slice(0, 32);
  const lastActive =
    typeof body.lastActiveAt === 'number' && Number.isFinite(body.lastActiveAt)
      ? Math.min(now, body.lastActiveAt)
      : now;

  const res = await db
    .prepare(
      `UPDATE push_subscriptions SET updated_at = ?, last_active_at = ? WHERE id = ?`
    )
    .bind(now, lastActive, id)
    .run();

  if (!res.meta?.changes) {
    return jsonResponse({ ok: false, missing: true }, 404);
  }
  return jsonResponse({ ok: true });
}

export async function handlePushTest(req: Request, env: Env): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const { configured } = getVapidConfig(env);
  if (!configured) {
    return jsonResponse(
      { error: 'Faltan VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY en Cloudflare.' },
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

  await ensureSchema(env.DB);
  const id = (await sha256Hex(sub.endpoint)).slice(0, 32);
  const now = Date.now();

  const record: StoredPushRecord = {
    id,
    endpoint: sub.endpoint,
    subscription: {
      endpoint: sub.endpoint,
      expirationTime: sub.expirationTime ?? null,
      keys: sub.keys,
    },
    createdAt: now,
    updatedAt: now,
    lastActiveAt: now,
    lastNotifiedAt: null,
    lastMvpNotifiedWeek: null,
    userAgent: null,
  };

  const result = await sendPushSafe(env, record, {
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

const REMINDER_MESSAGES = [
  {
    title: 'Entrenagochy te echa de menos ⚽',
    body: 'Han pasado 22 horas desde tu última visita. ¡Pásate a darle de comer antes de que se enfade!',
  },
  {
    title: '¡Ojo con el hambre en el 40×20! 📣',
    body: 'Llevas 22 h sin entrar: repasa una jugada de la pizarra y gana € para el equipo.',
  },
  {
    title: '¡Toca sesión de entrenamiento! 🔥',
    body: 'Entrenagochy lleva 22 horas esperando: haz unos toques de cabeza y cuídalo hoy.',
  },
];

const INACTIVITY_MS = 22 * 60 * 60 * 1000 - 5 * 60 * 1000;
const DAILY_COOLDOWN_MS = 23.5 * 60 * 60 * 1000;

export async function runScheduledReminders(env: Env): Promise<{
  checked: number;
  sent: number;
  mvpSent: number;
  skipped: number;
  expired: number;
  failed: number;
}> {
  const { configured } = getVapidConfig(env);
  if (!configured) {
    return { checked: 0, sent: 0, mvpSent: 0, skipped: 0, expired: 0, failed: 0 };
  }

  const now = Date.now();
  const records = await listAllSubscriptions(env.DB);
  const { weekId, isMonday, madridHour } = getCurrentIsoWeekInfo(new Date(now));
  const shouldSendMondayMvp = isMonday && madridHour >= 10;

  let sent = 0;
  let mvpSent = 0;
  let skipped = 0;
  let expired = 0;
  let failed = 0;

  for (const rec of records) {
    if (shouldSendMondayMvp && rec.lastMvpNotifiedWeek !== weekId) {
      const mvpRes = await sendPushSafe(env, rec, {
        title: '🏆 ¡Lunes de votación MVP!',
        body: 'Entra en Entrenagochy, vota las 6 preguntas del partido y descubre quién lidera el MVP de la semana.',
        url: '/?open=mvp',
        tag: `entrenagochy-mvp-${weekId}`,
      });
      if (mvpRes === 'sent') {
        mvpSent += 1;
        await env.DB.prepare(
          'UPDATE push_subscriptions SET last_mvp_notified_week = ? WHERE id = ?'
        )
          .bind(weekId, rec.id)
          .run();
      } else if (mvpRes === 'expired') {
        expired += 1;
        continue;
      } else {
        failed += 1;
      }
    }

    const lastActive = rec.lastActiveAt || rec.updatedAt || rec.createdAt || now;
    const elapsedSinceVisit = now - lastActive;
    const elapsedSinceLastNotif = rec.lastNotifiedAt
      ? now - rec.lastNotifiedAt
      : Infinity;

    if (
      elapsedSinceVisit < INACTIVITY_MS ||
      elapsedSinceLastNotif < DAILY_COOLDOWN_MS
    ) {
      skipped += 1;
      continue;
    }

    const msgIdx =
      (Math.floor(now / (24 * 60 * 60 * 1000)) + rec.id.charCodeAt(0)) %
      REMINDER_MESSAGES.length;
    const msg = REMINDER_MESSAGES[msgIdx];

    const res = await sendPushSafe(env, rec, {
      title: msg.title,
      body: msg.body,
      url: '/',
      tag: 'entrenagochy-daily-22h',
    });

    if (res === 'sent') {
      sent += 1;
      await env.DB.prepare(
        'UPDATE push_subscriptions SET last_notified_at = ? WHERE id = ?'
      )
        .bind(now, rec.id)
        .run();
    } else if (res === 'expired') {
      expired += 1;
    } else {
      failed += 1;
    }
  }

  return {
    checked: records.length,
    sent,
    mvpSent,
    skipped,
    expired,
    failed,
  };
}
