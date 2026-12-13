import { WORLD_W, WORLD_H, MARGIN_X, MARGIN_Y, POST_L, POST_R, PLAYER_RAD, BALL_RAD } from './renderer.js';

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
  KICK_TIMEOUT_SEC: 7
};

const AI_PRESETS = {
  easy:   { label: 'Regional', speedMult: 0.62, gkSpeedMult: 0.30, thinkMs: 420, controlDelayMs: 550, stealFrames: 50, shotPower: 6.4, aimJitter: 85, passJitter: 0.22, shootRange: 250 },
  normal: { label: 'Tercera',  speedMult: 0.75, gkSpeedMult: 0.42, thinkMs: 280, controlDelayMs: 360, stealFrames: 36, shotPower: 7.4, aimJitter: 58, passJitter: 0.14, shootRange: 270 },
  pro:    { label: 'Leyenda',  speedMult: 0.88, gkSpeedMult: 0.54, thinkMs: 180, controlDelayMs: 220, stealFrames: 25, shotPower: 8.6, aimJitter: 32, passJitter: 0.06, shootRange: 295 }
};
const PLAYER_STEAL_FRAMES = 24; // ~0.40s sustained contact for player tackles

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function getFormationPositions(team, formationStr) {
  let poses;
  if (formationStr === '3-1') {
    poses = [
      { x: 250, y: 825, role: 'GK', jersey: 1 },
      { x: 250, y: 705, role: 'FP', jersey: 3 },
      { x: 96,  y: 645, role: 'FP', jersey: 2 },
      { x: 404, y: 645, role: 'FP', jersey: 8 },
      { x: 250, y: 485, role: 'FP', jersey: 6 }
    ];
  } else if (formationStr === '2-2') {
    poses = [
      { x: 250, y: 825, role: 'GK', jersey: 1 },
      { x: 155, y: 695, role: 'FP', jersey: 3 },
      { x: 345, y: 695, role: 'FP', jersey: 8 },
      { x: 155, y: 515, role: 'FP', jersey: 2 },
      { x: 345, y: 515, role: 'FP', jersey: 6 }
    ];
  } else if (formationStr === '4-0') {
    poses = [
      { x: 250, y: 825, role: 'GK', jersey: 1 },
      { x: 96,  y: 635, role: 'FP', jersey: 2 },
      { x: 196, y: 675, role: 'FP', jersey: 3 },
      { x: 304, y: 675, role: 'FP', jersey: 8 },
      { x: 404, y: 635, role: 'FP', jersey: 6 }
    ];
  } else {
    poses = [
      { x: 250, y: 825, role: 'GK', jersey: 1 },
      { x: 250, y: 730, role: 'FP', jersey: 3 },
      { x: 118, y: 590, role: 'FP', jersey: 2 },
      { x: 382, y: 590, role: 'FP', jersey: 8 },
      { x: 250, y: 485, role: 'FP', jersey: 6 }
    ];
  }

  if (team === 'p2') {
    return poses.map(p => ({
      x: WORLD_W - p.x,
      y: WORLD_H - p.y,
      role: p.role,
      jersey: p.jersey
    }));
  }
  return poses;
}

export class LocalMatchEngine {
  constructor(options, onStateUpdate) {
    this.onStateUpdate = onStateUpdate;
    this.difficulty = AI_PRESETS[options.difficulty] ? options.difficulty : 'normal';
    this.aiCfg = AI_PRESETS[this.difficulty];
    this.goalLimit = 3;
    this.durationSec = 120;
    this.humanOpponent = Boolean(options.humanOpponent);

    this.intervalId = null;
    this.goalTimer = null;
    this.simTimeMs = 0;
    this.lastAiThinkAt = -9999;
    this.aiBallAcquiredAt = 0;
    this.lastBallOwnerId = null;

    // Local es siempre morado (#573E8C) y el contrincante rojo (#DC2626)
    const p1Color = '#573E8C';
    const p2Color = options.rivalColor || '#DC2626';
    const rivalNameClean = (options.rivalName || `IA ${this.aiCfg.label}`)
      .trim()
      .toUpperCase()
      .slice(0, 14);
    const aiFormations = ['1-2-1', '3-1', '2-2', '4-0'];
    const p2Form = options.rivalFormation || aiFormations[Math.floor(Math.random() * aiFormations.length)];

    this.state = {
      status: 'playing',
      settings: { goalLimit: this.goalLimit, durationSec: this.durationSec },
      teamInfo: {
        p1: {
          name: (options.name || 'ISMA').toUpperCase().slice(0, 14),
          color: p1Color,
          formation: options.formation || '1-2-1',
          ballSkin: options.ballSkin || 'ball_classic'
        },
        p2: {
          name: rivalNameClean,
          color: p2Color,
          formation: p2Form,
          ballSkin: options.ballSkin || 'ball_classic'
        }
      },
      players: [],
      ball: { x: 250, y: 450, vx: 0, vy: 0, lastTeam: 'p2', lastKickerId: null, isShot: false },
      score: { p1: 0, p2: 0 },
      stats: {
        p1: { shots: 0, passes: 0, steals: 0, saves: 0 },
        p2: { shots: 0, passes: 0, steals: 0, saves: 0 }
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
      lastTick: Date.now()
    };

    this.initMatch(true);
  }

  start() {
    this.stop();
    this.state.lastTick = Date.now();
    this.emit();
    this.intervalId = setInterval(() => this.step(), 1000 / 60);
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.goalTimer) {
      clearTimeout(this.goalTimer);
      this.goalTimer = null;
    }
  }

  rematch() {
    this.stop();
    this.simTimeMs = 0;
    this.lastAiThinkAt = -9999;
    this.aiBallAcquiredAt = 0;
    this.lastBallOwnerId = null;
    this.state.status = 'playing';
    this.state.score = { p1: 0, p2: 0 };
    this.state.stats = {
      p1: { shots: 0, passes: 0, steals: 0, saves: 0 },
      p2: { shots: 0, passes: 0, steals: 0, saves: 0 }
    };
    this.state.timeRemaining = this.durationSec;
    this.state.winner = null;
    this.state.ball.lastTeam = 'p2';
    this.initMatch(true);
    this.start();
  }

  pushEvent(type, extra = {}) {
    this.state.eventSeq += 1;
    this.state.lastEvent = { seq: this.state.eventSeq, type, ...extra };
  }

  emit() {
    this.onStateUpdate(this.state);
  }

  resetFormations() {
    const p1Pos = getFormationPositions('p1', this.state.teamInfo.p1.formation);
    const p2Pos = getFormationPositions('p2', this.state.teamInfo.p2.formation);
    const c1 = this.state.teamInfo.p1.color;
    const c2 = this.state.teamInfo.p2.color;

    if (this.state.players.length === 0) {
      for (let i = 0; i < 5; i++) {
        this.state.players.push({
          id: i, x: p1Pos[i].x, y: p1Pos[i].y, team: 'p1',
          role: p1Pos[i].role, jersey: p1Pos[i].jersey, color: c1,
          target: null, immune: 0, stealCharge: 0
        });
      }
      for (let i = 0; i < 5; i++) {
        this.state.players.push({
          id: i + 5, x: p2Pos[i].x, y: p2Pos[i].y, team: 'p2',
          role: p2Pos[i].role, jersey: p2Pos[i].jersey, color: c2,
          target: null, immune: 0, stealCharge: 0
        });
      }
    } else {
      for (let i = 0; i < 5; i++) {
        Object.assign(this.state.players[i], {
          x: p1Pos[i].x, y: p1Pos[i].y, target: null, immune: 0, stealCharge: 0
        });
        Object.assign(this.state.players[i + 5], {
          x: p2Pos[i].x, y: p2Pos[i].y, target: null, immune: 0, stealCharge: 0
        });
      }
    }
  }

  placeKicker() {
    const isGoalClearance = this.state.statusMsg.includes('META');
    let kickerId = -1;
    let minDist = Infinity;

    for (const p of this.state.players) {
      if (p.team !== this.state.turnToKick) continue;
      if (isGoalClearance) {
        if (p.role === 'GK') { kickerId = p.id; break; }
      } else if (p.role !== 'GK') {
        const d = Math.hypot(p.x - this.state.outX, p.y - this.state.outY);
        if (d < minDist) { minDist = d; kickerId = p.id; }
      }
    }

    if (kickerId !== -1) {
      const kicker = this.state.players.find(p => p.id === kickerId);
      if (kicker) {
        kicker.x = this.state.outX;
        kicker.y = this.state.outY;
        kicker.target = null;
        this.state.ballOwnerId = kicker.id;
      }
    }
  }

  initMatch(isKickoff = false) {
    this.resetFormations();
    this.state.ball = {
      x: 250, y: 450, vx: 0, vy: 0,
      lastTeam: this.state.ball.lastTeam || 'p2',
      lastKickerId: null, isShot: false
    };
    this.state.ballOwnerId = null;
    this.state.isGoal = false;
    this.state.isOut = false;
    this.state.turnToKick = null;
    this.state.kickTimeRemaining = CONFIG.KICK_TIMEOUT_SEC;
    this.state.statusMsg = '';

    if (isKickoff) {
      const receivingTeam = this.state.ball.lastTeam === 'p1' ? 'p2' : 'p1';
      this.triggerOut(250, 450, 'SAQUE INICIO', receivingTeam);
    }
  }

  triggerOut(x, y, label, forcedTeam = null) {
    if (this.state.isGoal) return;
    this.state.isOut = true;
    this.state.turnToKick = forcedTeam || (this.state.ball.lastTeam === 'p1' ? 'p2' : 'p1');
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

    const teamName = this.state.turnToKick === 'p1' ? this.state.teamInfo.p1.name : this.state.teamInfo.p2.name;
    this.state.statusMsg = `${label} · ${teamName}`;

    this.resetFormations();
    this.placeKicker();
    this.pushEvent('whistle_short');
  }

  handleEndLine(x, defendingTeam) {
    const isCorner = this.state.ball.lastTeam === defendingTeam;
    const type = isCorner ? 'CÓRNER' : 'SAQUE META';
    let kickX;
    let kickY;
    if (isCorner) {
      kickX = x < WORLD_W / 2 ? MARGIN_X + 14 : WORLD_W - MARGIN_X - 14;
      kickY = defendingTeam === 'p2' ? MARGIN_Y + 14 : WORLD_H - MARGIN_Y - 14;
    } else {
      kickX = 250;
      kickY = defendingTeam === 'p1' ? WORLD_H - MARGIN_Y - 46 : MARGIN_Y + 46;
    }
    this.triggerOut(kickX, kickY, type);
  }

  goal(scoringTeam) {
    if (this.state.isGoal || this.state.status !== 'playing') return;
    this.state.isGoal = true;
    this.state.ballOwnerId = null;
    this.state.ball.isShot = false;
    scoringTeam === 'p1' ? this.state.score.p1++ : this.state.score.p2++;
    this.state.ball.lastTeam = scoringTeam;

    const scorerName = scoringTeam === 'p1' ? this.state.teamInfo.p1.name : this.state.teamInfo.p2.name;
    this.state.statusMsg = `¡GOL DE ${scorerName}!`;
    this.pushEvent('whistle_goal', { team: scoringTeam });
    this.emit();

    if (this.goalTimer) clearTimeout(this.goalTimer);
    if (this.state.score.p1 >= this.goalLimit || this.state.score.p2 >= this.goalLimit) {
      this.goalTimer = setTimeout(() => {
        this.finishMatch();
      }, 2300);
    } else {
      this.goalTimer = setTimeout(() => {
        if (this.state.status !== 'playing') return;
        this.initMatch(true);
        this.emit();
      }, 2400);
    }
  }

  finishMatch() {
    this.state.status = 'ended';
    if (this.state.score.p1 > this.state.score.p2) this.state.winner = this.state.teamInfo.p1.name;
    else if (this.state.score.p2 > this.state.score.p1) this.state.winner = this.state.teamInfo.p2.name;
    else this.state.winner = 'EMPATE';
    this.pushEvent('whistle_end');
    this.emit();
    this.stop();
  }

  setFormation(formation, team = 'p1') {
    const targetTeam = team === 'p2' ? 'p2' : 'p1';
    this.state.teamInfo[targetTeam].formation = formation;
    if (this.state.isOut || this.state.isGoal) {
      this.resetFormations();
      if (this.state.isOut && !this.state.isGoal) this.placeKicker();
      this.emit();
    }
  }

  handleAction(action, team = 'p1') {
    if (this.state.status !== 'playing' || this.state.isGoal) return;
    const player = this.state.players.find(p => p.id === action.playerId);
    if (!player || player.team !== team) return;

    if (action.type === 'move' && action.target) {
      if (this.state.isOut && this.state.ballOwnerId === player.id) return;
      player.target = {
        x: clamp(action.target.x, MARGIN_X + 6, WORLD_W - MARGIN_X - 6),
        y: clamp(action.target.y, MARGIN_Y + 6, WORLD_H - MARGIN_Y - 6)
      };
    } else if (action.type === 'shoot' && this.state.ballOwnerId === player.id) {
      this.executeKick(player, action.vx, action.vy);
    }
  }

  executeKick(player, rawVx, rawVy) {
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
    this.pushEvent(clampedSpeed >= 7.5 ? 'shoot_hard' : 'kick', { team: player.team });
  }

  pointToSegmentDist(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 0.001) return Math.hypot(px - ax, py - ay);
    const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
    return Math.hypot(px - (ax + t * abx), py - (ay + t * aby));
  }

  isLaneClear(ax, ay, bx, by, blockers, clearance = 32) {
    return !blockers.some(b => this.pointToSegmentDist(b.x, b.y, ax, ay, bx, by) < clearance);
  }

  assignClosestTargets(players, slots) {
    if (players.length === 0 || slots.length === 0) return;
    // Greedy / optimal small matching (up to 3-4 players) to avoid crossing paths
    const perms = [];
    const n = players.length;
    if (n === 3 && slots.length === 3) {
      const idxPerms = [
        [0, 1, 2], [0, 2, 1], [1, 0, 2],
        [1, 2, 0], [2, 0, 1], [2, 1, 0]
      ];
      let bestCost = Infinity;
      let bestAssign = idxPerms[0];
      for (const perm of idxPerms) {
        let cost = 0;
        for (let i = 0; i < 3; i++) {
          cost += Math.hypot(players[i].x - slots[perm[i]].x, players[i].y - slots[perm[i]].y);
        }
        if (cost < bestCost) {
          bestCost = cost;
          bestAssign = perm;
        }
      }
      for (let i = 0; i < 3; i++) {
        players[i].target = { x: slots[bestAssign[i]].x, y: slots[bestAssign[i]].y };
      }
      return;
    }

    const used = new Set();
    for (const p of players) {
      let bestSlot = null;
      let bestDist = Infinity;
      slots.forEach((slot, idx) => {
        if (used.has(idx)) return;
        const d = Math.hypot(p.x - slot.x, p.y - slot.y);
        if (d < bestDist) {
          bestDist = d;
          bestSlot = { slot, idx };
        }
      });
      if (bestSlot) {
        used.add(bestSlot.idx);
        p.target = { x: bestSlot.slot.x, y: bestSlot.slot.y };
      }
    }
    void perms;
  }

  pickBestPassTarget(passer, teammates, defenders) {
    let best = null;
    let bestScore = -Infinity;

    for (const mate of teammates) {
      if (mate.id === passer.id) continue;
      const dist = Math.hypot(mate.x - passer.x, mate.y - passer.y);
      if (dist < 45) continue;

      const clear = this.isLaneClear(passer.x, passer.y, mate.x, mate.y, defenders, 28);
      const nearestDef = defenders.reduce(
        (m, d) => Math.min(m, Math.hypot(d.x - mate.x, d.y - mate.y)),
        Infinity
      );

      // Strongly prioritize the most advanced teammate toward p1's goal (higher y)
      let score = 0;
      score += mate.y * 0.55;
      score += (mate.y - passer.y) * 1.15;
      score += Math.min(nearestDef, 130) * 0.65;
      score += clear ? 140 : -160;
      if (mate.role === 'GK') score -= 220;

      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best ? { mate: best, score: bestScore } : null;
  }

  pickShotTargetX(shooter, defenders, p1GK) {
    const goalY = WORLD_H - MARGIN_Y + 6;
    const candidates = [POST_L + 22, 250, POST_R - 22];
    let bestX = 250;
    let bestScore = -Infinity;

    for (const gx of candidates) {
      const clear = this.isLaneClear(shooter.x, shooter.y, gx, goalY, defenders, 24);
      const distFromGK = p1GK ? Math.abs(gx - p1GK.x) : 40;
      const score = (clear ? 150 : 0) + distFromGK;
      if (score > bestScore) {
        bestScore = score;
        bestX = gx;
      }
    }
    return clamp(bestX + (Math.random() - 0.5) * (this.aiCfg.aimJitter * 1.35), POST_L + 10, POST_R - 10);
  }

  thinkAI() {
    if (this.simTimeMs - this.lastAiThinkAt < this.aiCfg.thinkMs) return;
    this.lastAiThinkAt = this.simTimeMs;

    const s = this.state;
    const aiPlayers = s.players.filter(p => p.team === 'p2');
    const p1Players = s.players.filter(p => p.team === 'p1');
    const p1GK = p1Players.find(p => p.role === 'GK');
    const p1Field = p1Players.filter(p => p.role !== 'GK');

    const aiGK = aiPlayers.find(p => p.role === 'GK');
    const aiField = aiPlayers.filter(p => p.role !== 'GK');
    const owner = s.players.find(p => p.id === s.ballOwnerId);

    // 1. Dead-ball kick for AI
    if (s.isOut && s.turnToKick === 'p2' && owner && owner.team === 'p2') {
      if (s.kickTimeRemaining < CONFIG.KICK_TIMEOUT_SEC - 1.2) {
        const passChoice = this.pickBestPassTarget(owner, aiField, p1Players);
        if (passChoice && (owner.y < 660 || passChoice.mate.y > owner.y)) {
          const leadY = clamp(passChoice.mate.y + 18, MARGIN_Y + 30, WORLD_H - MARGIN_Y - 30);
          const angle = Math.atan2(leadY - owner.y, passChoice.mate.x - owner.x) + (Math.random() - 0.5) * this.aiCfg.passJitter;
          const dist = Math.hypot(passChoice.mate.x - owner.x, leadY - owner.y);
          const power = clamp(4.5 + dist / 88, 4.6, 7.2);
          this.executeKick(owner, Math.cos(angle) * power, Math.sin(angle) * power);
        } else {
          const aimX = this.pickShotTargetX(owner, p1Players, p1GK);
          const angle = Math.atan2((WORLD_H - MARGIN_Y) - owner.y, aimX - owner.x);
          this.executeKick(owner, Math.cos(angle) * this.aiCfg.shotPower, Math.sin(angle) * this.aiCfg.shotPower);
        }
      }
      return;
    }

    // 2. AI GK stays near goal line with realistic coverage (beatable at corners)
    if (aiGK && s.ballOwnerId !== aiGK.id) {
      const targetX = clamp(250 + (s.ball.x - 250) * 0.28, POST_L + 26, POST_R - 26);
      aiGK.target = { x: targetX, y: MARGIN_Y + 20 };
    }

    // 3. AI in Attack: seek width on both flanks, pass to most advanced open teammate
    if (owner && owner.team === 'p2') {
      const goalY = WORLD_H - MARGIN_Y;
      const distToGoal = Math.hypot(250 - owner.x, goalY - owner.y);
      const nearestThreat = p1Players.reduce(
        (best, p) => {
          const d = Math.hypot(p.x - owner.x, p.y - owner.y);
          return d < best.d ? { d, p } : best;
        },
        { d: Infinity, p: null }
      );
      const canActOnBall = (this.simTimeMs - this.aiBallAcquiredAt) >= this.aiCfg.controlDelayMs;

      // GK distributes wide to an open wing teammate (after a human pause)
      if (owner.role === 'GK') {
        if (!canActOnBall) return;
        const passChoice = this.pickBestPassTarget(owner, aiField, p1Players);
        if (passChoice) {
          const angle = Math.atan2(passChoice.mate.y - owner.y, passChoice.mate.x - owner.x) + (Math.random() - 0.5) * this.aiCfg.passJitter;
          const dist = Math.hypot(passChoice.mate.x - owner.x, passChoice.mate.y - owner.y);
          const power = clamp(4.6 + dist / 85, 4.8, 7.2);
          this.executeKick(owner, Math.cos(angle) * power, Math.sin(angle) * power);
        } else {
          const sideX = owner.x < 250 ? 410 : 90;
          const angle = Math.atan2(380 - owner.y, sideX - owner.x) + (Math.random() - 0.5) * this.aiCfg.passJitter;
          this.executeKick(owner, Math.cos(angle) * 6.8, Math.sin(angle) * 6.8);
        }
        return;
      }

      // Check shooting opportunity (only after controlDelayMs)
      if (canActOnBall) {
        const shotAimX = this.pickShotTargetX(owner, p1Players, p1GK);
        const shotLaneOpen = this.isLaneClear(owner.x, owner.y, shotAimX, goalY, p1Field, 22);
        if (distToGoal < this.aiCfg.shootRange && (shotLaneOpen || distToGoal < 195)) {
          const angle = Math.atan2(goalY - owner.y, shotAimX - owner.x);
          this.executeKick(owner, Math.cos(angle) * this.aiCfg.shotPower, Math.sin(angle) * this.aiCfg.shotPower);
          return;
        }

        // Pass to the most advanced open teammate (with human pass dispersion)
        const passChoice = this.pickBestPassTarget(owner, aiField, p1Players);
        if (passChoice && passChoice.score > 160 && (passChoice.mate.y > owner.y + 30 || nearestThreat.d < 95)) {
          const leadY = clamp(passChoice.mate.y + 22, MARGIN_Y + 40, WORLD_H - MARGIN_Y - 50);
          const angle = Math.atan2(leadY - owner.y, passChoice.mate.x - owner.x) + (Math.random() - 0.5) * this.aiCfg.passJitter;
          const dist = Math.hypot(passChoice.mate.x - owner.x, leadY - owner.y);
          const power = clamp(4.4 + dist / 88, 4.6, 7.2);
          this.executeKick(owner, Math.cos(angle) * power, Math.sin(angle) * power);
          return;
        }
      }

      // Dribble forward while steering away from nearby defender
      let dribbleX = clamp(owner.x + (250 - owner.x) * 0.2, MARGIN_X + 36, WORLD_W - MARGIN_X - 36);
      if (nearestThreat.p && nearestThreat.d < 110 && nearestThreat.p.y > owner.y - 12) {
        const evadeDir = owner.x >= nearestThreat.p.x ? 1 : -1;
        dribbleX = clamp(owner.x + evadeDir * 105, MARGIN_X + 36, WORLD_W - MARGIN_X - 36);
      }
      owner.target = {
        x: dribbleX,
        y: Math.min(WORLD_H - MARGIN_Y - 120, owner.y + 95)
      };

      // Wide attacking slots (Amplitud: wings hug sidelines + deep pivot near p1 area)
      const leftWingX = MARGIN_X + 36;
      const rightWingX = WORLD_W - MARGIN_X - 36;
      const pivotY = clamp(Math.max(owner.y + 195, 580), 340, WORLD_H - MARGIN_Y - 105);
      const wingY = clamp(owner.y + 80, 250, WORLD_H - MARGIN_Y - 150);

      let attackSlots;
      if (owner.x < 145) {
        // Owner is on left wing -> right wing, high central/right pivot, and support cierre
        attackSlots = [
          { x: rightWingX, y: wingY },
          { x: 295, y: pivotY },
          { x: 210, y: clamp(owner.y - 95, 165, 540) }
        ];
      } else if (owner.x > WORLD_W - 145) {
        // Owner is on right wing -> left wing, high central/left pivot, and support cierre
        attackSlots = [
          { x: leftWingX, y: wingY },
          { x: 205, y: pivotY },
          { x: 290, y: clamp(owner.y - 95, 165, 540) }
        ];
      } else {
        // Owner is central -> both wings stretch wide to sidelines + pívot stretches high!
        attackSlots = [
          { x: leftWingX, y: wingY },
          { x: rightWingX, y: wingY },
          { x: owner.x < 250 ? 315 : 185, y: pivotY }
        ];
      }

      const others = aiField.filter(p => p.id !== owner.id);
      this.assignClosestTargets(others, attackSlots);
      return;
    }

    // 4. AI Defending: 1 active presser on ball + 3 defenders marking goal-side (between attacker and AI goal)
    const sortedByBall = [...aiField].sort(
      (a, b) => Math.hypot(a.x - s.ball.x, a.y - s.ball.y) - Math.hypot(b.x - s.ball.x, b.y - s.ball.y)
    );
    const presser = sortedByBall[0];
    const defendersLeft = sortedByBall.slice(1);

    if (presser) {
      presser.target = { x: s.ball.x, y: s.ball.y };
    }

    // Sort p1 outfielders by danger (most advanced toward AI's top goal first, i.e., smallest y)
    const threats = [...p1Field].sort((a, b) => a.y - b.y);
    const markSlots = defendersLeft.map((_, idx) => {
      const opp = threats[idx];
      if (!opp) {
        return { x: 250, y: MARGIN_Y + 180 };
      }
      // Looser goal-side defensive mark so human passes & dribbles have breathing room
      const goalSideY = clamp(opp.y - 60, MARGIN_Y + 78, WORLD_H - MARGIN_Y - 140);
      const shadeX = clamp(opp.x + (250 - opp.x) * 0.22 + (Math.random() - 0.5) * 24, MARGIN_X + 36, WORLD_W - MARGIN_X - 36);
      return { x: shadeX, y: goalSideY };
    });

    this.assignClosestTargets(defendersLeft, markSlots);
  }

  checkPostBounce() {
    const posts = [
      { x: POST_L, y: MARGIN_Y },
      { x: POST_R, y: MARGIN_Y },
      { x: POST_L, y: WORLD_H - MARGIN_Y },
      { x: POST_R, y: WORLD_H - MARGIN_Y }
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

  step() {
    const s = this.state;
    if (s.status !== 'playing') return;

    this.simTimeMs += 1000 / 60;
    if (s.ballOwnerId !== this.lastBallOwnerId) {
      this.lastBallOwnerId = s.ballOwnerId;
      const newOwner = s.players.find(p => p.id === s.ballOwnerId);
      if (newOwner && newOwner.team === 'p2') {
        this.aiBallAcquiredAt = this.simTimeMs;
      }
    }
    const now = Date.now();
    if (!s.isGoal && !s.isOut) {
      if (now - s.lastTick >= 1000) {
        s.timeRemaining--;
        s.lastTick = now;
        if (s.timeRemaining <= 0) {
          this.finishMatch();
          return;
        }
      }
    } else {
      s.lastTick = now;
    }

    if (!s.isGoal && !this.humanOpponent) {
      this.thinkAI();
    }

    for (const p of s.players) {
      if (p.immune > 0) p.immune--;

      if (s.isOut && p.team !== s.turnToKick) {
        const dx = p.x - s.outX;
        const dy = p.y - s.outY;
        const dist = Math.hypot(dx, dy);
        if (dist < CONFIG.OUT_SAFE_DIST) {
          const angle = dist > 0.001 ? Math.atan2(dy, dx) : (p.team === 'p1' ? Math.PI / 2 : -Math.PI / 2);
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
        const spd = (!this.humanOpponent && p.team === 'p2')
          ? CONFIG.PLAYER_SPEED * (p.role === 'GK' ? this.aiCfg.gkSpeedMult : this.aiCfg.speedMult)
          : CONFIG.PLAYER_SPEED;
        if (d > 4) {
          const step = Math.min(spd, d);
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
      const ballOwner = s.players.find(p => p.id === s.ballOwnerId);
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
      const ballOwner = s.players.find(p => p.id === s.ballOwnerId);
      if (ballOwner) {
        s.ball.x = ballOwner.x;
        s.ball.y = ballOwner.y;
        s.ball.vx = 0;
        s.ball.vy = 0;

        let stolen = false;
        for (const p of s.players) {
          if (p.team !== ballOwner.team && p.immune === 0 && ballOwner.immune === 0) {
            const inContact = Math.hypot(p.x - s.ball.x, p.y - s.ball.y) < CONFIG.STEAL_DIST;
            if (inContact) {
              p.stealCharge = (p.stealCharge || 0) + 1;
              const needed = (!this.humanOpponent && p.team === 'p2') ? this.aiCfg.stealFrames : PLAYER_STEAL_FRAMES;
              if (p.stealCharge >= needed) {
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
            // GK has slightly tighter catch box on fast shots so corner shots can beat the keeper
            const ballSpeed = Math.hypot(s.ball.vx, s.ball.vy);
            const pickupRad = p.role === 'GK' && ballSpeed > 5.8
              ? PLAYER_RAD + 1
              : PLAYER_RAD + BALL_RAD;
            if (Math.hypot(s.ball.x - p.x, s.ball.y - p.y) < pickupRad && p.immune === 0) {
              if (s.ball.lastKickerId !== null && s.ball.lastKickerId !== p.id && s.ball.lastTeam === p.team) {
                s.stats[p.team].passes++;
              } else if (p.role === 'GK' && s.ball.isShot && s.ball.lastTeam !== p.team) {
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

    this.emit();
  }
}
