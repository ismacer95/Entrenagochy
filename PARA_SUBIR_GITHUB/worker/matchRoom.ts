import { Env } from './env';
import {
  AuthoritativeMatchEngine,
  CompactMatchTick,
  FIXED_DURATION_SEC,
  FIXED_GOAL_LIMIT,
  MatchActionPayload,
  MatchParticipant,
  MatchState,
  TeamSide,
} from './matchEngine';

interface WsAttachment {
  role: 'host' | 'guest';
  participant: MatchParticipant;
  ready: boolean;
}

function sanitizeParticipant(url: URL, fallbackName: string): MatchParticipant {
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
  private engine: AuthoritativeMatchEngine | null = null;

  constructor(ctx: DurableObjectState, _env: Env) {
    this.ctx = ctx;
  }

  private getSockets() {
    const hostWs = this.ctx.getWebSockets('host')[0] ?? null;
    const guestWs = this.ctx.getWebSockets('guest')[0] ?? null;
    const hostAtt = hostWs
      ? (hostWs.deserializeAttachment() as WsAttachment | null)
      : null;
    const guestAtt = guestWs
      ? (guestWs.deserializeAttachment() as WsAttachment | null)
      : null;
    return { hostWs, hostAtt, guestWs, guestAtt };
  }

  private broadcastToRoom(payload: unknown): void {
    const serialized =
      typeof payload === 'string' ? payload : JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets('host')) {
      safeSend(ws, serialized);
    }
    for (const ws of this.ctx.getWebSockets('guest')) {
      safeSend(ws, serialized);
    }
  }

  private buildLobbyState(
    hostAtt: WsAttachment | null,
    guestAtt: WsAttachment | null
  ): MatchState & {
    serverHosted: true;
    playersConnected: { p1: boolean; p2: boolean };
    playersReady: { p1: boolean; p2: boolean };
  } {
    const hostMeta = hostAtt?.participant ?? {
      name: 'LOCAL',
      formation: '1-2-1',
      ballSkin: 'ball_classic',
    };
    const guestMeta = guestAtt?.participant ?? null;
    const bothIn = Boolean(hostAtt && guestAtt);

    return {
      serverHosted: true,
      status: 'waiting',
      settings: {
        goalLimit: FIXED_GOAL_LIMIT,
        durationSec: FIXED_DURATION_SEC,
      },
      playersConnected: {
        p1: Boolean(hostAtt),
        p2: Boolean(guestAtt),
      },
      playersReady: {
        p1: Boolean(hostAtt?.ready),
        p2: Boolean(guestAtt?.ready),
      },
      teamInfo: {
        p1: {
          name: hostMeta.name.toUpperCase().slice(0, 14),
          color: '#573E8C',
          formation: hostMeta.formation,
          ballSkin: hostMeta.ballSkin,
        },
        p2: {
          name: guestMeta
            ? guestMeta.name.toUpperCase().slice(0, 14)
            : 'ESPERANDO RIVAL…',
          color: '#DC2626',
          formation: guestMeta ? guestMeta.formation : '1-2-1',
          ballSkin: hostMeta.ballSkin,
        },
      },
      players: [],
      ball: {
        x: 250,
        y: 450,
        vx: 0,
        vy: 0,
        lastTeam: 'p2',
        lastKickerId: null,
        isShot: false,
      },
      score: { p1: 0, p2: 0 },
      stats: {
        p1: { shots: 0, passes: 0, steals: 0, saves: 0 },
        p2: { shots: 0, passes: 0, steals: 0, saves: 0 },
      },
      ballOwnerId: null,
      timeRemaining: FIXED_DURATION_SEC,
      isOut: false,
      isGoal: false,
      turnToKick: null,
      outX: 250,
      outY: 450,
      kickTimeRemaining: 7,
      statusMsg: bothIn ? 'Pulsa ¡Listo! para empezar' : 'Esperando al rival…',
      winner: null,
      eventSeq: 0,
      lastEvent: null,
      lastTick: Date.now(),
    };
  }

  private setReadyFlag(ws: WebSocket | null, ready: boolean): void {
    if (!ws) return;
    const att = ws.deserializeAttachment() as WsAttachment | null;
    if (!att) return;
    ws.serializeAttachment({
      ...att,
      ready,
    } satisfies WsAttachment);
  }

  private startMatch(hostMeta: MatchParticipant, guestMeta: MatchParticipant): void {
    if (this.engine) {
      this.engine.stop();
      this.engine = null;
    }

    const { hostWs, guestWs } = this.getSockets();
    this.setReadyFlag(hostWs, false);
    this.setReadyFlag(guestWs, false);

    this.engine = new AuthoritativeMatchEngine(hostMeta, guestMeta, {
      onFullState: (state: MatchState) => {
        this.broadcastToRoom({
          type: 'state',
          serverHosted: true,
          state: {
            ...state,
            playersConnected: { p1: true, p2: true },
            playersReady: { p1: false, p2: false },
          },
        });
      },
      onTick: (tick: CompactMatchTick) => {
        this.broadcastToRoom(tick);
      },
    });

    this.engine.start();
  }

  private syncLobbyOrStart(): void {
    const { hostWs, hostAtt, guestWs, guestAtt } = this.getSockets();
    if (!hostWs || !hostAtt) return;

    if (this.engine && this.engine.state.status === 'playing') {
      return;
    }

    if (this.engine && this.engine.state.status === 'ended') {
      const ready = {
        p1: Boolean(hostAtt.ready),
        p2: Boolean(guestAtt?.ready),
      };
      if (guestWs && guestAtt && ready.p1 && ready.p2) {
        this.startMatch(hostAtt.participant, guestAtt.participant);
      } else {
        this.broadcastToRoom({
          type: 'rematch_sync',
          serverHosted: true,
          ready,
        });
      }
      return;
    }

    if (guestWs && guestAtt && hostAtt.ready && guestAtt.ready) {
      this.startMatch(hostAtt.participant, guestAtt.participant);
      return;
    }

    this.broadcastToRoom({
      type: 'state',
      serverHosted: true,
      state: this.buildLobbyState(hostAtt, guestAtt),
    });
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
      if (this.engine) {
        this.engine.stop();
        this.engine = null;
      }

      for (const oldHost of existingHosts) {
        try {
          oldHost.close(4001, 'Replaced by new host session');
        } catch {
          // ignore
        }
      }

      this.ctx.acceptWebSocket(server, ['host']);
      server.serializeAttachment({
        role: 'host',
        participant,
        ready: false,
      } satisfies WsAttachment);

      const activeGuestWs = existingGuests[0];
      const guestAtt = activeGuestWs
        ? (activeGuestWs.deserializeAttachment() as WsAttachment | null)
        : null;
      if (activeGuestWs && guestAtt) {
        this.setReadyFlag(activeGuestWs, false);
      }

      safeSend(server, {
        type: 'ws_welcome',
        serverHosted: true,
        role: 'host',
        host: participant,
        guest: guestAtt?.participant ?? null,
      });

      if (activeGuestWs) {
        safeSend(activeGuestWs, {
          type: 'ws_joined',
          serverHosted: true,
          host: participant,
          guest: guestAtt?.participant ?? null,
        });
      }

      this.syncLobbyOrStart();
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
        prevAtt?.participant?.name?.toLowerCase() ===
        participant.name.toLowerCase();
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

    if (this.engine) {
      this.engine.stop();
      this.engine = null;
    }

    this.ctx.acceptWebSocket(server, ['guest']);
    server.serializeAttachment({
      role: 'guest',
      participant,
      ready: false,
    } satisfies WsAttachment);
    this.setReadyFlag(activeHostWs, false);

    const hostAtt = activeHostWs.deserializeAttachment() as WsAttachment | null;
    const hostMeta: MatchParticipant = hostAtt?.participant ?? {
      name: 'Anfitrión',
      formation: '1-2-1',
      ballSkin: 'ball_classic',
    };

    safeSend(server, {
      type: 'ws_joined',
      serverHosted: true,
      host: hostMeta,
      guest: participant,
    });
    safeSend(activeHostWs, {
      type: 'hello',
      serverHosted: true,
      guest: participant,
    });

    this.syncLobbyOrStart();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(
    ws: WebSocket,
    message: string | ArrayBuffer
  ): Promise<void> {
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

    const team: TeamSide = att.role === 'host' ? 'p1' : 'p2';

    if (parsed.type === 'hello') {
      const meta = (att.role === 'guest' ? parsed.guest : parsed.host) as
        | Partial<MatchParticipant>
        | undefined;
      if (meta && typeof meta === 'object') {
        ws.serializeAttachment({
          ...att,
          participant: {
            name: String(meta.name || att.participant.name)
              .trim()
              .slice(0, 14),
            formation: String(meta.formation || att.participant.formation).slice(
              0,
              8
            ),
            ballSkin: String(meta.ballSkin || att.participant.ballSkin).slice(
              0,
              24
            ),
          },
        } satisfies WsAttachment);
        this.syncLobbyOrStart();
      }
      return;
    }

    if (parsed.type === 'setReady' || parsed.type === 'rematch_req') {
      this.setReadyFlag(ws, true);
      this.syncLobbyOrStart();
      return;
    }

    if (parsed.type === 'setFormation' && typeof parsed.formation === 'string') {
      const nextForm = parsed.formation.slice(0, 8);
      ws.serializeAttachment({
        ...att,
        participant: {
          ...att.participant,
          formation: nextForm,
        },
      } satisfies WsAttachment);
      if (this.engine && this.engine.state.status === 'playing') {
        this.engine.setFormation(nextForm, team);
      } else {
        this.syncLobbyOrStart();
      }
      return;
    }

    if (parsed.type === 'action' && parsed.action && typeof parsed.action === 'object') {
      if (this.engine && this.engine.state.status === 'playing') {
        this.engine.handleAction(parsed.action as MatchActionPayload, team);
      }
      return;
    }

    if (parsed.type === 'leave') {
      if (this.engine) {
        this.engine.stop();
        this.engine = null;
      }
      this.setReadyFlag(ws, false);
      const targetTag = att.role === 'host' ? 'guest' : 'host';
      for (const peer of this.ctx.getWebSockets(targetTag)) {
        this.setReadyFlag(peer, false);
        safeSend(peer, { type: 'leave', role: att.role, serverHosted: true });
      }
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

    if (this.engine) {
      this.engine.stop();
      this.engine = null;
    }

    const targetTag = att.role === 'host' ? 'guest' : 'host';
    const peers = this.ctx.getWebSockets(targetTag);
    for (const peer of peers) {
      this.setReadyFlag(peer, false);
      safeSend(peer, { type: 'leave', role: att.role, serverHosted: true });
    }
  }
}
