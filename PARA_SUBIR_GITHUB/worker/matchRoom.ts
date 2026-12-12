import { Env } from './env';

interface ParticipantMeta {
  name: string;
  formation: string;
  ballSkin: string;
}

interface WsAttachment {
  role: 'host' | 'guest';
  participant: ParticipantMeta;
}

function sanitizeParticipant(url: URL, fallbackName: string): ParticipantMeta {
  const rawName = (url.searchParams.get('name') || fallbackName)
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 14);
  const rawForm = (url.searchParams.get('formation') || '1-2-1').slice(0, 8);
  const rawBall = (url.searchParams.get('ballSkin') || 'ball_classic').slice(0, 24);
  return {
    name: rawName || fallbackName,
    formation: rawForm || '1-2-1',
    ballSkin: rawBall || 'ball_classic',
  };
}

function safeSend(ws: WebSocket, payload: unknown): void {
  try {
    ws.send(typeof payload === 'string' ? payload : JSON.stringify(payload));
  } catch {
    // ignore broken socket
  }
}

export class MatchRoomDO implements DurableObject {
  private ctx: DurableObjectState;

  constructor(ctx: DurableObjectState, _env: Env) {
    this.ctx = ctx;
  }

  async fetch(request: Request): Promise<Response> {
    const upgrade = request.headers.get('Upgrade');
    if (!upgrade || upgrade.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }

    const url = new URL(request.url);
    const roleParam = url.searchParams.get('role');
    const role: 'host' | 'guest' = roleParam === 'host' ? 'host' : 'guest';
    const participant = sanitizeParticipant(
      url,
      role === 'host' ? 'Anfitrión' : 'Rival'
    );

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];

    const existingHosts = this.ctx.getWebSockets('host');
    const existingGuests = this.ctx.getWebSockets('guest');

    if (role === 'host') {
      for (const oldHost of existingHosts) {
        try {
          oldHost.close(4001, 'Replaced by new host session');
        } catch {
          // ignore
        }
      }

      this.ctx.acceptWebSocket(server, ['host']);
      server.serializeAttachment({ role: 'host', participant } satisfies WsAttachment);

      const activeGuestWs = existingGuests[0];
      const guestAtt = activeGuestWs
        ? (activeGuestWs.deserializeAttachment() as WsAttachment | null)
        : null;

      safeSend(server, {
        type: 'ws_welcome',
        role: 'host',
        host: participant,
        guest: guestAtt?.participant ?? null,
      });

      if (activeGuestWs) {
        safeSend(activeGuestWs, {
          type: 'ws_joined',
          host: participant,
          guest: guestAtt?.participant ?? null,
        });
      }

      return new Response(null, { status: 101, webSocket: client });
    }

    // role === 'guest'
    const activeHostWs = existingHosts[0];
    if (!activeHostWs) {
      this.ctx.acceptWebSocket(server, ['rejected']);
      safeSend(server, {
        type: 'room_error',
        error: 'La sala ya no existe o el anfitrión salió.',
      });
      try {
        server.close(4004, 'Room not found');
      } catch {
        // ignore
      }
      return new Response(null, { status: 101, webSocket: client });
    }

    const activeGuestWs = existingGuests[0];
    if (activeGuestWs) {
      const prevAtt = activeGuestWs.deserializeAttachment() as WsAttachment | null;
      const sameUser =
        prevAtt?.participant?.name?.toLowerCase() === participant.name.toLowerCase();
      if (sameUser) {
        try {
          activeGuestWs.close(4002, 'Reconnected from another tab');
        } catch {
          // ignore
        }
      } else {
        this.ctx.acceptWebSocket(server, ['rejected']);
        safeSend(server, {
          type: 'room_error',
          error: 'La sala ya está completa (2/2).',
        });
        try {
          server.close(4003, 'Room full');
        } catch {
          // ignore
        }
        return new Response(null, { status: 101, webSocket: client });
      }
    }

    this.ctx.acceptWebSocket(server, ['guest']);
    server.serializeAttachment({ role: 'guest', participant } satisfies WsAttachment);

    const hostAtt = activeHostWs.deserializeAttachment() as WsAttachment | null;
    const hostMeta: ParticipantMeta = hostAtt?.participant ?? {
      name: 'Anfitrión',
      formation: '1-2-1',
      ballSkin: 'ball_classic',
    };

    // Immediately sync BOTH guest and host so ¡Listo! unlocks right away
    safeSend(server, {
      type: 'ws_joined',
      host: hostMeta,
      guest: participant,
    });
    safeSend(activeHostWs, {
      type: 'hello',
      guest: participant,
    });

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') return;
    const att = ws.deserializeAttachment() as WsAttachment | null;
    if (!att) return;

    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = JSON.parse(message) as Record<string, unknown>;
    } catch {
      return;
    }

    if (!parsed || typeof parsed !== 'object') return;

    if (parsed.type === 'ping') {
      safeSend(ws, { type: 'pong', ts: Date.now() });
      return;
    }

    // Keep attachment up-to-date if guest updates name/formation via hello
    if (att.role === 'guest' && parsed.type === 'hello' && parsed.guest && typeof parsed.guest === 'object') {
      const g = parsed.guest as Partial<ParticipantMeta>;
      ws.serializeAttachment({
        role: 'guest',
        participant: {
          name: String(g.name || att.participant.name).slice(0, 14),
          formation: String(g.formation || att.participant.formation).slice(0, 8),
          ballSkin: String(g.ballSkin || att.participant.ballSkin).slice(0, 24),
        },
      } satisfies WsAttachment);
    }

    // Forward message directly to the opposite peer
    const targetTag = att.role === 'host' ? 'guest' : 'host';
    const peers = this.ctx.getWebSockets(targetTag);
    for (const peer of peers) {
      safeSend(peer, message);
    }
  }

  async webSocketClose(
    ws: WebSocket,
    code: number,
    _reason: string,
    _wasClean: boolean
  ): Promise<void> {
    this.handleDisconnect(ws, code);
  }

  async webSocketError(ws: WebSocket, _error: unknown): Promise<void> {
    this.handleDisconnect(ws, 1011);
  }

  private handleDisconnect(ws: WebSocket, code: number): void {
    const att = ws.deserializeAttachment() as WsAttachment | null;
    try {
      ws.close(code >= 1000 && code <= 4999 ? code : 1000, 'Closed');
    } catch {
      // ignore
    }
    if (!att) return;

    // Ignore intentional session replacement codes (4001/4002)
    if (code === 4001 || code === 4002) return;

    const remainingSameRole = this.ctx
      .getWebSockets(att.role)
      .filter((sock) => sock !== ws);
    if (remainingSameRole.length > 0) return;

    const targetTag = att.role === 'host' ? 'guest' : 'host';
    const peers = this.ctx.getWebSockets(targetTag);
    for (const peer of peers) {
      safeSend(peer, { type: 'leave', role: att.role });
    }
  }
}
