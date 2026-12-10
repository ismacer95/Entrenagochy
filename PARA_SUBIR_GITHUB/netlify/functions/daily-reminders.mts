import type { Config } from '@netlify/functions';
import { getCurrentIsoWeekInfo } from './mvp-shared.mts';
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
  const { weekId, isMonday, madridHour } = getCurrentIsoWeekInfo(new Date(now));
  const shouldSendMondayMvp = isMonday && madridHour >= 10;

  let sent = 0;
  let mvpSent = 0;
  let skipped = 0;
  let expired = 0;
  let failed = 0;

  for (const rec of records) {
    let currentRec = rec;

    // 1) Monday MVP voting reminder (once per ISO week, Monday from 10:00 Europe/Madrid)
    if (shouldSendMondayMvp && currentRec.lastMvpNotifiedWeek !== weekId) {
      const mvpRes = await sendPushSafe(currentRec, {
        title: '🏆 ¡Lunes de votación MVP!',
        body: 'Entra en Entrenagochy, vota las 6 preguntas del partido y descubre quién lidera el MVP de la semana.',
        url: '/?open=mvp',
        tag: `entrenagochy-mvp-${weekId}`,
      });
      if (mvpRes === 'sent') {
        mvpSent += 1;
        currentRec = {
          ...currentRec,
          lastMvpNotifiedWeek: weekId,
        };
        await store.setJSON(currentRec.id, currentRec);
      } else if (mvpRes === 'expired') {
        expired += 1;
        continue;
      } else {
        failed += 1;
      }
    }

    const lastActive =
      currentRec.lastActiveAt || currentRec.updatedAt || currentRec.createdAt || now;
    const elapsedSinceVisit = now - lastActive;
    const elapsedSinceLastNotif = currentRec.lastNotifiedAt
      ? now - currentRec.lastNotifiedAt
      : Infinity;

    if (
      elapsedSinceVisit < INACTIVITY_MS ||
      elapsedSinceLastNotif < DAILY_COOLDOWN_MS
    ) {
      skipped += 1;
      continue;
    }

    const msgIdx =
      (Math.floor(now / (24 * 60 * 60 * 1000)) + currentRec.id.charCodeAt(4)) %
      REMINDER_MESSAGES.length;
    const msg = REMINDER_MESSAGES[msgIdx];

    const res = await sendPushSafe(currentRec, {
      title: msg.title,
      body: msg.body,
      url: '/',
      tag: 'entrenagochy-daily-22h',
    });

    if (res === 'sent') {
      sent += 1;
      await store.setJSON(currentRec.id, {
        ...currentRec,
        lastNotifiedAt: now,
      });
    } else if (res === 'expired') {
      expired += 1;
    } else {
      failed += 1;
    }
  }

  return new Response(
    JSON.stringify({
      ok: true,
      checked: records.length,
      sent,
      mvpSent,
      skipped,
      expired,
      failed,
    }),
    { status: 200, headers: { 'content-type': 'application/json' } }
  );
}

// Runs once per hour to notify each user 22h after their own last visit (max once per day)
export const config: Config = {
  schedule: '0 * * * *',
};
