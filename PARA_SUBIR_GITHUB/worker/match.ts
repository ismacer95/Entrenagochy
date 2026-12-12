import { ensureSchema, jsonResponse } from './env';

const ROOM_TTL_MS = 30 * 60 * 1000;

interface PeerSdp {
  type?: string;
  sdp?: string;
}

interface PeerParticipant {
  name: string;
  formation: string;
  ballSkin: string;
  sdp?: PeerSdp;
}

interface MatchRoomRow {
  code: string;
  created_at: number;
  updated_at: number;
  host_json: string;
  guest_json: string | null;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function sanitizeCode(raw: unknown): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

function sanitizeParticipant(raw: unknown): PeerParticipant {
  const r =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    name: String(r.name || 'Jugador').trim().slice(0, 14) || 'Jugador',
    formation: String(r.formation || '1-2-1').slice(0, 8),
    ballSkin: String(r.ballSkin || 'ball_classic').slice(0, 24),
    sdp:
      r.sdp && typeof r.sdp === 'object'
        ? (r.sdp as PeerSdp)
        : undefined,
  };
}

function safeParse<T>(raw: string | null): T | undefined {
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

export async function handlePlayersList(db: D1Database): Promise<Response> {
  try {
    await ensureSchema(db);
    const [telRes, saveRes, mvpRes] = await db.batch([
      db.prepare(
        `SELECT display_name, last_seen_at AS ts FROM telemetry_users WHERE is_named = 1`
      ),
      db.prepare(`SELECT display_name, updated_at AS ts FROM player_saves`),
      db.prepare(`SELECT voter_name AS display_name, submitted_at AS ts FROM mvp_ballots`),
    ]);

    const byKey = new Map<string, { name: string; ts: number }>();
    const addRows = (rows: unknown[] | undefined) => {
      if (!rows) return;
      for (const raw of rows) {
        const row = raw as { display_name?: string; ts?: number };
        const clean = String(row.display_name || '').trim().slice(0, 28);
        if (clean.length < 2) continue;
        const key = clean.toLowerCase();
        const ts = Number(row.ts) || 0;
        const prev = byKey.get(key);
        if (!prev || ts > prev.ts) {
          byKey.set(key, { name: clean, ts });
        }
      }
    };

    addRows(telRes.results);
    addRows(saveRes.results);
    addRows(mvpRes.results);

    const players = Array.from(byKey.values())
      .sort((a, b) => b.ts - a.ts)
      .map((item) => item.name);

    return jsonResponse({ ok: true, players });
  } catch {
    return jsonResponse({ ok: true, players: [] });
  }
}

export async function handleMatchSignal(
  req: Request,
  db: D1Database
): Promise<Response> {
  await ensureSchema(db);
  const now = Date.now();

  if (req.method === 'GET') {
    const url = new URL(req.url);
    const code = sanitizeCode(url.searchParams.get('code'));
    if (!code) {
      return jsonResponse({ ok: false, error: 'Falta código de sala.' }, 400);
    }

    const row = await db
      .prepare(
        `SELECT code, created_at, updated_at, host_json, guest_json
         FROM match_rooms WHERE code = ?`
      )
      .bind(code)
      .first<MatchRoomRow>();

    if (!row || now - row.updated_at > ROOM_TTL_MS) {
      return jsonResponse(
        { ok: false, error: 'La sala ya no existe o caducó.' },
        404
      );
    }

    const host = safeParse<PeerParticipant>(row.host_json);
    const guest = safeParse<PeerParticipant>(row.guest_json);

    return jsonResponse({
      ok: true,
      room: {
        code: row.code,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        host,
        guest,
      },
    });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'JSON inválido.' }, 400);
  }

  const action = String(body.action || '');

  if (action === 'create') {
    let code = sanitizeCode(body.code) || generateRoomCode();
    for (let i = 0; i < 4; i++) {
      const existing = await db
        .prepare(`SELECT updated_at FROM match_rooms WHERE code = ?`)
        .bind(code)
        .first<{ updated_at: number }>();
      if (!existing || now - existing.updated_at > ROOM_TTL_MS) break;
      code = generateRoomCode();
    }

    const host = sanitizeParticipant(body.host);
    if (!host.sdp) {
      return jsonResponse({ ok: false, error: 'Falta oferta WebRTC.' }, 400);
    }

    await db.batch([
      db
        .prepare(`DELETE FROM match_rooms WHERE updated_at < ?`)
        .bind(now - ROOM_TTL_MS),
      db
        .prepare(
          `INSERT INTO match_rooms (code, created_at, updated_at, host_json, guest_json)
           VALUES (?, ?, ?, ?, NULL)
           ON CONFLICT(code) DO UPDATE SET
             created_at = excluded.created_at,
             updated_at = excluded.updated_at,
             host_json = excluded.host_json,
             guest_json = NULL`
        )
        .bind(code, now, now, JSON.stringify(host)),
    ]);

    return jsonResponse({
      ok: true,
      code,
      room: { code, createdAt: now, updatedAt: now, host },
    });
  }

  if (action === 'join') {
    const code = sanitizeCode(body.code);
    if (!code) {
      return jsonResponse({ ok: false, error: 'Código inválido.' }, 400);
    }

    const row = await db
      .prepare(
        `SELECT code, created_at, updated_at, host_json FROM match_rooms WHERE code = ?`
      )
      .bind(code)
      .first<MatchRoomRow>();

    if (!row || now - row.updated_at > ROOM_TTL_MS) {
      return jsonResponse(
        { ok: false, error: 'La invitación caducó o ya terminó.' },
        404
      );
    }

    const guest = sanitizeParticipant(body.guest);
    if (!guest.sdp) {
      return jsonResponse({ ok: false, error: 'Falta respuesta WebRTC.' }, 400);
    }

    await db
      .prepare(
        `UPDATE match_rooms SET updated_at = ?, guest_json = ? WHERE code = ?`
      )
      .bind(now, JSON.stringify(guest), code)
      .run();

    const host = safeParse<PeerParticipant>(row.host_json);
    return jsonResponse({
      ok: true,
      room: {
        code: row.code,
        createdAt: row.created_at,
        updatedAt: now,
        host,
        guest,
      },
    });
  }

  return jsonResponse({ ok: false, error: 'Acción no soportada.' }, 400);
}
