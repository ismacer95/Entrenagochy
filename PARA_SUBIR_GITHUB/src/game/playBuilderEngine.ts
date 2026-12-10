import {
  getPlayVariantFamily,
  PlayPlayerPos,
  PlayStep,
  TeamPlayData,
} from './teamPlays';
import { TeamPlayId } from './types';

export interface PlayFamilyDef {
  key: string;
  title: string;
  category: string;
  playIds: TeamPlayId[];
  /** True for set-pieces (corner / sideline) executed symmetrically on both flanks */
  supportsMirror?: boolean;
  /** Default side shown in the raw JSON ('left' or 'right') */
  naturalSide?: 'left' | 'right';
}

export const PLAY_FAMILIES: PlayFamilyDef[] = [
  // Pausada temporalmente a petición del usuario:
  // {
  //   key: 'posicional',
  //   title: 'Ataque posicional',
  //   category: 'Ataque posicional',
  //   playIds: ['play_pos1', 'play_pos2', 'play_pos3'],
  // },
  {
    key: 'kiwi',
    title: 'KIWI',
    category: 'Córner',
    playIds: ['play_kiwi'],
    supportsMirror: true,
    naturalSide: 'left',
  },
  {
    key: 'pepsi',
    title: 'Pepsi',
    category: 'Córner',
    playIds: ['play_pepsi', 'play_pepsi_v2', 'play_pepsi_v3'],
    supportsMirror: true,
    naturalSide: 'right',
  },
  {
    key: 'limpia',
    title: 'Limpia',
    category: 'Banda ofensiva',
    playIds: ['play_limpia', 'play_limpia_v2', 'play_limpia_v3'],
    supportsMirror: true,
    naturalSide: 'left',
  },
  {
    key: 'num_izq',
    title: 'Número izquierda',
    category: 'Banda izquierda',
    playIds: ['play_num_izq', 'play_num_izq_v2'],
  },
  {
    key: 'num_der',
    title: 'Número derecha',
    category: 'Banda derecha',
    playIds: ['play_num_der', 'play_num_der_v2'],
  },
  {
    key: 'salida_0',
    title: 'Presión 0',
    category: 'Salida de presión portería',
    playIds: ['play_0'],
  },
  {
    key: 'salida_1',
    title: 'Presión 1',
    category: 'Salida de presión portería',
    playIds: ['play_1v1', 'play_1v2'],
  },
  {
    key: 'salida_2',
    title: 'Presión 2',
    category: 'Salida de presión portería',
    playIds: ['play_2'],
  },
];

export type PlayPracticeMode = 'opening' | 'full';

export type TacticalActionKind = 'move' | 'dribble' | 'pass' | 'shoot';

export interface OffBallRequirement {
  playerNumber: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
  dist: number;
}

export interface CompiledPlayTransition {
  fromStepIndex: number;
  toStepIndex: number;
  fromStep: PlayStep;
  toStep: PlayStep;
  holderStart: number;
  holderEnd: number | null; // null on shot
  /** Required off-ball moves BEFORE completing the main transition action */
  requiredPreMoves: OffBallRequirement[];
  /** Optional off-ball moves that players also execute in this step */
  optionalOffBallMoves: OffBallRequirement[];
  /** All valid off-ball moves in this transition (dist >= 6), any can be chosen in any order */
  allOffBallMoves: OffBallRequirement[];
  /** Main ball/progression action once pre-moves condition is satisfied */
  mainAction:
    | { kind: 'offball_only' }
    | { kind: 'dribble'; playerNumber: number; from: { x: number; y: number }; to: { x: number; y: number }; dist: number }
    | { kind: 'pass'; fromPlayer: number; toPlayer: number }
    | { kind: 'shoot'; fromPlayer: number; targetBall: { x: number; y: number } };
}

export interface CompiledPlaySequence {
  play: TeamPlayData;
  effectiveSteps: PlayStep[];
  transitions: CompiledPlayTransition[];
  totalInteractiveSteps: number;
  /** Transition index right after the first PASS (or end of opening dribble+pass) */
  openingEndTransitionIdx: number;
  /** Number of interactive sub-steps in the opening phase (1st move + 1st pass) */
  openingInteractiveSteps: number;
}

export function pointDist(
  a: { x: number; y: number },
  b: { x: number; y: number }
): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function getClosestHomePlayer(
  home: PlayPlayerPos[],
  ball: { x: number; y: number }
): { number: number; dist: number; pos: PlayPlayerPos } {
  let best = home[0];
  let minD = Infinity;
  for (const p of home) {
    const d = pointDist(p, ball);
    if (d < minD) {
      minD = d;
      best = p;
    }
  }
  return { number: best.number, dist: minD, pos: best };
}

/**
 * Extracts effective sequential steps from a raw TeamPlayData (removing trailing
 * static hold frames and micro-adjustments after play completion).
 */
export function getEffectiveSteps(play: TeamPlayData): PlayStep[] {
  const steps = play.steps;
  if (steps.length <= 1) return steps;

  const effective: PlayStep[] = [steps[0]];
  for (let i = 1; i < steps.length; i++) {
    const prev = effective[effective.length - 1];
    const curr = steps[i];
    const bDist = pointDist(prev.ball, curr.ball);
    const maxPlayerMove = Math.max(
      ...curr.home.map((p) => {
        const prevP = prev.home.find((hp) => hp.number === p.number);
        return prevP ? pointDist(prevP, p) : 0;
      })
    );

    if (bDist < 1.5 && maxPlayerMove < 3.0) {
      continue;
    }

    // Skip trailing micro-adjustment (< 9 units) with zero ball movement at the very end
    const isLast = i === steps.length - 1;
    if (isLast && bDist < 1.5 && maxPlayerMove < 9.0) {
      continue;
    }

    effective.push(curr);
  }
  return effective;
}

/**
 * Compiles a TeamPlayData directly into interactive tactical transitions
 * without creating any parallel play format.
 */
export function compilePlaySequence(play: TeamPlayData): CompiledPlaySequence {
  const effectiveSteps = getEffectiveSteps(play);
  const transitions: CompiledPlayTransition[] = [];

  for (let i = 0; i < effectiveSteps.length - 1; i++) {
    const sA = effectiveSteps[i];
    const sB = effectiveSteps[i + 1];

    const cA = getClosestHomePlayer(sA.home, sA.ball);
    const cB = getClosestHomePlayer(sB.home, sB.ball);
    const bMove = pointDist(sA.ball, sB.ball);
    const isShot = play.courtView !== 'half' && sB.ball.x >= 87 && cB.dist > 8.5;
    // Relay off-ball step (e.g. player leaves ball planted at sideline and sprints away while another player steps onto the ball)
    const isRelayOffBall = bMove < 3.5 && cA.number !== cB.number;

    const allOffBallMoves: OffBallRequirement[] = sA.home
      .filter((p) => (isRelayOffBall ? true : p.number !== cA.number))
      .filter((p) => !(play.courtView === 'goal' && p.role === 'GK'))
      .map((pA) => {
        const pB = sB.home.find((hp) => hp.number === pA.number) ?? pA;
        return {
          playerNumber: pA.number,
          from: { x: pA.x, y: pA.y },
          to: { x: pB.x, y: pB.y },
          dist: pointDist(pA, pB),
        };
      })
      .filter((m) => m.dist >= 6.0)
      .sort((a, b) => b.dist - a.dist);

    if (isShot) {
      transitions.push({
        fromStepIndex: i,
        toStepIndex: i + 1,
        fromStep: sA,
        toStep: sB,
        holderStart: cA.number,
        holderEnd: null,
        requiredPreMoves: [],
        optionalOffBallMoves: allOffBallMoves.filter((m) => m.dist >= 14),
        allOffBallMoves,
        mainAction: {
          kind: 'shoot',
          fromPlayer: cA.number,
          targetBall: { x: sB.ball.x, y: sB.ball.y },
        },
      });
      continue;
    }

    if (cA.number === cB.number || isRelayOffBall) {
      const hA = sA.home.find((p) => p.number === cA.number) ?? cA.pos;
      const hB = sB.home.find((p) => p.number === cA.number) ?? cB.pos;
      const hMove = pointDist(hA, hB);

      if (isRelayOffBall || (bMove < 3.5 && hMove < 4.5)) {
        // Pure off-ball movement step (ball stays stationary, including relay kick-in)
        const required = allOffBallMoves.slice(0, 2);
        transitions.push({
          fromStepIndex: i,
          toStepIndex: i + 1,
          fromStep: sA,
          toStep: sB,
          holderStart: cA.number,
          holderEnd: cB.number,
          requiredPreMoves: required,
          optionalOffBallMoves: allOffBallMoves.slice(2),
          allOffBallMoves,
          mainAction: { kind: 'offball_only' },
        });
      } else {
        // Dribble step (ball carrier advances to a new court zone)
        transitions.push({
          fromStepIndex: i,
          toStepIndex: i + 1,
          fromStep: sA,
          toStep: sB,
          holderStart: cA.number,
          holderEnd: cB.number,
          requiredPreMoves: [],
          optionalOffBallMoves: allOffBallMoves,
          allOffBallMoves,
          mainAction: {
            kind: 'dribble',
            playerNumber: cA.number,
            from: { x: hA.x, y: hA.y },
            to: { x: hB.x, y: hB.y },
            dist: hMove,
          },
        });
      }
      continue;
    }

    // Pass from cA to cB
    const recMove = allOffBallMoves.find((m) => m.playerNumber === cB.number);
    const requiredPreMoves: OffBallRequirement[] = [];
    if (recMove && recMove.dist >= 20) {
      requiredPreMoves.push(recMove);
    }

    // For the very first transition (Tr 0), require an opening off-ball move if one exists
    // so the player practices 1st movement + 1st pass (while ANY moving teammate in
    // allOffBallMoves is accepted in any order!).
    if (transitions.length === 0 && requiredPreMoves.length === 0 && allOffBallMoves.length > 0) {
      const openingKeyMove = allOffBallMoves.find((m) => m.dist >= 12);
      if (openingKeyMove) {
        requiredPreMoves.push(openingKeyMove);
      }
    }

    const optionalOffBallMoves = allOffBallMoves.filter(
      (m) =>
        !requiredPreMoves.some((req) => req.playerNumber === m.playerNumber)
    );

    transitions.push({
      fromStepIndex: i,
      toStepIndex: i + 1,
      fromStep: sA,
      toStep: sB,
      holderStart: cA.number,
      holderEnd: cB.number,
      requiredPreMoves,
      optionalOffBallMoves,
      allOffBallMoves,
      mainAction: {
        kind: 'pass',
        fromPlayer: cA.number,
        toPlayer: cB.number,
      },
    });
  }

  const firstPassIdx = transitions.findIndex((t) => t.mainAction.kind === 'pass');
  const openingEndTransitionIdx =
    firstPassIdx >= 0 ? firstPassIdx + 1 : Math.min(1, transitions.length);

  const hasOpeningMoveBeforePass = (() => {
    if (transitions.length === 0) return false;
    const t0 = transitions[0];
    if (t0.mainAction.kind === 'dribble' || t0.mainAction.kind === 'offball_only') {
      return true;
    }
    return t0.allOffBallMoves.length > 0;
  })();

  const openingInteractiveSteps =
    firstPassIdx >= 0
      ? (hasOpeningMoveBeforePass ? 2 : 1)
      : Math.min(1, transitions.length);

  const totalInteractiveSteps = transitions.reduce((sum, t, idx) => {
    if (t.mainAction.kind === 'offball_only') {
      return sum + Math.max(1, t.requiredPreMoves.length);
    }
    const needsMove =
      idx === 0
        ? t.allOffBallMoves.length > 0 && t.mainAction.kind === 'pass'
        : t.requiredPreMoves.length > 0;
    return sum + (needsMove ? 1 : 0) + 1;
  }, 0);

  return {
    play,
    effectiveSteps,
    transitions,
    totalInteractiveSteps,
    openingEndTransitionIdx,
    openingInteractiveSteps,
  };
}

export function isMoveWithinTolerance(
  target: { x: number; y: number },
  chosen: { x: number; y: number },
  moveDist: number
): boolean {
  const tolerance = Math.min(24, Math.max(18, moveDist * 0.45));
  return pointDist(target, chosen) <= tolerance;
}

export function getPlayFamilyForId(playId: TeamPlayId): PlayFamilyDef {
  return (
    PLAY_FAMILIES.find((f) => f.playIds.includes(playId)) ?? PLAY_FAMILIES[0]
  );
}

export function getVariantShortLabel(playId: TeamPlayId): string {
  const family = getPlayVariantFamily(playId);
  const found = family.find((v) => v.id === playId);
  return found ? found.label : '';
}

export interface ExpectedHintTarget {
  kind: TacticalActionKind;
  playerNumber: number;
  /** All teammates that are equally valid to move first in this step */
  alternativePlayers?: number[];
  toPlayerNumber?: number;
  targetZone?: { x: number; y: number };
  description: string;
}

/**
 * Moving ANY valid off-ball player in this transition satisfies the pre-move requirement,
 * rather than locking the player to one arbitrary teammate order.
 */
function hasSatisfiedPreMoves(
  seq: CompiledPlaySequence,
  trIdx: number,
  completedPreMoves: number[]
): boolean {
  const tr = seq.transitions[trIdx];
  if (!tr) return false;
  if (tr.requiredPreMoves.length === 0) return true;
  return completedPreMoves.some((num) =>
    tr.allOffBallMoves.some((m) => m.playerNumber === num)
  );
}

/**
 * Returns what the active target play expects next at (transitionIdx, completedOffBallPlayers).
 */
export function getNextExpectedHint(
  compiled: CompiledPlaySequence,
  transitionIdx: number,
  completedPreMoves: number[]
): ExpectedHintTarget | null {
  const tr = compiled.transitions[transitionIdx];
  if (!tr) return null;

  const preSatisfied = hasSatisfiedPreMoves(compiled, transitionIdx, completedPreMoves);

  if (!preSatisfied && tr.requiredPreMoves.length > 0) {
    const primary = tr.requiredPreMoves[0];
    const allChoices = tr.allOffBallMoves.map((m) => m.playerNumber);
    const others = allChoices.filter((n) => n !== primary.playerNumber);
    const choicesText =
      allChoices.length > 1
        ? `Mueve una jugadora sin balón (${allChoices.map((n) => `J${n}`).join(', ')})`
        : `Mueve a J${primary.playerNumber} sin balón hacia su zona`;

    return {
      kind: 'move',
      playerNumber: primary.playerNumber,
      alternativePlayers: others,
      targetZone: primary.to,
      description: choicesText,
    };
  }

  if (tr.mainAction.kind === 'offball_only') {
    const pending = tr.allOffBallMoves.filter(
      (m) => !completedPreMoves.includes(m.playerNumber)
    );
    const target = pending[0] ?? tr.allOffBallMoves[0];
    if (target) {
      return {
        kind: 'move',
        playerNumber: target.playerNumber,
        alternativePlayers: pending.slice(1).map((m) => m.playerNumber),
        targetZone: target.to,
        description: `Mueve a J${target.playerNumber} sin balón hacia su zona`,
      };
    }
  }

  if (tr.mainAction.kind === 'dribble') {
    return {
      kind: 'dribble',
      playerNumber: tr.mainAction.playerNumber,
      alternativePlayers: tr.allOffBallMoves
        .filter((m) => !completedPreMoves.includes(m.playerNumber))
        .map((m) => m.playerNumber),
      targetZone: tr.mainAction.to,
      description: `Conduce con J${tr.mainAction.playerNumber} hacia la zona marcada`,
    };
  }

  if (tr.mainAction.kind === 'pass') {
    return {
      kind: 'pass',
      playerNumber: tr.mainAction.fromPlayer,
      toPlayerNumber: tr.mainAction.toPlayer,
      description: `Pasa el balón de J${tr.mainAction.fromPlayer} a J${tr.mainAction.toPlayer}`,
    };
  }

  if (tr.mainAction.kind === 'shoot') {
    return {
      kind: 'shoot',
      playerNumber: tr.mainAction.fromPlayer,
      targetZone: tr.mainAction.targetBall,
      description: `Dispara a portería con J${tr.mainAction.fromPlayer}`,
    };
  }

  return null;
}

/**
 * Computes how many interactive sub-steps have already been completed up to
 * (transitionIdx, completedPreMoves).
 */
export function getCompletedSubStepsCount(
  compiled: CompiledPlaySequence,
  transitionIdx: number,
  completedPreMoves: number[],
  practiceMode: PlayPracticeMode = 'opening'
): number {
  if (practiceMode === 'opening') {
    if (transitionIdx >= compiled.openingEndTransitionIdx) {
      return compiled.openingInteractiveSteps;
    }
    if (transitionIdx > 0 || completedPreMoves.length > 0) {
      return Math.min(1, compiled.openingInteractiveSteps - 1);
    }
    return 0;
  }

  let count = 0;
  for (let i = 0; i < transitionIdx && i < compiled.transitions.length; i++) {
    const t = compiled.transitions[i];
    if (t.mainAction.kind === 'offball_only') {
      count += Math.max(1, t.requiredPreMoves.length);
    } else {
      const needsMove =
        i === 0
          ? t.allOffBallMoves.length > 0 && t.mainAction.kind === 'pass'
          : t.requiredPreMoves.length > 0;
      count += (needsMove ? 1 : 0) + 1;
    }
  }
  const curr = compiled.transitions[transitionIdx];
  if (curr && completedPreMoves.length > 0) {
    if (curr.mainAction.kind === 'offball_only') {
      count += Math.min(
        Math.max(1, curr.requiredPreMoves.length),
        completedPreMoves.length
      );
    } else {
      const needsMove =
        transitionIdx === 0
          ? curr.allOffBallMoves.length > 0 && curr.mainAction.kind === 'pass'
          : curr.requiredPreMoves.length > 0;
      if (needsMove) count += 1;
    }
  }
  return count;
}

/**
 * Checks whether two plays share compatible court state up through `transitionIdx`.
 * Used when the player is in multi-variant ("Todas las variantes") mode so compatible
 * branches stay unlocked until a specific variant diverges.
 */
export function areStepsCompatibleAtTransition(
  seqA: CompiledPlaySequence,
  seqB: CompiledPlaySequence,
  transitionIdx: number
): boolean {
  const trA = seqA.transitions[transitionIdx];
  const trB = seqB.transitions[transitionIdx];
  if (!trA || !trB) return false;
  if (trA.holderStart !== trB.holderStart) return false;

  // Check ball and home player positions at the start of this transition are close
  if (pointDist(trA.fromStep.ball, trB.fromStep.ball) > 12) return false;
  for (const pA of trA.fromStep.home) {
    if (seqA.play.courtView === 'goal' && pA.role === 'GK') continue;
    const pB = trB.fromStep.home.find((p) => p.number === pA.number);
    if (!pB || pointDist(pA, pB) > 12) return false;
  }
  return true;
}

export interface VariantCursor {
  playId: TeamPlayId;
  trIdx: number;
  completedPreMoves: number[];
}

export interface ActionEvalResult {
  matched: boolean;
  /** Matched a sibling variant that isn't allowed in strict single-variant mode */
  wrongVariantMatch?: TeamPlayId;
  /** Helpful reason when action failed */
  errorReason?: string;
  /** Updated cursors for all surviving compatible variants */
  nextCursors: VariantCursor[];
  /** Target positions to animate towards */
  animationTarget: {
    /** Full step target when a transition's main action completes; partial player move otherwise */
    fullStep?: PlayStep;
    singlePlayerMove?: {
      playerNumber: number;
      to: { x: number; y: number };
      defenderUpdates?: Array<{ number: number; to: { x: number; y: number } }>;
    };
  } | null;
  /** True if this action completed the entire play */
  playCompleted: boolean;
  /** Primary play cursor after this action */
  primaryPlayId: TeamPlayId;
}

function vectorCosSim(ax: number, ay: number, bx: number, by: number): number {
  const ma = Math.hypot(ax, ay);
  const mb = Math.hypot(bx, by);
  if (ma < 1e-3 || mb < 1e-3) return 0;
  return (ax * bx + ay * by) / (ma * mb);
}

/**
 * Finds the defensive markers (`away`) in `tr` that move in consonance with
 * the off-ball attacker `movedPlayerNumber`, so markers react smoothly when
 * the user moves an attacker instead of staying frozen until the pass.
 */
function getAssociatedDefenderMoves(
  courtView: 'full' | 'half' | 'goal',
  tr: CompiledPlayTransition,
  movedPlayerNumber: number
): Array<{ number: number; to: { x: number; y: number } }> {
  const movingDefs = tr.fromStep.away
    .filter(
      (a) =>
        !(courtView === 'half' && a.role === 'GK') &&
        !(courtView === 'goal' && a.role === 'GK') &&
        !(a.x === 0 && a.y === 0)
    )
    .map((a) => {
      const b = tr.toStep.away.find((x) => x.number === a.number) ?? a;
      return { num: a.number, from: a, to: b, dist: pointDist(a, b) };
    })
    .filter((d) => d.dist >= 2.0);

  if (movingDefs.length === 0) return [];

  const allHomes = tr.fromStep.home
    .filter((h) => !(courtView === 'goal' && h.role === 'GK'))
    .map((h) => {
      const hTo = tr.toStep.home.find((x) => x.number === h.number) ?? h;
      return { num: h.number, from: h, to: hTo, dist: pointDist(h, hTo) };
    });

  const result: Array<{ number: number; to: { x: number; y: number } }> = [];
  for (const d of movingDefs) {
    let bestH: (typeof allHomes)[number] | null = null;
    let bestScore = Infinity;

    for (const h of allHomes) {
      const dFrom = pointDist(h.from, d.from);
      const dTo = pointDist(h.to, d.to);
      const sim = vectorCosSim(
        h.to.x - h.from.x,
        h.to.y - h.from.y,
        d.to.x - d.from.x,
        d.to.y - d.from.y
      );
      const score =
        0.5 * dFrom +
        0.5 * dTo -
        5 * Math.max(0, sim) +
        (h.dist < 2.0 ? 4 : 0);
      if (score < bestScore) {
        bestScore = score;
        bestH = h;
      }
    }

    if (bestH && bestH.num === movedPlayerNumber) {
      const dFrom = pointDist(bestH.from, d.from);
      const dTo = pointDist(bestH.to, d.to);
      if (Math.min(dFrom, dTo) <= 26 || bestScore < 30) {
        result.push({
          number: d.num,
          to: { x: d.to.x, y: d.to.y },
        });
      }
    }
  }
  return result;
}

function advanceCursorOnOptionalOrPreMove(
  seq: CompiledPlaySequence,
  cursor: VariantCursor,
  playerNumber: number,
  dest: { x: number; y: number }
): {
  accepted: boolean;
  nextCursor: VariantCursor;
  completedTransition: boolean;
  moveTo?: { x: number; y: number };
  sourceTr?: CompiledPlayTransition;
} {
  const tr = seq.transitions[cursor.trIdx];
  if (!tr) return { accepted: false, nextCursor: cursor, completedTransition: false };

  // ANY moving off-ball player in this transition that hasn't moved yet can be moved in any order!
  const candidate = tr.allOffBallMoves.find(
    (m) =>
      m.playerNumber === playerNumber &&
      !cursor.completedPreMoves.includes(m.playerNumber)
  );
  if (candidate && isMoveWithinTolerance(candidate.to, dest, candidate.dist)) {
    const nextPre = [...cursor.completedPreMoves, playerNumber];
    if (tr.mainAction.kind === 'offball_only') {
      const allOffDone = tr.allOffBallMoves.every((m) =>
        nextPre.includes(m.playerNumber)
      );
      if (allOffDone) {
        return {
          accepted: true,
          nextCursor: {
            playId: cursor.playId,
            trIdx: cursor.trIdx + 1,
            completedPreMoves: [],
          },
          completedTransition: true,
          moveTo: candidate.to,
          sourceTr: tr,
        };
      }
    }
    return {
      accepted: true,
      nextCursor: {
        playId: cursor.playId,
        trIdx: cursor.trIdx,
        completedPreMoves: nextPre,
      },
      completedTransition: false,
      moveTo: candidate.to,
      sourceTr: tr,
    };
  }

  // Lookahead: if tr is offball_only (with >=1 move done) or dribble (with >=1 offball done),
  // also check if the player moved someone for the very next transition trIdx + 1
  if (
    (tr.mainAction.kind === 'offball_only' || tr.mainAction.kind === 'dribble') &&
    cursor.completedPreMoves.length >= 1
  ) {
    const nextTr = seq.transitions[cursor.trIdx + 1];
    if (nextTr) {
      const nextCand = nextTr.allOffBallMoves.find(
        (m) => m.playerNumber === playerNumber
      );
      if (nextCand && isMoveWithinTolerance(nextCand.to, dest, nextCand.dist)) {
        return {
          accepted: true,
          nextCursor: {
            playId: cursor.playId,
            trIdx: cursor.trIdx + 1,
            completedPreMoves: [playerNumber],
          },
          completedTransition: false,
          moveTo: nextCand.to,
          sourceTr: nextTr,
        };
      }
    }
  }

  return { accepted: false, nextCursor: cursor, completedTransition: false };
}

export function getTargetTransitionCount(
  compiled: CompiledPlaySequence,
  practiceMode: PlayPracticeMode
): number {
  return practiceMode === 'opening'
    ? compiled.openingEndTransitionIdx
    : compiled.transitions.length;
}

export function getTargetInteractiveStepsCount(
  compiled: CompiledPlaySequence,
  practiceMode: PlayPracticeMode
): number {
  return practiceMode === 'opening'
    ? compiled.openingInteractiveSteps
    : compiled.totalInteractiveSteps;
}

/**
 * Evaluates a player tap-to-move action (off-ball move OR dribble) against active variant cursors.
 */
export function evaluatePlayerMoveAction(
  compiledMap: Record<TeamPlayId, CompiledPlaySequence>,
  cursors: VariantCursor[],
  allFamilyPlayIds: TeamPlayId[],
  strictMode: boolean,
  playerNumber: number,
  dest: { x: number; y: number },
  practiceMode: PlayPracticeMode = 'opening'
): ActionEvalResult {
  const nextCursors: VariantCursor[] = [];
  let fullStepTarget: PlayStep | undefined;
  const singleMoveByPlay: Partial<
    Record<
      TeamPlayId,
      {
        playerNumber: number;
        to: { x: number; y: number };
        defenderUpdates?: Array<{ number: number; to: { x: number; y: number } }>;
      }
    >
  > = {};

  for (const cursor of cursors) {
    const seq = compiledMap[cursor.playId];
    if (!seq) continue;
    const tr = seq.transitions[cursor.trIdx];
    if (!tr) continue;

    // 1. Check any valid off-ball move within current transition (in any order)
    const offRes = advanceCursorOnOptionalOrPreMove(seq, cursor, playerNumber, dest);
    if (offRes.accepted) {
      nextCursors.push(offRes.nextCursor);
      if (offRes.completedTransition) {
        fullStepTarget = tr.toStep;
      } else if (offRes.moveTo) {
        const refTr = offRes.sourceTr ?? tr;
        singleMoveByPlay[cursor.playId] = {
          playerNumber,
          to: offRes.moveTo,
          defenderUpdates: getAssociatedDefenderMoves(
            seq.play.courtView,
            refTr,
            playerNumber
          ),
        };
      }
      continue;
    }

    // 2. Check if this transition's main action is a DRIBBLE of `playerNumber`
    if (
      tr.mainAction.kind === 'dribble' &&
      tr.mainAction.playerNumber === playerNumber &&
      isMoveWithinTolerance(tr.mainAction.to, dest, tr.mainAction.dist)
    ) {
      const nextIdx = cursor.trIdx + 1;
      nextCursors.push({
        playId: cursor.playId,
        trIdx: nextIdx,
        completedPreMoves: [],
      });
      fullStepTarget = tr.toStep;
    }
  }

  if (nextCursors.length > 0) {
    const completedCursors = nextCursors.filter((c) => {
      const seq = compiledMap[c.playId];
      return seq ? c.trIdx >= getTargetTransitionCount(seq, practiceMode) : false;
    });
    const chosenList = completedCursors.length > 0 ? completedCursors : nextCursors;
    const chosenPlayId = chosenList[0].playId;
    const chosenSingleMove =
      singleMoveByPlay[chosenPlayId] ?? Object.values(singleMoveByPlay)[0];

    return {
      matched: true,
      nextCursors: chosenList,
      animationTarget: fullStepTarget
        ? { fullStep: fullStepTarget }
        : chosenSingleMove
          ? { singlePlayerMove: chosenSingleMove }
          : null,
      playCompleted: completedCursors.length > 0,
      primaryPlayId: chosenPlayId,
    };
  }

  // If strict single-variant mode failed, check if a sibling variant would have accepted it
  let wrongVariantMatch: TeamPlayId | undefined;
  if (strictMode && cursors.length === 1) {
    const activeCursor = cursors[0];
    for (const sibId of allFamilyPlayIds) {
      if (sibId === activeCursor.playId) continue;
      const sibSeq = compiledMap[sibId];
      if (!sibSeq) continue;
      const sibRes = advanceCursorOnOptionalOrPreMove(
        sibSeq,
        { playId: sibId, trIdx: activeCursor.trIdx, completedPreMoves: activeCursor.completedPreMoves },
        playerNumber,
        dest
      );
      if (sibRes.accepted) {
        wrongVariantMatch = sibId;
        break;
      }
    }
  }

  return {
    matched: false,
    wrongVariantMatch,
    errorReason: wrongVariantMatch
      ? 'Ese movimiento pertenece a otra variante. Sigue la variante seleccionada.'
      : 'Movimiento o zona incorrecta para este paso.',
    nextCursors: cursors,
    animationTarget: null,
    playCompleted: false,
    primaryPlayId: cursors[0]?.playId ?? allFamilyPlayIds[0],
  };
}

/**
 * Evaluates a drag action (PASS, SHOOT, or DRIBBLE drag) against active variant cursors.
 */
export function evaluateBallDragAction(
  compiledMap: Record<TeamPlayId, CompiledPlaySequence>,
  cursors: VariantCursor[],
  allFamilyPlayIds: TeamPlayId[],
  strictMode: boolean,
  drag:
    | { kind: 'pass'; fromPlayer: number; toPlayer: number }
    | { kind: 'shoot'; fromPlayer: number }
    | { kind: 'dribble'; fromPlayer: number; dest: { x: number; y: number } },
  practiceMode: PlayPracticeMode = 'opening'
): ActionEvalResult {
  const nextCursors: VariantCursor[] = [];
  let fullStepTarget: PlayStep | undefined;
  let missingPreMoveHint: string | undefined;

  for (const cursor of cursors) {
    const seq = compiledMap[cursor.playId];
    if (!seq) continue;
    const tr = seq.transitions[cursor.trIdx];
    if (!tr) continue;

    const matchesDragOn = (targetTr: CompiledPlayTransition): boolean => {
      if (
        drag.kind === 'pass' &&
        targetTr.mainAction.kind === 'pass' &&
        targetTr.mainAction.fromPlayer === drag.fromPlayer &&
        targetTr.mainAction.toPlayer === drag.toPlayer
      ) {
        return true;
      }
      if (
        drag.kind === 'shoot' &&
        targetTr.mainAction.kind === 'shoot' &&
        targetTr.mainAction.fromPlayer === drag.fromPlayer
      ) {
        return true;
      }
      if (
        drag.kind === 'dribble' &&
        targetTr.mainAction.kind === 'dribble' &&
        targetTr.mainAction.playerNumber === drag.fromPlayer &&
        isMoveWithinTolerance(targetTr.mainAction.to, drag.dest, targetTr.mainAction.dist)
      ) {
        return true;
      }
      return false;
    };

    const preSatisfied = hasSatisfiedPreMoves(
      seq,
      cursor.trIdx,
      cursor.completedPreMoves
    );

    if (!preSatisfied) {
      if (drag.kind === 'dribble' && matchesDragOn(tr)) {
        nextCursors.push({
          playId: cursor.playId,
          trIdx: cursor.trIdx + 1,
          completedPreMoves: [],
        });
        fullStepTarget = tr.toStep;
        continue;
      }
      if (matchesDragOn(tr)) {
        const choices = tr.allOffBallMoves.map((m) => `J${m.playerNumber}`).join(', ');
        missingPreMoveHint = `Haz primero un movimiento sin balón (${choices}) antes de pasar.`;
      }
      continue;
    }

    if (matchesDragOn(tr)) {
      nextCursors.push({
        playId: cursor.playId,
        trIdx: cursor.trIdx + 1,
        completedPreMoves: [],
      });
      fullStepTarget = tr.toStep;
      continue;
    }

    // Lookahead for multi-step openings where Tr 0 was offball_only (Num Izq) or dribble (Presión 1)
    // and the player already moved at least one teammate in Tr 0 and now makes the opening pass in Tr 1.
    if (
      (tr.mainAction.kind === 'offball_only' || tr.mainAction.kind === 'dribble') &&
      cursor.completedPreMoves.length >= 1
    ) {
      const nextTr = seq.transitions[cursor.trIdx + 1];
      if (nextTr && matchesDragOn(nextTr)) {
        nextCursors.push({
          playId: cursor.playId,
          trIdx: cursor.trIdx + 2,
          completedPreMoves: [],
        });
        fullStepTarget = nextTr.toStep;
      }
    }
  }

  if (nextCursors.length > 0) {
    const finishedCursors = nextCursors.filter((c) => {
      const seq = compiledMap[c.playId];
      return seq ? c.trIdx >= getTargetTransitionCount(seq, practiceMode) : false;
    });
    const chosenList = finishedCursors.length > 0 ? finishedCursors : nextCursors;
    const primaryPlayId = chosenList[0].playId;
    const playCompleted = finishedCursors.length > 0;

    return {
      matched: true,
      nextCursors: chosenList,
      animationTarget: fullStepTarget ? { fullStep: fullStepTarget } : null,
      playCompleted,
      primaryPlayId,
    };
  }

  // Check sibling variants in strict mode for helpful feedback
  let wrongVariantMatch: TeamPlayId | undefined;
  if (strictMode && cursors.length === 1) {
    const activeCursor = cursors[0];
    for (const sibId of allFamilyPlayIds) {
      if (sibId === activeCursor.playId) continue;
      const sibSeq = compiledMap[sibId];
      if (!sibSeq) continue;
      const sibTr = sibSeq.transitions[activeCursor.trIdx];
      if (!sibTr) continue;
      if (
        (drag.kind === 'pass' &&
          sibTr.mainAction.kind === 'pass' &&
          sibTr.mainAction.fromPlayer === drag.fromPlayer &&
          sibTr.mainAction.toPlayer === drag.toPlayer) ||
        (drag.kind === 'shoot' &&
          sibTr.mainAction.kind === 'shoot' &&
          sibTr.mainAction.fromPlayer === drag.fromPlayer)
      ) {
        wrongVariantMatch = sibId;
        break;
      }
    }
  }

  const isOnlyOffBallStep =
    cursors.length > 0 &&
    cursors.every(
      (c) => compiledMap[c.playId]?.transitions[c.trIdx]?.mainAction.kind === 'offball_only'
    );

  return {
    matched: false,
    wrongVariantMatch,
    errorReason:
      missingPreMoveHint ??
      (wrongVariantMatch
        ? 'Esa acción corresponde a otra variante. Sigue la variante seleccionada.'
        : isOnlyOffBallStep
          ? 'En este paso toca mover primero a las jugadoras sin pasar el balón.'
          : drag.kind === 'shoot'
            ? 'Todavía no toca finalizar a portería en este paso.'
            : 'Pase o acción incorrecta para este paso.'),
    nextCursors: cursors,
    animationTarget: null,
    playCompleted: false,
    primaryPlayId: cursors[0]?.playId ?? allFamilyPlayIds[0],
  };
}

