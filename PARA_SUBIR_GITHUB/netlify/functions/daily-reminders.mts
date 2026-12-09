import type { Config } from '@netlify/functions';
import {
  getPushStore,
  getVapidConfig,
  listAllSubscriptions,
  sendPushSafe,
} from './push-shared.mts';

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

// 22 hours (with 5-minute tolerance so hourly cron catches exact 22h boundaries cleanly)
const INACTIVITY_MS = 22 * 60 * 60 * 1000 - 5 * 60 * 1000;
// Maximum once per day (~23h30m cooldown between reminders)
const DAILY_COOLDOWN_MS = 23.5 * 60 * 60 * 1000;

export default async function handler(): Promise<Response> {
  const { configured } = getVapidConfig();
  if (!configured) {
    return new Response('VAPID keys missing; skipping.', { status: 200 });
  }

  const now = Date.now();
  const store = getPushStore();
  const records = await listAllSubscriptions();

  let sent = 0;
  let skipped = 0;
  let expired = 0;
  let failed = 0;

  for (const rec of records) {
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
      (Math.floor(now / (24 * 60 * 60 * 1000)) + rec.id.charCodeAt(4)) %
      REMINDER_MESSAGES.length;
    const msg = REMINDER_MESSAGES[msgIdx];

    const res = await sendPushSafe(rec, {
      title: msg.title,
      body: msg.body,
      url: '/',
      tag: 'entrenagochy-daily-22h',
    });

    if (res === 'sent') {
      sent += 1;
      await store.setJSON(rec.id, {
        ...rec,
        lastNotifiedAt: now,
      });
    } else if (res === 'expired') {
      expired += 1;
    } else {
      failed += 1;
    }
  }

  return new Response(
    JSON.stringify({ ok: true, checked: records.length, sent, skipped, expired, failed }),
    { status: 200, headers: { 'content-type': 'application/json' } }
  );
}

// Runs once per hour to notify each user 22h after their own last visit (max once per day)
export const config: Config = {
  schedule: '0 * * * *',
};
