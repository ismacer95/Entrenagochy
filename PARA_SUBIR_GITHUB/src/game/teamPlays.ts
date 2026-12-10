import { TeamPlayId } from './types';

export interface PlayPlayerPos {
  number: number;
  role: 'GK' | 'FP';
  x: number;
  y: number;
}

export interface PlayStep {
  stepNumber: number;
  note: string;
  home: PlayPlayerPos[];
  away: PlayPlayerPos[];
  ball: { x: number; y: number };
}

export interface TeamPlayData {
  id: TeamPlayId;
  version: string;
  app: string;
  metadata: {
    name: string;
    category: string;
    description: string;
    aiQuestionPrompt: string;
  };
  courtView: 'full' | 'half' | 'goal';
  teamColors: {
    home: string;
    away: string;
  };
  steps: PlayStep[];
}

export const TEAM_PLAY_FILES: Record<TeamPlayId, string> = {
  play_pos1: '/assets/aistudio/ataque-posicional_1_f180b0ec.json',
  play_pos2: '/assets/aistudio/ataque-posicional-2_a4447d9c.json',
  play_pos3: '/assets/aistudio/ataque-posicional-3.json',
  play_kiwi: '/assets/aistudio/kiwi_ac48c9cf.json',
  play_0: '/assets/aistudio/0.json',
  play_pepsi: '/assets/aistudio/pepsi_acf4c311.json',
  play_pepsi_v2: '/assets/aistudio/pepsi-v2.json',
  play_pepsi_v3: '/assets/aistudio/pepsi-v3.json',
  play_limpia: '/assets/aistudio/limpia_f3f2d59f.json',
  play_limpia_v2: '/assets/aistudio/limpia-v2.json',
  play_limpia_v3: '/assets/aistudio/limpia-v3.json',
  play_num_izq: '/assets/aistudio/numero-izquierda_1f4ddaa7.json',
  play_num_izq_v2: '/assets/aistudio/numero-izquierda-v2.json',
  play_num_der: '/assets/aistudio/numero-derecha_771340d8.json',
  play_num_der_v2: '/assets/aistudio/numero-derecha-v2.json',
  play_1v1: '/assets/aistudio/1-v1.json',
  play_1v2: '/assets/aistudio/1-v2.json',
  play_2: '/assets/aistudio/2.json',
};

let cachedPlaysPromise: Promise<Record<TeamPlayId, TeamPlayData>> | null = null;
let cachedPlaysSync: Record<TeamPlayId, TeamPlayData> | null = null;

function normalizePlay(id: TeamPlayId, raw: Omit<TeamPlayData, 'id'>): TeamPlayData {
  let steps = Array.isArray(raw.steps) ? raw.steps : [];

  // In "Ataque posicional" (play_pos1), step 13 resets back to step 5 after the goal in steps 11-12.
  if (id === 'play_pos1' && steps.length === 13) {
    const last = steps[steps.length - 1];
    const prev = steps[steps.length - 2];
    if (prev && last && prev.ball.x > 94 && last.ball.x < 45) {
      steps = steps.slice(0, 12);
    }
  }

  // Unify display names for variants saved with numbered filenames
  let normalizedName = raw.metadata.name;
  if (id === 'play_0') {
    normalizedName = '0';
  } else if (id === 'play_pos1' || id === 'play_pos2' || id === 'play_pos3') {
    normalizedName = 'Ataque posicional';
  } else if (id === 'play_1v1' || id === 'play_1v2') {
    normalizedName = '1';
  } else if (id === 'play_pepsi' || id === 'play_pepsi_v2' || id === 'play_pepsi_v3') {
    normalizedName = 'Pepsi';
  } else if (id === 'play_limpia' || id === 'play_limpia_v2' || id === 'play_limpia_v3') {
    normalizedName = 'Limpia';
  } else if (id === 'play_num_izq' || id === 'play_num_izq_v2') {
    normalizedName = 'Número izquierda';
  } else if (id === 'play_num_der' || id === 'play_num_der_v2') {
    normalizedName = 'Número derecha';
  }

  return {
    ...raw,
    id,
    metadata: {
      ...raw.metadata,
      name: normalizedName,
    },
    steps,
  };
}

export function getCachedTeamPlays(): Record<TeamPlayId, TeamPlayData> | null {
  return cachedPlaysSync;
}

export interface PlayVariantOption {
  id: TeamPlayId;
  label: string;
}

const PLAY_VARIANT_GROUPS: PlayVariantOption[][] = [
  [
    { id: 'play_pos1', label: 'Var. 1 · 2º palo J3' },
    { id: 'play_pos2', label: 'Var. 2 · 2º palo J2' },
    { id: 'play_pos3', label: 'Var. 3 · Cambio banda' },
  ],
  [
    { id: 'play_pepsi', label: 'Var. 1 · Tiro J3' },
    { id: 'play_pepsi_v2', label: 'Var. 2 · Tiro J4' },
    { id: 'play_pepsi_v3', label: 'Var. 3 · Pase a J5' },
  ],
  [
    { id: 'play_limpia', label: 'Var. 1 · Ruptura J3' },
    { id: 'play_limpia_v2', label: 'Var. 2 · Pared J4' },
    { id: 'play_limpia_v3', label: 'Var. 3 · Descarga J5' },
  ],
  [
    { id: 'play_num_izq', label: 'Var. 1 · Paralela J4' },
    { id: 'play_num_izq_v2', label: 'Var. 2 · Cambio a J2' },
  ],
  [
    { id: 'play_num_der', label: 'Var. 1 · Pared J5' },
    { id: 'play_num_der_v2', label: 'Var. 2 · Diagonal J4' },
  ],
  [
    { id: 'play_1v1', label: 'Var. 1 · Largo a J5' },
    { id: 'play_1v2', label: 'Var. 2 · Corto a J3' },
  ],
];

export function getPlayVariantFamily(id: TeamPlayId): PlayVariantOption[] {
  return PLAY_VARIANT_GROUPS.find((group) => group.some((v) => v.id === id)) ?? [];
}

/**
 * Mirrors a play horizontally across the vertical court axis (y -> 100 - y)
 * so corner and sideline plays (Limpia, Pepsi, KIWI) can be practiced symmetrically
 * from both left and right flanks using the exact same play definition.
 */
export function mirrorPlayHorizontally(play: TeamPlayData): TeamPlayData {
  const mirrorY = (y: number) =>
    Number(Math.max(0, Math.min(100, 100 - y)).toFixed(2));
  const mirrorPos = (p: PlayPlayerPos): PlayPlayerPos => {
    if (p.x === 0 && p.y === 0) return { ...p };
    return {
      ...p,
      y: mirrorY(p.y),
    };
  };

  return {
    ...play,
    steps: play.steps.map((s) => ({
      ...s,
      home: s.home.map(mirrorPos),
      away: s.away.map(mirrorPos),
      ball: {
        x: s.ball.x,
        y: mirrorY(s.ball.y),
      },
    })),
  };
}

export function loadAllTeamPlays(): Promise<Record<TeamPlayId, TeamPlayData>> {
  if (cachedPlaysSync) {
    return Promise.resolve(cachedPlaysSync);
  }
  if (!cachedPlaysPromise) {
    const ids = Object.keys(TEAM_PLAY_FILES) as TeamPlayId[];
    cachedPlaysPromise = Promise.all(
      ids.map(async (id) => {
        const res = await fetch(TEAM_PLAY_FILES[id]);
        if (!res.ok) {
          throw new Error(`No se pudo cargar la jugada ${id}`);
        }
        const json = (await res.json()) as Omit<TeamPlayData, 'id'>;
        return [id, normalizePlay(id, json)] as const;
      })
    )
      .then((entries) => {
        const map = Object.fromEntries(entries) as Record<TeamPlayId, TeamPlayData>;
        cachedPlaysSync = map;
        return map;
      })
      .catch((err) => {
        cachedPlaysPromise = null;
        throw err;
      });
  }
  return cachedPlaysPromise;
}
