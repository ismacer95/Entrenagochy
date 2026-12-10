import { getStore } from '@netlify/blobs';

export type MvpQuestionId =
  | 'defense'
  | 'attack'
  | 'spirit'
  | 'attitude'
  | 'teamplay'
  | 'mvp';

export interface MvpQuestionDef {
  id: MvpQuestionId;
  prompt: string;
  shortLabel: string;
  points: number;
}

export const MVP_QUESTIONS: MvpQuestionDef[] = [
  {
    id: 'defense',
    prompt: '¿Quién defendió mejor?',
    shortLabel: 'Mejor defensa',
    points: 1,
  },
  {
    id: 'attack',
    prompt: '¿Quién hizo el ataque más efectivo?',
    shortLabel: 'Ataque más efectivo',
    points: 1,
  },
  {
    id: 'spirit',
    prompt: '¿Quién animó más?',
    shortLabel: 'Más ánimo',
    points: 1,
  },
  {
    id: 'attitude',
    prompt: '¿Quién tuvo la mejor actitud?',
    shortLabel: 'Mejor actitud',
    points: 1,
  },
  {
    id: 'teamplay',
    prompt: '¿Quién hizo jugar mejor al equipo?',
    shortLabel: 'Mejor juego en equipo',
    points: 1,
  },
  {
    id: 'mvp',
    prompt: '¿Para ti quién merece ser MVP?',
    shortLabel: 'MVP del partido',
    points: 3,
  },
];

export const VALID_PLAYER_IDS = new Set<string>([
  'char_nuria',
  'char_valentina',
  'char_alexandra',
  'char_senent',
  'char_vivo',
  'char_nerea',
  'char_andrea',
  'char_aroa',
  'char_sara_l',
  'char_liliam',
  'char_anai',
  'char_fora',
  'char_sara_c',
  'char_albiuss',
  'char_asensi',
]);

export interface MvpBallot {
  voterKey: string;
  voterName: string;
  submittedAt: number;
  answers: Record<MvpQuestionId, string>;
}

export interface MvpWeekRecord {
  weekId: string;
  weekLabel: string;
  updatedAt: number;
  ballots: Record<string, MvpBallot>;
}

export interface MvpStandingRow {
  playerId: string;
  points: number;
  mvpVotes: number;
  mentions: number;
  categoryVotes: Record<MvpQuestionId, number>;
}

export interface MvpCategoryLeader {
  questionId: MvpQuestionId;
  shortLabel: string;
  votes: number;
  playerIds: string[];
}

export interface MvpWeekSummary {
  weekId: string;
  weekLabel: string;
  totalVoters: number;
  voterNames: string[];
  leaderboard: MvpStandingRow[];
  winnerIds: string[];
  winnerPoints: number;
  categoryLeaders: MvpCategoryLeader[];
  updatedAt: number;
}

const STORE_NAME = 'entrenagochy-mvp';
const WEEK_PREFIX = 'week/';

export function getMvpStore() {
  return getStore(STORE_NAME);
}

export function normalizeVoterKey(rawName: string): string {
  return rawName
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
}

function getMadridDateParts(date = new Date()): {
  year: number;
  month: number;
  day: number;
  weekday: number; // 1 = Monday ... 7 = Sunday
  hour: number;
} {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const wdMap: Record<string, number> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 7,
  };
  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    weekday: wdMap[get('weekday')] ?? 1,
    hour: Number(get('hour')),
  };
}

export function getCurrentIsoWeekInfo(date = new Date()): {
  weekId: string;
  weekLabel: string;
  isMonday: boolean;
  madridHour: number;
} {
  const { year, month, day, weekday, hour } = getMadridDateParts(date);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  // Monday of this week
  const monday = new Date(utcDate);
  monday.setUTCDate(utcDate.getUTCDate() - (weekday - 1));
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);

  // ISO week calculation
  const thursday = new Date(monday);
  thursday.setUTCDate(monday.getUTCDate() + 3);
  const isoYear = thursday.getUTCFullYear();
  const jan1 = new Date(Date.UTC(isoYear, 0, 1));
  const weekNum = Math.ceil(
    ((thursday.getTime() - jan1.getTime()) / 86400000 + 1) / 7
  );

  const weekId = `${isoYear}-W${String(weekNum).padStart(2, '0')}`;
  const monthsEs = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
  ];
  const mDay = monday.getUTCDate();
  const sDay = sunday.getUTCDate();
  const mMon = monthsEs[monday.getUTCMonth()];
  const sMon = monthsEs[sunday.getUTCMonth()];
  const weekLabel =
    mMon === sMon
      ? `Semana del ${mDay} al ${sDay} ${sMon}`
      : `Semana del ${mDay} ${mMon} al ${sDay} ${sMon}`;

  return {
    weekId,
    weekLabel,
    isMonday: weekday === 1,
    madridHour: hour,
  };
}

export async function loadWeekRecord(
  weekId: string,
  weekLabel: string
): Promise<MvpWeekRecord> {
  const store = getMvpStore();
  const existing = (await store.get(`${WEEK_PREFIX}${weekId}`, {
    type: 'json',
  })) as MvpWeekRecord | null;
  if (existing && existing.ballots && typeof existing.ballots === 'object') {
    return existing;
  }
  return {
    weekId,
    weekLabel,
    updatedAt: Date.now(),
    ballots: {},
  };
}

export async function saveWeekRecord(record: MvpWeekRecord): Promise<void> {
  const store = getMvpStore();
  await store.setJSON(`${WEEK_PREFIX}${record.weekId}`, record);
}

export function computeMvpSummary(record: MvpWeekRecord): MvpWeekSummary {
  const ballots = Object.values(record.ballots || {});
  const byPlayer = new Map<string, MvpStandingRow>();

  const ensureRow = (playerId: string): MvpStandingRow => {
    let row = byPlayer.get(playerId);
    if (!row) {
      row = {
        playerId,
        points: 0,
        mvpVotes: 0,
        mentions: 0,
        categoryVotes: {
          defense: 0,
          attack: 0,
          spirit: 0,
          attitude: 0,
          teamplay: 0,
          mvp: 0,
        },
      };
      byPlayer.set(playerId, row);
    }
    return row;
  };

  for (const ballot of ballots) {
    for (const q of MVP_QUESTIONS) {
      const pid = ballot.answers?.[q.id];
      if (!pid || !VALID_PLAYER_IDS.has(pid)) continue;
      const row = ensureRow(pid);
      row.points += q.points;
      row.mentions += 1;
      row.categoryVotes[q.id] += 1;
      if (q.id === 'mvp') {
        row.mvpVotes += 1;
      }
    }
  }

  const leaderboard = Array.from(byPlayer.values()).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.mvpVotes !== a.mvpVotes) return b.mvpVotes - a.mvpVotes;
    if (b.mentions !== a.mentions) return b.mentions - a.mentions;
    return a.playerId.localeCompare(b.playerId);
  });

  const top = leaderboard[0];
  const winnerIds = top
    ? leaderboard
        .filter(
          (r) => r.points === top.points && r.mvpVotes === top.mvpVotes
        )
        .map((r) => r.playerId)
    : [];

  const categoryLeaders: MvpCategoryLeader[] = MVP_QUESTIONS.map((q) => {
    let maxVotes = 0;
    let leaders: string[] = [];
    for (const row of leaderboard) {
      const v = row.categoryVotes[q.id];
      if (v > maxVotes) {
        maxVotes = v;
        leaders = [row.playerId];
      } else if (v > 0 && v === maxVotes) {
        leaders.push(row.playerId);
      }
    }
    return {
      questionId: q.id,
      shortLabel: q.shortLabel,
      votes: maxVotes,
      playerIds: leaders,
    };
  });

  const voterNames = ballots
    .slice()
    .sort((a, b) => b.submittedAt - a.submittedAt)
    .map((b) => b.voterName);

  return {
    weekId: record.weekId,
    weekLabel: record.weekLabel,
    totalVoters: ballots.length,
    voterNames,
    leaderboard,
    winnerIds,
    winnerPoints: top ? top.points : 0,
    categoryLeaders,
    updatedAt: record.updatedAt,
  };
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}
