import { CHARACTER_CATALOG } from './constants';
import { CharacterDef, CharacterId } from './types';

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
  highlight?: boolean;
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
    highlight: true,
  },
];

export const MVP_CANDIDATES: CharacterDef[] = CHARACTER_CATALOG.filter(
  (c) => !c.isCoach
);

export interface MvpBallot {
  voterKey: string;
  voterName: string;
  submittedAt: number;
  answers: Record<MvpQuestionId, CharacterId>;
}

export interface MvpStandingRow {
  playerId: CharacterId;
  points: number;
  mvpVotes: number;
  mentions: number;
  categoryVotes: Record<MvpQuestionId, number>;
}

export interface MvpCategoryLeader {
  questionId: MvpQuestionId;
  shortLabel: string;
  votes: number;
  playerIds: CharacterId[];
}

export interface MvpWeekSummary {
  weekId: string;
  weekLabel: string;
  totalVoters: number;
  voterNames: string[];
  leaderboard: MvpStandingRow[];
  winnerIds: CharacterId[];
  winnerPoints: number;
  categoryLeaders: MvpCategoryLeader[];
  updatedAt: number;
}

export interface MvpStateResult {
  ok: boolean;
  source: 'netlify' | 'local';
  isMonday: boolean;
  summary: MvpWeekSummary;
  hasVoted: boolean;
  myBallot: MvpBallot | null;
  error?: string;
}

const USERNAME_KEY = 'entrenagochy_username_v1';
const MONDAY_NOTICE_KEY = 'entrenagochy_mvp_monday_seen_v1';
const LOCAL_MVP_KEY = 'entrenagochy_mvp_local_fallback_v1';

export function loadSavedUsername(): string {
  try {
    return (window.localStorage.getItem(USERNAME_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function saveUsername(name: string): string {
  const cleaned = name.trim().slice(0, 28);
  try {
    if (cleaned) {
      window.localStorage.setItem(USERNAME_KEY, cleaned);
    }
  } catch {
    // ignore storage errors
  }
  return cleaned;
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

export function getClientIsoWeekInfo(date = new Date()): {
  weekId: string;
  weekLabel: string;
  isMonday: boolean;
} {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  });
  const parts = formatter.formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const wdMap: Record<string, number> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 7,
  };
  const year = Number(get('year'));
  const month = Number(get('month'));
  const day = Number(get('day'));
  const weekday = wdMap[get('weekday')] ?? 1;

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const monday = new Date(utcDate);
  monday.setUTCDate(utcDate.getUTCDate() - (weekday - 1));
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);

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
  };
}

export function hasSeenMondayMvpNotice(weekId: string): boolean {
  try {
    return window.localStorage.getItem(MONDAY_NOTICE_KEY) === weekId;
  } catch {
    return false;
  }
}

export function markMondayMvpNoticeSeen(weekId: string): void {
  try {
    window.localStorage.setItem(MONDAY_NOTICE_KEY, weekId);
  } catch {
    // ignore
  }
}

// --- Local fallback (only used in `vite dev` without Netlify Functions) ---
interface LocalWeekRecord {
  weekId: string;
  weekLabel: string;
  updatedAt: number;
  ballots: Record<string, MvpBallot>;
}

function loadLocalWeekRecord(): LocalWeekRecord {
  const { weekId, weekLabel } = getClientIsoWeekInfo();
  try {
    const raw = window.localStorage.getItem(LOCAL_MVP_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalWeekRecord;
      if (parsed && parsed.weekId === weekId && parsed.ballots) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return {
    weekId,
    weekLabel,
    updatedAt: Date.now(),
    ballots: {},
  };
}

function saveLocalWeekRecord(rec: LocalWeekRecord): void {
  try {
    window.localStorage.setItem(LOCAL_MVP_KEY, JSON.stringify(rec));
  } catch {
    // ignore
  }
}

function computeLocalSummary(record: LocalWeekRecord): MvpWeekSummary {
  const ballots = Object.values(record.ballots);
  const byPlayer = new Map<CharacterId, MvpStandingRow>();

  const ensure = (pid: CharacterId): MvpStandingRow => {
    let row = byPlayer.get(pid);
    if (!row) {
      row = {
        playerId: pid,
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
      byPlayer.set(pid, row);
    }
    return row;
  };

  for (const b of ballots) {
    for (const q of MVP_QUESTIONS) {
      const pid = b.answers[q.id];
      if (!pid) continue;
      const row = ensure(pid);
      row.points += q.points;
      row.mentions += 1;
      row.categoryVotes[q.id] += 1;
      if (q.id === 'mvp') row.mvpVotes += 1;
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
        .filter((r) => r.points === top.points && r.mvpVotes === top.mvpVotes)
        .map((r) => r.playerId)
    : [];

  const categoryLeaders: MvpCategoryLeader[] = MVP_QUESTIONS.map((q) => {
    let maxVotes = 0;
    let leaders: CharacterId[] = [];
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

  return {
    weekId: record.weekId,
    weekLabel: record.weekLabel,
    totalVoters: ballots.length,
    voterNames: ballots
      .slice()
      .sort((a, b) => b.submittedAt - a.submittedAt)
      .map((b) => b.voterName),
    leaderboard,
    winnerIds,
    winnerPoints: top ? top.points : 0,
    categoryLeaders,
    updatedAt: record.updatedAt,
  };
}

export async function fetchMvpState(voterName: string): Promise<MvpStateResult> {
  const { isMonday } = getClientIsoWeekInfo();
  try {
    const qs = voterName ? `?voter=${encodeURIComponent(voterName)}` : '';
    const res = await fetch(`/.netlify/functions/mvp-state${qs}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = (await res.json()) as {
          ok: boolean;
          isMonday?: boolean;
          summary: MvpWeekSummary;
          hasVoted: boolean;
          myBallot: MvpBallot | null;
        };
        if (data.ok && data.summary) {
          return {
            ok: true,
            source: 'netlify',
            isMonday: Boolean(data.isMonday ?? isMonday),
            summary: data.summary,
            hasVoted: Boolean(data.hasVoted),
            myBallot: data.myBallot ?? null,
          };
        }
      }
    }
  } catch {
    // Fallback to local mode when running outside Netlify
  }

  const localRec = loadLocalWeekRecord();
  const key = normalizeVoterKey(voterName);
  const myBallot = key ? localRec.ballots[key] ?? null : null;
  return {
    ok: true,
    source: 'local',
    isMonday,
    summary: computeLocalSummary(localRec),
    hasVoted: Boolean(myBallot),
    myBallot,
  };
}

export async function submitMvpVote(
  voterName: string,
  answers: Record<MvpQuestionId, CharacterId>,
  deviceId?: string
): Promise<MvpStateResult> {
  const { isMonday } = getClientIsoWeekInfo();
  try {
    const res = await fetch('/.netlify/functions/mvp-vote', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ voterName, answers, deviceId }),
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = (await res.json()) as {
        ok: boolean;
        isMonday?: boolean;
        summary?: MvpWeekSummary;
        hasVoted?: boolean;
        myBallot?: MvpBallot | null;
        error?: string;
      };
      if (res.ok && data.ok && data.summary) {
        return {
          ok: true,
          source: 'netlify',
          isMonday: Boolean(data.isMonday ?? isMonday),
          summary: data.summary,
          hasVoted: true,
          myBallot: data.myBallot ?? null,
        };
      }
      if (!res.ok && data.error) {
        const fallback = await fetchMvpState(voterName);
        return { ...fallback, ok: false, error: data.error };
      }
    }
  } catch {
    // Fallback to local mode when running outside Netlify
  }

  const localRec = loadLocalWeekRecord();
  const key = normalizeVoterKey(voterName);
  const myBallot: MvpBallot = {
    voterKey: key,
    voterName: voterName.trim(),
    submittedAt: Date.now(),
    answers,
  };
  localRec.ballots[key] = myBallot;
  localRec.updatedAt = Date.now();
  saveLocalWeekRecord(localRec);

  return {
    ok: true,
    source: 'local',
    isMonday,
    summary: computeLocalSummary(localRec),
    hasVoted: true,
    myBallot,
  };
}
