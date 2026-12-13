export const WORLD_W = 500;
export const WORLD_H = 900;
export const MARGIN_X = 26;
export const MARGIN_Y = 38;
export const POST_L = 175;
export const POST_R = 325;
export const PLAYER_RAD = 20;
export const BALL_RAD = 10;

export const FIXED_DURATION_SEC = 120;
export const FIXED_GOAL_LIMIT = 3;

const CONFIG = {
  PLAYER_SPEED: 1.7,
  MIN_SHOT_SPEED: 3.4,
  MAX_SHOT_SPEED: 10.6,
  BALL_FRICTION: 0.984,
  BALL_STOP_SPEED: 0.12,
  STEAL_DIST: 50,
  POST_RAD: 6,
  IMMUNE_TIME: 70,
  OUT_SAFE_DIST: 88,
  KICK_TIMEOUT_SEC: 7,
  PLAYER_STEAL_FRAMES: 24,
} as const;

export type TeamSide = 'p1' | 'p2';
export type PlayerRole = 'GK' | 'FP';

export interface Point2D {
  x: number;
  y: number;
}

export interface TeamInfoEntry {
  name: string;
  color: string;
  formation: string;
  ballSkin: string;
}

export interface MatchPlayerState {
  id: number;
  x: number;
  y: number;
  team: TeamSide;
  role: PlayerRole;
  jersey: number;
  color: string;
  target: Point2D | null;
  immune: number;
  stealCharge: number;
}

export interface MatchStatsEntry {
  shots: number;
  passes: number;
  steals: number;
  saves: number;
}

export interface MatchEvent {
  seq: number;
  type: string;
  team?: TeamSide;
}

export interface MatchState {
  status: 'waiting' | 'playing' | 'ended';
  settings: { goalLimit: number; durationSec: number };
  teamInfo: { p1: TeamInfoEntry; p2: TeamInfoEntry };
  players: MatchPlayerState[];
  ball: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    lastTeam: TeamSide;
    lastKickerId: number | null;
    isShot: boolean;
  };
  score: { p1: number; p2: number };
  stats: { p1: MatchStatsEntry; p2: MatchStatsEntry };
  ballOwnerId: number | null;
  timeRemaining: number;
  isOut: boolean;
  isGoal: boolean;
  turnToKick: TeamSide | null;
  outX: number;
  outY: number;
  kickTimeRemaining: number;
  statusMsg: string;
  winner: string | null;
  eventSeq: number;
  lastEvent: MatchEvent | null;
  lastTick: number;
}

export interface MatchParticipant {
  name: string;
  formation: string;
  ballSkin: string;
}

export interface MatchActionPayload {
  type: string;
  playerId?: number;
  target?: { x?: number; y?: number };
  vx?: number;
  vy?: number;
}

export type CompactPlayerTuple = [
  number,
  number,
  number,
  [number, number] | null,
];

export interface CompactMatchTick {
  type: 'tick';
  serverHosted: true;
  ts: number;
  s: MatchState['status'];
  t: number;
  sc: [number, number];
  b: [number, number, number, number, TeamSide, number | null, number];
  bo: number | null;
  o: 0 | 1;
  tk: TeamSide | null;
  ox: number;
  oy: number;
  kt: number;
  g: 0 | 1;
  sm: string;
  w: string | null;
  es: number;
  le: MatchEvent | null;
  st: MatchState['stats'];
  ps: CompactPlayerTuple[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export function getFormationPositions(
  team: TeamSide,
  formationStr: string
): Array<{ x: number; y: number; role: PlayerRole; jersey: number }> {
  let poses: Array<{ x: number; y: number; role: PlayerRole; jersey: number }>;

  if (formationStr === '3-1') {
    poses = [
      { x: 250, y: 825, role: 'GK', jersey: 1 },
      { x: 250, y: 705, role: 'FP', jersey: 3 },
      { x: 96, y: 645, role: 'FP', jersey: 2 },
      { x: 404, y: 645, role: 'FP', jersey: 8 },
      { x: 250, y: 485, role: 'FP', jersey: 6 },
    ];
  } else if (formationStr === '2-2') {
    poses = [
      { x: 250, y: 825, role: 'GK', jersey: 1 },
      { x: 155, y: 695, role: 'FP', jersey: 3 },
      { x: 345, y: 695, role: 'FP', jersey: 8 },
      { x: 155, y: 515, role: 'FP', jersey: 2 },
      { x: 345, y: 515, role: 'FP', jersey: 6 },
    ];
  } else if (formationStr === '4-0') {
    poses = [
      { x: 250, y: 825, role: 'GK', jersey: 1 },
      { x: 96, y: 635, role: 'FP', jersey: 2 },
      { x: 196, y: 675, role: 'FP', jersey: 3 },
      { x: 304, y: 675, role: 'FP', jersey: 8 },
      { x: 404, y: 635, role: 'FP', jersey: 6 },
    ];
  } else {
    poses = [
      { x: 250, y: 825, role: 'GK', jersey: 1 },
      { x: 250, y: 730, role: 'FP', jersey: 3 },
      { x: 118, y: 590, role: 'FP', jersey: 2 },
      { x: 382, y: 590, role: 'FP', jersey: 8 },
      { x: 250, y: 485, role: 'FP', jersey: 6 },
    ];
  }

  if (team === 'p2') {
    return poses.map((p) => ({
      x: WORLD_W - p.x,
      y: WORLD_H - p.y,
      role: p.role,
      jersey: p.jersey,
    }));
  }
  return poses;
}

export class AuthoritativeMatchEngine {
  public readonly state: MatchState;
  private readonly goalLimit = FIXED_GOAL_LIMIT;
  private readonly durationSec = FIXED_DURATION_SEC;
  private readonly onBroadcastFull: (state: MatchState) => void;
  private readonly onBroadcastTick: (tick: CompactMatchTick) => void;

  private intervalId: ReturnType<typeof setInterval> | null = null;
  private goalTimer: ReturnType<typeof setTimeout> | null = null;
  private lastStepPerf = 0;
  private accumulatorMs = 0;
  private stepCount = 0;
  private lastBroadcastEventSeq = 0;
  private forceBroadcastNow = false;

  constructor(
    host: MatchParticipant,
    guest: MatchParticipant,
    callbacks: {
      onFullState: (state: MatchState) => void;
      onTick: (tick: CompactMatchTick) => void;
    }
  ) {
    this.onBroadcastFull = callbacks.onFullState;
    this.onBroadcastTick = callbacks.onTick;

    this.state = {
      status: 'playing',
      settings: { goalLimit: this.goalLimit, durationSec: this.durationSec },
      teamInfo: {
        p1: {
          name: (host.name || 'LOCAL').toUpperCase().slice(0, 14),
          color: '#573E8C',
          formation: host.formation || '1-2-1',
          ballSkin: host.ballSkin || 'ball_classic',
        },
        p2: {
          name: (guest.name || 'RIVAL').toUpperCase().slice(0, 14),
          color: '#DC2626',
          formation: guest.formation || '1-2-1',
          ballSkin: host.ballSkin || 'ball_classic',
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
      timeRemaining: this.durationSec,
      isOut: false,
      isGoal: false,
      turnToKick: null,
      outX: 250,
      outY: 450,
      kickTimeRemaining: CONFIG.KICK_TIMEOUT_SEC,
      statusMsg: '',
      winner: null,
      eventSeq: 0,
      lastEvent: null,
      lastTick: Date.now(),
    };

    this.initMatch(true);
  }

  start(): void {
    this.stop();
    this.state.lastTick = Date.now();
    this.lastStepPerf = Date.now();
    this.accumulatorMs = 0;
    this.stepCount = 0;
    this.lastBroadcastEventSeq = this.state.eventSeq;
    this.onBroadcastFull(this.state);

    const STEP_MS = 1000 / 60;
    this.intervalId = setInterval(() => {
      const now = Date.now();
      const elapsed = Math.min(80, Math.max(0, now - this.lastStepPerf));
      this.lastStepPerf = now;
      this.accumulatorMs += elapsed;

      let stepped = false;
      let guard = 0;
      while (this.accumulatorMs >= STEP_MS && guard < 4) {
        this.accumulatorMs -= STEP_MS;
        guard++;
        stepped = true;
        this.step();
        if ((this.state.status as string) !== 'playing') {
          break;
        }
      }

      if (!stepped || (this.state.status as string) !== 'playing') {
        return;
      }

      this.stepCount++;
      const eventChanged = this.state.eventSeq > this.lastBroadcastEventSeq;
      if (this.forceBroadcastNow || eventChanged || this.stepCount % 2 === 0) {
        this.forceBroadcastNow = false;
        this.lastBroadcastEventSeq = this.state.eventSeq;
        this.onBroadcastTick(this.buildCompactTick());
      }
    }, 16);
  }

  stop(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.goalTimer !== null) {
      clearTimeout(this.goalTimer);
      this.goalTimer = null;
    }
  }

  buildCompactTick(): CompactMatchTick {
    const s = this.state;
    return {
      type: 'tick',
      serverHosted: true,
      ts: Date.now(),
      s: s.status,
      t: round1(s.timeRemaining),
      sc: [s.score.p1, s.score.p2],
      b: [
        round1(s.ball.x),
        round1(s.ball.y),
        round2(s.ball.vx),
        round2(s.ball.vy),
        s.ball.lastTeam,
        s.ball.lastKickerId,
        s.ball.isShot ? 1 : 0,
      ],
      bo: s.ballOwnerId,
      o: s.isOut ? 1 : 0,
      tk: s.turnToKick,
      ox: round1(s.outX),
      oy: round1(s.outY),
      kt: round1(s.kickTimeRemaining),
      g: s.isGoal ? 1 : 0,
      sm: s.statusMsg,
      w: s.winner,
      es: s.eventSeq,
      le: s.lastEvent,
      st: s.stats,
      ps: s.players.map((p) => [
        p.id,
        round1(p.x),
        round1(p.y),
        p.target ? [round1(p.target.x), round1(p.target.y)] : null,
      ]),
    };
  }

  private pushEvent(type: string, extra: { team?: TeamSide } = {}): void {
    this.state.eventSeq += 1;
    this.state.lastEvent = { seq: this.state.eventSeq, type, ...extra };
  }

  private resetFormations(): void {
    const p1Pos = getFormationPositions('p1', this.state.teamInfo.p1.formation);
    const p2Pos = getFormationPositions('p2', this.state.teamInfo.p2.formation);
    const c1 = this.state.teamInfo.p1.color;
    const c2 = this.state.teamInfo.p2.color;

    if (this.state.players.length === 0) {
      for (let i = 0; i < 5; i++) {
        this.state.players.push({
          id: i,
          x: p1Pos[i].x,
          y: p1Pos[i].y,
          team: 'p1',
          role: p1Pos[i].role,
          jersey: p1Pos[i].jersey,
          color: c1,
          target: null,
          immune: 0,
          stealCharge: 0,
        });
      }
      for (let i = 0; i < 5; i++) {
        this.state.players.push({
          id: i + 5,
          x: p2Pos[i].x,
          y: p2Pos[i].y,
          team: 'p2',
          role: p2Pos[i].role,
          jersey: p2Pos[i].jersey,
          color: c2,
          target: null,
          immune: 0,
          stealCharge: 0,
        });
      }
    } else {
      for (let i = 0; i < 5; i++) {
        Object.assign(this.state.players[i], {
          x: p1Pos[i].x,
          y: p1Pos[i].y,
          target: null,
          immune: 0,
          stealCharge: 0,
        });
        Object.assign(this.state.players[i + 5], {
          x: p2Pos[i].x,
          y: p2Pos[i].y,
          target: null,
          immune: 0,
          stealCharge: 0,
        });
      }
    }
  }

  private placeKicker(): void {
    const isGoalClearance = this.state.statusMsg.includes('META');
    let kickerId = -1;
    let minDist = Infinity;

    for (const p of this.state.players) {
      if (p.team !== this.state.turnToKick) continue;
      if (isGoalClearance) {
        if (p.role === 'GK') {
          kickerId = p.id;
          break;
        }
      } else if (p.role !== 'GK') {
        const d = Math.hypot(p.x - this.state.outX, p.y - this.state.outY);
        if (d < minDist) {
          minDist = d;
          kickerId = p.id;
        }
      }
    }

    if (kickerId !== -1) {
      const kicker = this.state.players.find((p) => p.id === kickerId);
      if (kicker) {
        kicker.x = this.state.outX;
        kicker.y = this.state.outY;
        kicker.target = null;
        this.state.ballOwnerId = kicker.id;
      }
    }
  }

  private initMatch(isKickoff = false): void {
    this.resetFormations();
    this.state.ball = {
      x: 250,
      y: 450,
      vx: 0,
      vy: 0,
      lastTeam: this.state.ball.lastTeam || 'p2',
      lastKickerId: null,
      isShot: false,
    };
    this.state.ballOwnerId = null;
    this.state.isGoal = false;
    this.state.isOut = false;
    this.state.turnToKick = null;
    this.state.kickTimeRemaining = CONFIG.KICK_TIMEOUT_SEC;
    this.state.statusMsg = '';

    if (isKickoff) {
      const receivingTeam: TeamSide =
        this.state.ball.lastTeam === 'p1' ? 'p2' : 'p1';
      this.triggerOut(250, 450, 'SAQUE INICIO', receivingTeam);
    }
  }

  private triggerOut(
    x: number,
    y: number,
    label: string,
    forcedTeam: TeamSide | null = null
  ): void {
    if (this.state.isGoal) return;
    this.state.isOut = true;
    this.state.turnToKick =
      forcedTeam || (this.state.ball.lastTeam === 'p1' ? 'p2' : 'p1');
    this.state.ball.vx = 0;
    this.state.ball.vy = 0;
    this.state.ball.isShot = false;
    this.state.ball.lastKickerId = null;
    this.state.ballOwnerId = null;
    this.state.outX = clamp(x, MARGIN_X + 12, WORLD_W - MARGIN_X - 12);
    this.state.outY = clamp(y, MARGIN_Y + 12, WORLD_H - MARGIN_Y - 12);
    this.state.ball.x = this.state.outX;
    this.state.ball.y = this.state.outY;
    this.state.kickTimeRemaining = CONFIG.KICK_TIMEOUT_SEC;

    const teamName =
      this.state.turnToKick === 'p1'
        ? this.state.teamInfo.p1.name
        : this.state.teamInfo.p2.name;
    this.state.statusMsg = `${label} · ${teamName}`;

    this.resetFormations();
    this.placeKicker();
    this.pushEvent('whistle_short');
  }

  private handleEndLine(x: number, defendingTeam: TeamSide): void {
    const isCorner = this.state.ball.lastTeam === defendingTeam;
    const type = isCorner ? 'CÓRNER' : 'SAQUE META';
    let kickX: number;
    let kickY: number;

    if (isCorner) {
      kickX = x < WORLD_W / 2 ? MARGIN_X + 14 : WORLD_W - MARGIN_X - 14;
      kickY = defendingTeam === 'p2' ? MARGIN_Y + 14 : WORLD_H - MARGIN_Y - 14;
    } else {
      kickX = 250;
      kickY =
        defendingTeam === 'p1' ? WORLD_H - MARGIN_Y - 46 : MARGIN_Y + 46;
    }
    this.triggerOut(kickX, kickY, type);
  }

  private goal(scoringTeam: TeamSide): void {
    if (this.state.isGoal || this.state.status !== 'playing') return;
    this.state.isGoal = true;
    this.state.ballOwnerId = null;
    this.state.ball.isShot = false;
    if (scoringTeam === 'p1') this.state.score.p1++;
    else this.state.score.p2++;
    this.state.ball.lastTeam = scoringTeam;

    const scorerName =
      scoringTeam === 'p1'
        ? this.state.teamInfo.p1.name
        : this.state.teamInfo.p2.name;
    this.state.statusMsg = `¡GOL DE ${scorerName}!`;
    this.pushEvent('whistle_goal', { team: scoringTeam });
    this.lastBroadcastEventSeq = this.state.eventSeq;
    this.onBroadcastTick(this.buildCompactTick());

    if (this.goalTimer !== null) clearTimeout(this.goalTimer);
    if (
      this.state.score.p1 >= this.goalLimit ||
      this.state.score.p2 >= this.goalLimit
    ) {
      this.goalTimer = setTimeout(() => {
        this.finishMatch();
      }, 2300);
    } else {
      this.goalTimer = setTimeout(() => {
        if (this.state.status !== 'playing') return;
        this.initMatch(true);
        this.lastBroadcastEventSeq = this.state.eventSeq;
        this.onBroadcastTick(this.buildCompactTick());
      }, 2400);
    }
  }

  private finishMatch(): void {
    this.state.status = 'ended';
    if (this.state.score.p1 > this.state.score.p2) {
      this.state.winner = this.state.teamInfo.p1.name;
    } else if (this.state.score.p2 > this.state.score.p1) {
      this.state.winner = this.state.teamInfo.p2.name;
    } else {
      this.state.winner = 'EMPATE';
    }
    this.pushEvent('whistle_end');
    this.stop();
    this.onBroadcastFull(this.state);
  }

  setFormation(formation: string, team: TeamSide): void {
    const allowed = ['1-2-1', '3-1', '2-2', '4-0'];
    if (!allowed.includes(formation)) return;
    this.state.teamInfo[team].formation = formation;
    if (this.state.isOut || this.state.isGoal) {
      this.resetFormations();
      if (this.state.isOut && !this.state.isGoal) this.placeKicker();
    }
    this.onBroadcastFull(this.state);
  }

  handleAction(action: MatchActionPayload, team: TeamSide): void {
    if (this.state.status !== 'playing' || this.state.isGoal) return;
    const player = this.state.players.find((p) => p.id === action.playerId);
    if (!player || player.team !== team) return;

    if (action.type === 'move' && action.target) {
      if (this.state.isOut && this.state.ballOwnerId === player.id) return;
      const tx = Number(action.target.x);
      const ty = Number(action.target.y);
      if (!Number.isFinite(tx) || !Number.isFinite(ty)) return;
      player.target = {
        x: clamp(tx, MARGIN_X + 6, WORLD_W - MARGIN_X - 6),
        y: clamp(ty, MARGIN_Y + 6, WORLD_H - MARGIN_Y - 6),
      };
      this.forceBroadcastNow = true;
    } else if (
      action.type === 'shoot' &&
      this.state.ballOwnerId === player.id
    ) {
      const vx = Number(action.vx);
      const vy = Number(action.vy);
      if (!Number.isFinite(vx) || !Number.isFinite(vy)) return;
      this.executeKick(player, vx, vy);
      this.forceBroadcastNow = true;
      this.lastBroadcastEventSeq = this.state.eventSeq;
      this.onBroadcastTick(this.buildCompactTick());
    }
  }

  private executeKick(
    player: MatchPlayerState,
    rawVx: number,
    rawVy: number
  ): void {
    if (this.state.isOut && this.state.turnToKick !== player.team) return;
    const mag = Math.hypot(rawVx, rawVy);
    if (mag < 0.05) return;

    const clampedSpeed = clamp(mag, CONFIG.MIN_SHOT_SPEED, CONFIG.MAX_SHOT_SPEED);
    const vx = (rawVx / mag) * clampedSpeed;
    const vy = (rawVy / mag) * clampedSpeed;

    this.state.ballOwnerId = null;
    this.state.ball.vx = vx;
    this.state.ball.vy = vy;
    this.state.ball.lastTeam = player.team;
    this.state.ball.lastKickerId = player.id;

    const attackingUp = player.team === 'p1';
    const aimedAtGoal = attackingUp ? vy < -2.2 : vy > 2.2;
    const isShot = aimedAtGoal && clampedSpeed >= 6.2;
    this.state.ball.isShot = isShot;
    if (isShot) this.state.stats[player.team].shots++;

    player.immune = 18;
    if (this.state.isOut) {
      this.state.isOut = false;
      this.state.statusMsg = '';
    }
    this.pushEvent(clampedSpeed >= 7.5 ? 'shoot_hard' : 'kick', {
      team: player.team,
    });
  }

  private checkPostBounce(): void {
    const posts = [
      { x: POST_L, y: MARGIN_Y },
      { x: POST_R, y: MARGIN_Y },
      { x: POST_L, y: WORLD_H - MARGIN_Y },
      { x: POST_R, y: WORLD_H - MARGIN_Y },
    ];
    const minDist = BALL_RAD + CONFIG.POST_RAD;

    for (const post of posts) {
      const dx = this.state.ball.x - post.x;
      const dy = this.state.ball.y - post.y;
      const dist = Math.hypot(dx, dy);
      if (dist < minDist && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        this.state.ball.x = post.x + nx * minDist;
        this.state.ball.y = post.y + ny * minDist;

        const dot = this.state.ball.vx * nx + this.state.ball.vy * ny;
        if (dot < 0) {
          this.state.ball.vx = (this.state.ball.vx - 2 * dot * nx) * 0.85;
          this.state.ball.vy = (this.state.ball.vy - 2 * dot * ny) * 0.85;
          this.pushEvent('post');
        }
      }
    }
  }

  private step(): void {
    const s = this.state;
    if (s.status !== 'playing') return;

    const now = Date.now();
    if (!s.isGoal && !s.isOut) {
      if (now - s.lastTick >= 1000) {
        s.timeRemaining--;
        s.lastTick += 1000;
        if (s.timeRemaining <= 0) {
          s.timeRemaining = 0;
          this.finishMatch();
          return;
        }
      }
    } else {
      s.lastTick = now;
    }

    for (const p of s.players) {
      if (p.immune > 0) p.immune--;

      if (s.isOut && p.team !== s.turnToKick) {
        const dx = p.x - s.outX;
        const dy = p.y - s.outY;
        const dist = Math.hypot(dx, dy);
        if (dist < CONFIG.OUT_SAFE_DIST) {
          const angle =
            dist > 0.001
              ? Math.atan2(dy, dx)
              : p.team === 'p1'
                ? Math.PI / 2
                : -Math.PI / 2;
          p.x = s.outX + Math.cos(angle) * CONFIG.OUT_SAFE_DIST;
          p.y = s.outY + Math.sin(angle) * CONFIG.OUT_SAFE_DIST;
          p.target = null;
        }
      }

      if ((s.isOut && s.ballOwnerId === p.id) || s.isGoal) {
        p.target = null;
      }

      if (p.target) {
        const dx = p.target.x - p.x;
        const dy = p.target.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 4) {
          const step = Math.min(CONFIG.PLAYER_SPEED, d);
          p.x += (dx / d) * step;
          p.y += (dy / d) * step;
        } else {
          p.target = null;
        }
      }

      p.x = clamp(p.x, MARGIN_X + 6, WORLD_W - MARGIN_X - 6);
      p.y = clamp(p.y, MARGIN_Y + 6, WORLD_H - MARGIN_Y - 6);
    }

    // Player collisions
    for (let i = 0; i < s.players.length; i++) {
      for (let j = i + 1; j < s.players.length; j++) {
        const p1 = s.players[i];
        const p2 = s.players[j];
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const dist = Math.hypot(dx, dy);
        const minDist = PLAYER_RAD * 2;
        if (dist < minDist) {
          const nx = dist > 0.001 ? dx / dist : 1;
          const ny = dist > 0.001 ? dy / dist : 0;
          const overlap = (minDist - dist) / 2;
          p1.x -= nx * overlap;
          p1.y -= ny * overlap;
          p2.x += nx * overlap;
          p2.y += ny * overlap;
        }
      }
    }

    if (s.isGoal) {
      s.ball.vx *= 0.85;
      s.ball.vy *= 0.85;
      s.ball.x = clamp(s.ball.x + s.ball.vx, POST_L + 10, POST_R - 10);
      s.ball.y = clamp(s.ball.y + s.ball.vy, 10, WORLD_H - 10);
    } else if (s.isOut) {
      const ballOwner = s.players.find((p) => p.id === s.ballOwnerId);
      if (ballOwner) {
        s.ball.x = s.outX;
        s.ball.y = s.outY;
        s.kickTimeRemaining -= 1 / 60;
        if (s.kickTimeRemaining <= 0) {
          s.turnToKick = s.turnToKick === 'p1' ? 'p2' : 'p1';
          ballOwner.immune = 90;
          this.triggerOut(s.outX, s.outY, 'TIEMPO AGOTADO', s.turnToKick);
        }
      } else {
        this.placeKicker();
      }
    } else {
      const ballOwner = s.players.find((p) => p.id === s.ballOwnerId);
      if (ballOwner) {
        s.ball.x = ballOwner.x;
        s.ball.y = ballOwner.y;
        s.ball.vx = 0;
        s.ball.vy = 0;

        let stolen = false;
        for (const p of s.players) {
          if (
            p.team !== ballOwner.team &&
            p.immune === 0 &&
            ballOwner.immune === 0
          ) {
            const inContact =
              Math.hypot(p.x - s.ball.x, p.y - s.ball.y) < CONFIG.STEAL_DIST;
            if (inContact) {
              p.stealCharge = (p.stealCharge || 0) + 1;
              if (p.stealCharge >= CONFIG.PLAYER_STEAL_FRAMES) {
                s.ballOwnerId = p.id;
                s.ball.lastTeam = p.team;
                s.ball.lastKickerId = null;
                s.ball.isShot = false;
                p.immune = CONFIG.IMMUNE_TIME;
                ballOwner.immune = CONFIG.IMMUNE_TIME;
                s.stats[p.team].steals++;
                this.pushEvent('steal', { team: p.team });
                stolen = true;
                break;
              }
            } else {
              p.stealCharge = Math.max(0, (p.stealCharge || 0) - 2);
            }
          } else {
            p.stealCharge = 0;
          }
        }
        if (stolen) {
          for (const pl of s.players) pl.stealCharge = 0;
        }
      } else {
        for (const pl of s.players) pl.stealCharge = 0;
        s.ball.x += s.ball.vx;
        s.ball.y += s.ball.vy;
        s.ball.vx *= CONFIG.BALL_FRICTION;
        s.ball.vy *= CONFIG.BALL_FRICTION;

        if (Math.hypot(s.ball.vx, s.ball.vy) < CONFIG.BALL_STOP_SPEED) {
          s.ball.vx = 0;
          s.ball.vy = 0;
          s.ball.isShot = false;
        }

        this.checkPostBounce();

        const inGoalWidth = s.ball.x > POST_L + 4 && s.ball.x < POST_R - 4;
        if (s.ball.y < MARGIN_Y - 4) {
          if (inGoalWidth) this.goal('p1');
          else this.handleEndLine(s.ball.x, 'p2');
        } else if (s.ball.y > WORLD_H - MARGIN_Y + 4) {
          if (inGoalWidth) this.goal('p2');
          else this.handleEndLine(s.ball.x, 'p1');
        } else if (s.ball.x < MARGIN_X - 4) {
          this.triggerOut(MARGIN_X + 12, s.ball.y, 'BANDA');
        } else if (s.ball.x > WORLD_W - MARGIN_X + 4) {
          this.triggerOut(WORLD_W - MARGIN_X - 12, s.ball.y, 'BANDA');
        } else {
          for (const p of s.players) {
            const ballSpeed = Math.hypot(s.ball.vx, s.ball.vy);
            const pickupRad =
              p.role === 'GK' && ballSpeed > 5.8
                ? PLAYER_RAD + 1
                : PLAYER_RAD + BALL_RAD;
            if (
              Math.hypot(s.ball.x - p.x, s.ball.y - p.y) < pickupRad &&
              p.immune === 0
            ) {
              if (
                s.ball.lastKickerId !== null &&
                s.ball.lastKickerId !== p.id &&
                s.ball.lastTeam === p.team
              ) {
                s.stats[p.team].passes++;
              } else if (
                p.role === 'GK' &&
                s.ball.isShot &&
                s.ball.lastTeam !== p.team
              ) {
                s.stats[p.team].saves++;
              }
              s.ballOwnerId = p.id;
              s.ball.lastTeam = p.team;
              s.ball.lastKickerId = null;
              s.ball.isShot = false;
              break;
            }
          }
        }
      }
    }
  }
}
