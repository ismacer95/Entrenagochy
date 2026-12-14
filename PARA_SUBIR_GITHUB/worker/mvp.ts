import { ensureSchema, jsonResponse } from './env';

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
  { id: 'defense', prompt: '¿Quién defendió mejor?', shortLabel: 'Mejor defensa', points: 1 },
  { id: 'attack', prompt: '¿Quién hizo el ataque más efectivo?', shortLabel: 'Ataque más efectivo', points: 1 },
  { id: 'spirit', prompt: '¿Quién animó más?', shortLabel: 'Más ánimo', points: 1 },
  { id: 'attitude', prompt: '¿Quién tuvo la mejor actitud?', shortLabel: 'Mejor actitud', points: 1 },
  { id: 'teamplay', prompt: '¿Quién hizo jugar mejor al equipo?', shortLabel: 'Mejor juego en equipo', points: 1 },
  { id: 'mvp', prompt: '¿Para ti quién merece ser MVP?', shortLabel: 'MVP del partido', points: 3 },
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
  weekday: number;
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
    'ene', 'feb', 'mar', 'abr', 'may', 'jun',
    'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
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

interface BallotDbRow {
  week_id: string;
  voter_key: string;
  week_label: string;
  voter_name: string;
  submitted_at: number;
  answers_json: string;
}

export async function loadWeekRecord(
  db: D1Database,
  weekId: string,
  weekLabel: string
): Promise<MvpWeekRecord> {
  await ensureSchema(db);
  const { results } = await db
    .prepare(
      `SELECT week_id, voter_key, week_label, voter_name, submitted_at, answers_json
       FROM mvp_ballots WHERE week_id = ?`
    )
    .bind(weekId)
    .all<BallotDbRow>();

  const ballots: Record<string, MvpBallot> = {};
  let updatedAt = 0;

  for (const row of results) {
    try {
      const answers = JSON.parse(row.answers_json) as Record<MvpQuestionId, string>;
      ballots[row.voter_key] = {
        voterKey: row.voter_key,
        voterName: row.voter_name,
        submittedAt: row.submitted_at,
        answers,
      };
      if (row.submitted_at > updatedAt) updatedAt = row.submitted_at;
    } catch {
      // ignore malformed ballot row
    }
  }

  return {
    weekId,
    weekLabel: results[0]?.week_label || weekLabel,
    updatedAt: updatedAt || Date.now(),
    ballots,
  };
}

export async function loadAllMvpWeeks(db: D1Database): Promise<MvpWeekRecord[]> {
  await ensureSchema(db);
  const { results } = await db
    .prepare(
      `SELECT week_id, voter_key, week_label, voter_name, submitted_at, answers_json
       FROM mvp_ballots ORDER BY week_id DESC, submitted_at DESC`
    )
    .all<BallotDbRow>();

  const byWeek = new Map<string, MvpWeekRecord>();
  for (const row of results) {
    let rec = byWeek.get(row.week_id);
    if (!rec) {
      rec = {
        weekId: row.week_id,
        weekLabel: row.week_label,
        updatedAt: row.submitted_at,
        ballots: {},
      };
      byWeek.set(row.week_id, rec);
    }
    try {
      rec.ballots[row.voter_key] = {
        voterKey: row.voter_key,
        voterName: row.voter_name,
        submittedAt: row.submitted_at,
        answers: JSON.parse(row.answers_json) as Record<MvpQuestionId, string>,
      };
      if (row.submitted_at > rec.updatedAt) rec.updatedAt = row.submitted_at;
    } catch {
      // ignore malformed ballot
    }
  }
  return Array.from(byWeek.values()).sort((a, b) =>
    b.weekId.localeCompare(a.weekId)
  );
}

export function computeMvpSummary(
  record: MvpWeekRecord,
  includeVoterNames = false
): MvpWeekSummary {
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

  const voterNames = includeVoterNames
    ? ballots
        .slice()
        .sort((a, b) => b.submittedAt - a.submittedAt)
        .map((b) => b.voterName)
    : [];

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

export async function handleMvpState(
  req: Request,
  db: D1Database
): Promise<Response> {
  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const url = new URL(req.url);
    const voterParam = url.searchParams.get('voter') || '';
    const voterKey = voterParam ? normalizeVoterKey(voterParam) : '';

    const { weekId, weekLabel, isMonday } = getCurrentIsoWeekInfo();
    const record = await loadWeekRecord(db, weekId, weekLabel);
    const summary = computeMvpSummary(record);
    const myBallot = voterKey ? record.ballots[voterKey] ?? null : null;

    return jsonResponse({
      ok: true,
      isMonday,
      summary,
      hasVoted: Boolean(myBallot),
      myBallot,
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: 'No se pudo cargar el estado de la votación MVP.',
        detail: err instanceof Error ? err.message : String(err),
      },
      500
    );
  }
}

export async function handleMvpVote(
  req: Request,
  db: D1Database
): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let body: {
    voterName?: string;
    answers?: Partial<Record<MvpQuestionId, string>>;
  };
  try {
    body = (await req.json()) as {
      voterName?: string;
      answers?: Partial<Record<MvpQuestionId, string>>;
    };
  } catch {
    return jsonResponse({ ok: false, error: 'JSON inválido.' }, 400);
  }

  const rawName = (body.voterName || '').trim().slice(0, 28);
  const voterKey = normalizeVoterKey(rawName);
  if (rawName.length < 2 || !voterKey) {
    return jsonResponse(
      { ok: false, error: 'Introduce un nombre de usuario válido (mínimo 2 letras).' },
      400
    );
  }

  const rawAnswers = body.answers || {};
  const cleanAnswers = {} as Record<MvpQuestionId, string>;
  for (const q of MVP_QUESTIONS) {
    const val = rawAnswers[q.id];
    if (!val || !VALID_PLAYER_IDS.has(val)) {
      return jsonResponse(
        { ok: false, error: `Falta elegir una jugadora válida en "${q.prompt}".` },
        400
      );
    }
    cleanAnswers[q.id] = val;
  }

  try {
    await ensureSchema(db);
    const { weekId, weekLabel, isMonday } = getCurrentIsoWeekInfo();
    const now = Date.now();

    await db
      .prepare(
        `INSERT INTO mvp_ballots (week_id, voter_key, week_label, voter_name, submitted_at, answers_json)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(week_id, voter_key) DO UPDATE SET
           week_label = excluded.week_label,
           voter_name = excluded.voter_name,
           submitted_at = excluded.submitted_at,
           answers_json = excluded.answers_json`
      )
      .bind(weekId, voterKey, weekLabel, rawName, now, JSON.stringify(cleanAnswers))
      .run();

    const record = await loadWeekRecord(db, weekId, weekLabel);
    const summary = computeMvpSummary(record);
    const myBallot = record.ballots[voterKey] ?? null;

    return jsonResponse({
      ok: true,
      isMonday,
      summary,
      hasVoted: true,
      myBallot,
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: 'No se pudo guardar tu votación en Cloudflare D1.',
        detail: err instanceof Error ? err.message : String(err),
      },
      500
    );
  }
}
