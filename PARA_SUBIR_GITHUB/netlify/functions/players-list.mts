import { TelemetryUserRecord, getTelemetryStore } from './dev-shared.mts';
import {
  getCurrentIsoWeekInfo,
  jsonResponse,
  loadWeekRecord,
} from './mvp-shared.mts';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const telemetryStore = getTelemetryStore();
    const { blobs } = await telemetryStore.list({ prefix: 'users/' });
    const users = await Promise.all(
      blobs.map(
        (b) =>
          telemetryStore.get(b.key, {
            type: 'json',
          }) as Promise<TelemetryUserRecord | null>
      )
    );

    const { weekId, weekLabel } = getCurrentIsoWeekInfo();
    const weekRec = await loadWeekRecord(weekId, weekLabel).catch(() => null);

    const byKey = new Map<string, { name: string; lastSeenAt: number }>();

    for (const u of users) {
      if (!u || !u.isNamed || !u.displayName) continue;
      const clean = u.displayName.trim().slice(0, 28);
      if (clean.length < 2) continue;
      const key = clean.toLowerCase();
      const prev = byKey.get(key);
      if (!prev || u.lastSeenAt > prev.lastSeenAt) {
        byKey.set(key, { name: clean, lastSeenAt: u.lastSeenAt });
      }
    }

    if (weekRec?.ballots) {
      for (const b of Object.values(weekRec.ballots)) {
        const clean = (b.voterName || '').trim().slice(0, 28);
        if (clean.length < 2) continue;
        const key = clean.toLowerCase();
        const prev = byKey.get(key);
        if (!prev || b.submittedAt > prev.lastSeenAt) {
          byKey.set(key, { name: clean, lastSeenAt: b.submittedAt });
        }
      }
    }

    const players = Array.from(byKey.values())
      .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
      .map((item) => item.name);

    return jsonResponse({ ok: true, players });
  } catch {
    return jsonResponse({ ok: true, players: [] });
  }
}
