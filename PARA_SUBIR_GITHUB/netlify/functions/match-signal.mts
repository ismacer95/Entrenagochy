import { getStore } from '@netlify/blobs';
import { jsonResponse } from './mvp-shared.mts';

const STORE_NAME = 'entrenagochy-match-rooms';
const ROOM_PREFIX = 'room/';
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

interface StoredMatchRoom {
  code: string;
  createdAt: number;
  updatedAt: number;
  host: PeerParticipant;
  guest?: PeerParticipant;
}

function getMatchStore() {
  return getStore(STORE_NAME);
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
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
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

export default async function handler(req: Request): Promise<Response> {
  const store = getMatchStore();

  if (req.method === 'GET') {
    const url = new URL(req.url);
    const code = sanitizeCode(url.searchParams.get('code'));
    if (!code) {
      return jsonResponse({ ok: false, error: 'Falta código de sala.' }, 400);
    }

    const room = (await store.get(`${ROOM_PREFIX}${code}`, {
      type: 'json',
    })) as StoredMatchRoom | null;

    if (!room || Date.now() - room.updatedAt > ROOM_TTL_MS) {
      return jsonResponse(
        { ok: false, error: 'La sala ya no existe o caducó.' },
        404
      );
    }

    return jsonResponse({ ok: true, room });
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
  const now = Date.now();

  if (action === 'create') {
    let code = sanitizeCode(body.code) || generateRoomCode();
    for (let i = 0; i < 4; i++) {
      const existing = (await store.get(`${ROOM_PREFIX}${code}`, {
        type: 'json',
      })) as StoredMatchRoom | null;
      if (!existing || now - existing.updatedAt > ROOM_TTL_MS) break;
      code = generateRoomCode();
    }

    const host = sanitizeParticipant(body.host);
    if (!host.sdp) {
      return jsonResponse({ ok: false, error: 'Falta oferta WebRTC.' }, 400);
    }

    const room: StoredMatchRoom = {
      code,
      createdAt: now,
      updatedAt: now,
      host,
    };
    await store.setJSON(`${ROOM_PREFIX}${code}`, room);
    return jsonResponse({ ok: true, code, room });
  }

  if (action === 'join') {
    const code = sanitizeCode(body.code);
    if (!code) {
      return jsonResponse({ ok: false, error: 'Código inválido.' }, 400);
    }

    const room = (await store.get(`${ROOM_PREFIX}${code}`, {
      type: 'json',
    })) as StoredMatchRoom | null;
    if (!room || now - room.updatedAt > ROOM_TTL_MS) {
      return jsonResponse(
        { ok: false, error: 'La invitación caducó o ya terminó.' },
        404
      );
    }

    const guest = sanitizeParticipant(body.guest);
    if (!guest.sdp) {
      return jsonResponse({ ok: false, error: 'Falta respuesta WebRTC.' }, 400);
    }

    const updated: StoredMatchRoom = {
      ...room,
      updatedAt: now,
      guest,
    };
    await store.setJSON(`${ROOM_PREFIX}${code}`, updated);
    return jsonResponse({ ok: true, room: updated });
  }

  return jsonResponse({ ok: false, error: 'Acción no soportada.' }, 400);
}
