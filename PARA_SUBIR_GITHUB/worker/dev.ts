import {
  ensureSchema,
  Env,
  jsonResponse,
  sha256Hex,
  timingSafeEqualAscii,
} from './env';
import {
  computeMvpSummary,
  getCurrentIsoWeekInfo,
  loadAllMvpWeeks,
  MVP_QUESTIONS,
  MvpQuestionId,
  normalizeVoterKey,
} from './mvp';
import { listAllSubscriptions } from './push';

const MAX_LOGS = 1500;
const DEFAULT_DEV_PASSWORD = 'ismaelcj';

export const PLAYER_NAMES: Record<string, string> = {
  char_mister: 'Isma',
  char_miguel: 'Miguel',
  char_nuria: 'Nuria',
  char_valentina: 'Valentina',
  char_alexandra: 'Alexandra',
  char_senent: 'Senent',
  char_vivo: 'Vivó',
  char_nerea: 'Nerea',
  char_andrea: 'Andrea',
  char_aroa: 'Aroa',
  char_sara_l: 'Sara L',
  char_liliam: 'Liliam',
  char_anai: 'Anai',
  char_fora: 'Fora',
  char_sara_c: 'Sara C',
  char_albiuss: 'Albiuss',
  char_asensi: 'Asensi',
};

export type TelemetryEventType =
  | 'enter'
  | 'identify'
  | 'stats_sync'
  | 'mvp_vote'
  | 'quiz_correct'
  | 'quiz_wrong'
  | 'play_completed'
  | 'prank'
  | 'header_record'
  | 'level_up'
  | 'evolution'
  | 'feed'
  | 'reset'
  | 'game_over';

export interface TelemetryStatsSnapshot {
  level: number;
  xp: number;
  totalXp: number;
  money: number;
  hunger: number;
  fun: number;
  anger: number;
  mood: string;
  mealsFed: number;
  petsGiven: number;
  questionsRight: number;
  questionsWrong: number;
  quizAccuracyPct: number;
  quizStreak: number;
  bestHeaders: number;
  playsCompleted: number;
  pranksPulled: number;
  evolutionCount: number;
  aliveSec: number;
  careStreakSec: number;
  bestStreakSec: number;
  equippedCharacter: string;
  equippedCharacterName?: string;
  equippedHead: string;
  equippedFace: string;
  equippedBall: string;
  ownedItemsCount: number;
  simSpeed: number;
}

export interface IncomingTelemetryPayload {
  deviceId: string;
  username?: string;
  eventType: TelemetryEventType;
  stats?: TelemetryStatsSnapshot | null;
  detail?: Record<string, unknown>;
  userAgent?: string;
}

const VALID_EVENT_TYPES = new Set<TelemetryEventType>([
  'enter',
  'identify',
  'stats_sync',
  'mvp_vote',
  'quiz_correct',
  'quiz_wrong',
  'play_completed',
  'prank',
  'header_record',
  'level_up',
  'evolution',
  'feed',
  'reset',
  'game_over',
]);

function formatMadridIso(ts: number): string {
  try {
    return new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Europe/Madrid',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .format(new Date(ts))
      .replace(' ', 'T');
  } catch {
    return new Date(ts).toISOString();
  }
}

async function verifyDevPassword(candidate: string, env: Env): Promise<boolean> {
  const expected = (env.DEV_EXPORT_PASSWORD || DEFAULT_DEV_PASSWORD).trim();
  const normalizedCandidate = (candidate || '').trim();
  if (!normalizedCandidate) return false;
  const a = await sha256Hex(normalizedCandidate);
  const b = await sha256Hex(expected);
  return timingSafeEqualAscii(a, b);
}

function sanitizeStats(raw: unknown): TelemetryStatsSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const num = (k: string, fallback = 0) => {
    const v = Number(r[k]);
    return Number.isFinite(v) ? v : fallback;
  };
  const str = (k: string, fallback = '') =>
    typeof r[k] === 'string' ? r[k].slice(0, 64) : fallback;

  const questionsRight = Math.max(0, Math.round(num('questionsRight')));
  const questionsWrong = Math.max(0, Math.round(num('questionsWrong')));
  const totalQ = questionsRight + questionsWrong;
  const equippedCharacter = str('equippedCharacter', 'char_mister');

  return {
    level: Math.max(1, Math.round(num('level', 1))),
    xp: Math.max(0, Math.round(num('xp'))),
    totalXp: Math.max(0, Math.round(num('totalXp'))),
    money: Math.max(0, Math.round(num('money'))),
    hunger: Math.max(0, Math.min(100, Math.round(num('hunger') * 10) / 10)),
    fun: Math.max(0, Math.min(100, Math.round(num('fun') * 10) / 10)),
    anger: Math.max(0, Math.min(100, Math.round(num('anger') * 10) / 10)),
    mood: str('mood', 'contento'),
    mealsFed: Math.max(0, Math.round(num('mealsFed'))),
    petsGiven: Math.max(0, Math.round(num('petsGiven'))),
    questionsRight,
    questionsWrong,
    quizAccuracyPct:
      totalQ > 0 ? Math.round((questionsRight / totalQ) * 1000) / 10 : 0,
    quizStreak: Math.max(0, Math.round(num('quizStreak'))),
    bestHeaders: Math.max(0, Math.round(num('bestHeaders'))),
    playsCompleted: Math.max(0, Math.round(num('playsCompleted'))),
    pranksPulled: Math.max(0, Math.round(num('pranksPulled'))),
    evolutionCount: Math.max(0, Math.round(num('evolutionCount'))),
    aliveSec: Math.max(0, Math.round(num('aliveSec'))),
    careStreakSec: Math.max(0, Math.round(num('careStreakSec'))),
    bestStreakSec: Math.max(0, Math.round(num('bestStreakSec'))),
    equippedCharacter,
    equippedCharacterName: PLAYER_NAMES[equippedCharacter] || equippedCharacter,
    equippedHead: str('equippedHead', 'head_none'),
    equippedFace: str('equippedFace', 'face_none'),
    equippedBall: str('equippedBall', 'ball_classic'),
    ownedItemsCount: Math.max(0, Math.round(num('ownedItemsCount'))),
    simSpeed: num('simSpeed', 1) === 3 ? 3 : 1,
  };
}

interface TelemetryUserDbRow {
  user_key: string;
  display_name: string;
  is_named: number;
  first_seen_at: number;
  first_seen_madrid: string;
  last_seen_at: number;
  last_seen_madrid: string;
  sessions_count: number;
  device_ids_json: string;
  user_agents_json: string;
  last_event_type: string;
  stats_json: string | null;
}

interface TelemetryLogDbRow {
  id: string;
  timestamp: number;
  iso_madrid: string;
  type: string;
  user_key: string;
  display_name: string;
  device_id: string;
  user_agent: string | null;
  detail_json: string | null;
}

export async function recordTelemetryEvent(
  db: D1Database,
  input: IncomingTelemetryPayload
): Promise<void> {
  if (!VALID_EVENT_TYPES.has(input.eventType)) return;
  await ensureSchema(db);

  const cleanDeviceId = (input.deviceId || 'unknown')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 48);
  const rawName = (input.username || '').trim().slice(0, 28);
  const normalizedName = rawName ? normalizeVoterKey(rawName) : '';
  const isNamed = Boolean(normalizedName);
  const userKey = isNamed
    ? normalizedName
    : `anon_${cleanDeviceId || 'unknown'}`;
  const fallbackDisplayName = isNamed
    ? rawName
    : `Sin identificar (${cleanDeviceId.slice(0, 6) || 'web'})`;

  const now = Date.now();
  const nowMadrid = formatMadridIso(now);
  const ua = (input.userAgent || '').trim().slice(0, 220);

  const existing = await db
    .prepare(
      `SELECT user_key, display_name, is_named, first_seen_at, first_seen_madrid,
              last_seen_at, last_seen_madrid, sessions_count, device_ids_json,
              user_agents_json, last_event_type, stats_json
       FROM telemetry_users WHERE user_key = ?`
    )
    .bind(userKey)
    .first<TelemetryUserDbRow>();

  const existingDeviceIds = existing
    ? (JSON.parse(existing.device_ids_json) as string[])
    : [];
  const existingUas = existing
    ? (JSON.parse(existing.user_agents_json) as string[])
    : [];
  const existingStats = existing?.stats_json
    ? (JSON.parse(existing.stats_json) as TelemetryStatsSnapshot)
    : null;

  const nextDeviceIds = Array.from(
    new Set([...existingDeviceIds, ...(cleanDeviceId ? [cleanDeviceId] : [])])
  ).slice(-10);
  const nextUas = Array.from(
    new Set([...existingUas, ...(ua ? [ua] : [])])
  ).slice(-5);
  const cleanStats = sanitizeStats(input.stats) ?? existingStats;

  const displayName = isNamed
    ? rawName
    : existing?.display_name || fallbackDisplayName;
  const finalIsNamed = isNamed || Boolean(existing?.is_named) ? 1 : 0;
  const firstSeenAt = existing?.first_seen_at ?? now;
  const firstSeenMadrid = existing?.first_seen_madrid ?? nowMadrid;
  const sessionsCount =
    (existing?.sessions_count ?? (input.eventType === 'enter' ? 0 : 1)) +
    (input.eventType === 'enter' ? 1 : 0);

  await db
    .prepare(
      `INSERT INTO telemetry_users (
        user_key, display_name, is_named, first_seen_at, first_seen_madrid,
        last_seen_at, last_seen_madrid, sessions_count, device_ids_json,
        user_agents_json, last_event_type, stats_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_key) DO UPDATE SET
        display_name = excluded.display_name,
        is_named = excluded.is_named,
        last_seen_at = excluded.last_seen_at,
        last_seen_madrid = excluded.last_seen_madrid,
        sessions_count = excluded.sessions_count,
        device_ids_json = excluded.device_ids_json,
        user_agents_json = excluded.user_agents_json,
        last_event_type = excluded.last_event_type,
        stats_json = excluded.stats_json`
    )
    .bind(
      userKey,
      displayName,
      finalIsNamed,
      firstSeenAt,
      firstSeenMadrid,
      now,
      nowMadrid,
      sessionsCount,
      JSON.stringify(nextDeviceIds),
      JSON.stringify(nextUas),
      input.eventType,
      cleanStats ? JSON.stringify(cleanStats) : null
    )
    .run();

  if (input.eventType !== 'stats_sync') {
    const entryId = `${now}-${Math.random().toString(36).slice(2, 8)}`;
    await db
      .prepare(
        `INSERT INTO telemetry_logs (
          id, timestamp, iso_madrid, type, user_key, display_name, device_id, user_agent, detail_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        entryId,
        now,
        nowMadrid,
        input.eventType,
        userKey,
        displayName,
        cleanDeviceId,
        ua || null,
        input.detail ? JSON.stringify(input.detail) : null
      )
      .run();

    // Trim oldest logs beyond MAX_LOGS
    await db
      .prepare(
        `DELETE FROM telemetry_logs
         WHERE id NOT IN (SELECT id FROM telemetry_logs ORDER BY timestamp DESC LIMIT ?)`
      )
      .bind(MAX_LOGS)
      .run()
      .catch(() => {});
  }
}

export async function handleDevTelemetry(
  req: Request,
  db: D1Database
): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let body: Partial<IncomingTelemetryPayload>;
  try {
    body = (await req.json()) as Partial<IncomingTelemetryPayload>;
  } catch {
    return jsonResponse({ ok: false, error: 'JSON inválido' }, 400);
  }

  if (!body?.eventType) {
    return jsonResponse({ ok: false, error: 'Falta eventType' }, 400);
  }

  try {
    await recordTelemetryEvent(db, {
      deviceId: body.deviceId || 'unknown',
      username: body.username || '',
      eventType: body.eventType as TelemetryEventType,
      stats: body.stats ?? null,
      detail:
        body.detail && typeof body.detail === 'object' ? body.detail : undefined,
      userAgent: req.headers.get('user-agent') || body.userAgent || '',
    });
    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: 'No se pudo registrar la telemetría.',
        detail: err instanceof Error ? err.message : String(err),
      },
      500
    );
  }
}

export async function buildDevExportPayload(db: D1Database) {
  await ensureSchema(db);
  const now = Date.now();

  const { results: userRows } = await db
    .prepare(
      `SELECT user_key, display_name, is_named, first_seen_at, first_seen_madrid,
              last_seen_at, last_seen_madrid, sessions_count, device_ids_json,
              user_agents_json, last_event_type, stats_json
       FROM telemetry_users ORDER BY last_seen_at DESC`
    )
    .all<TelemetryUserDbRow>();

  const users = userRows.map((u) => ({
    userKey: u.user_key,
    displayName: u.display_name,
    isNamed: Boolean(u.is_named),
    firstSeenAt: u.first_seen_at,
    firstSeenMadrid: u.first_seen_madrid,
    lastSeenAt: u.last_seen_at,
    lastSeenMadrid: u.last_seen_madrid,
    sessionsCount: u.sessions_count,
    deviceIds: JSON.parse(u.device_ids_json) as string[],
    userAgents: JSON.parse(u.user_agents_json) as string[],
    lastEventType: u.last_event_type as TelemetryEventType,
    stats: u.stats_json
      ? (JSON.parse(u.stats_json) as TelemetryStatsSnapshot)
      : null,
  }));

  const { results: logRows } = await db
    .prepare(
      `SELECT id, timestamp, iso_madrid, type, user_key, display_name, device_id, user_agent, detail_json
       FROM telemetry_logs ORDER BY timestamp DESC LIMIT ?`
    )
    .bind(MAX_LOGS)
    .all<TelemetryLogDbRow>();

  const accessAndActivityLogs = logRows.map((l) => ({
    id: l.id,
    timestamp: l.timestamp,
    isoMadrid: l.iso_madrid,
    type: l.type as TelemetryEventType,
    userKey: l.user_key,
    displayName: l.display_name,
    deviceId: l.device_id,
    userAgent: l.user_agent || undefined,
    detail: l.detail_json
      ? (JSON.parse(l.detail_json) as Record<string, unknown>)
      : undefined,
  }));

  const weekRecords = await loadAllMvpWeeks(db);
  const questionById = new Map<MvpQuestionId, string>(
    MVP_QUESTIONS.map((q) => [q.id, q.shortLabel])
  );

  const mvpWeeks = weekRecords.map((rec) => {
    const summary = computeMvpSummary(rec, true);
    const ballots = Object.values(rec.ballots)
      .slice()
      .sort((a, b) => b.submittedAt - a.submittedAt)
      .map((ballot) => {
        const answersNamed: Record<string, string> = {};
        for (const q of MVP_QUESTIONS) {
          const pid = ballot.answers?.[q.id];
          answersNamed[questionById.get(q.id) || q.id] = pid
            ? PLAYER_NAMES[pid] || pid
            : '';
        }
        return {
          voterKey: ballot.voterKey,
          voterName: ballot.voterName,
          submittedAt: ballot.submittedAt,
          submittedAtMadrid: formatMadridIso(ballot.submittedAt),
          answers: ballot.answers,
          answersNamed,
        };
      });

    return {
      weekId: rec.weekId,
      weekLabel: rec.weekLabel,
      updatedAt: rec.updatedAt,
      updatedAtMadrid: formatMadridIso(rec.updatedAt),
      totalVoters: summary.totalVoters,
      voterNames: summary.voterNames,
      winnerPoints: summary.winnerPoints,
      winnerNames: summary.winnerIds.map((id) => PLAYER_NAMES[id] || id),
      leaderboard: summary.leaderboard.map((row) => ({
        ...row,
        playerName: PLAYER_NAMES[row.playerId] || row.playerId,
      })),
      categoryLeaders: summary.categoryLeaders.map((cat) => ({
        ...cat,
        playerNames: cat.playerIds.map((id) => PLAYER_NAMES[id] || id),
      })),
      ballots,
    };
  });

  const votesByVoterKey = new Map<
    string,
    { count: number; weeks: string[]; lastVotedAt: number }
  >();
  for (const wk of mvpWeeks) {
    for (const b of wk.ballots) {
      const cur = votesByVoterKey.get(b.voterKey) || {
        count: 0,
        weeks: [],
        lastVotedAt: 0,
      };
      cur.count += 1;
      cur.weeks.push(wk.weekId);
      cur.lastVotedAt = Math.max(cur.lastVotedAt, b.submittedAt);
      votesByVoterKey.set(b.voterKey, cur);
    }
  }

  const enrichedUsers = users.map((u) => {
    const v = votesByVoterKey.get(u.userKey);
    return {
      ...u,
      mvpVotesCount: v?.count ?? 0,
      mvpVotedWeeks: v?.weeks ?? [],
      lastMvpVotedMadrid: v?.lastVotedAt ? formatMadridIso(v.lastVotedAt) : null,
    };
  });

  const pushRecords = await listAllSubscriptions(db).catch(() => []);
  const pushSubscribers = pushRecords.map((p) => {
    let endpointHost = 'unknown';
    try {
      endpointHost = new URL(p.subscription.endpoint).host;
    } catch {
      // ignore invalid URL
    }
    return {
      id: p.id,
      endpointHost,
      createdAt: p.createdAt,
      createdAtMadrid: formatMadridIso(p.createdAt),
      lastActiveAt: p.lastActiveAt,
      lastActiveMadrid: formatMadridIso(p.lastActiveAt),
      lastNotifiedAt: p.lastNotifiedAt ?? null,
      lastNotifiedMadrid: p.lastNotifiedAt
        ? formatMadridIso(p.lastNotifiedAt)
        : null,
      lastMvpNotifiedWeek: p.lastMvpNotifiedWeek ?? null,
      userAgent: p.userAgent ?? null,
    };
  });

  const ms24h = 24 * 60 * 60 * 1000;
  const ms7d = 7 * ms24h;
  const { weekId: currentWeekId, weekLabel: currentWeekLabel } =
    getCurrentIsoWeekInfo(new Date(now));
  const currentWeekData = mvpWeeks.find((w) => w.weekId === currentWeekId);

  let totalQuestionsRight = 0;
  let totalQuestionsWrong = 0;
  let totalPlaysCompleted = 0;
  let totalPranksPulled = 0;
  let totalMealsFed = 0;
  let totalPetsGiven = 0;
  let totalAliveSec = 0;
  let maxLevel = 0;
  let maxHeadersRecord = 0;
  let maxQuizStreak = 0;
  let sumLevel = 0;
  let sumEnergy = 0;
  let sumFun = 0;
  let usersWithStats = 0;

  for (const u of enrichedUsers) {
    if (!u.stats) continue;
    usersWithStats += 1;
    totalQuestionsRight += u.stats.questionsRight;
    totalQuestionsWrong += u.stats.questionsWrong;
    totalPlaysCompleted += u.stats.playsCompleted;
    totalPranksPulled += u.stats.pranksPulled;
    totalMealsFed += u.stats.mealsFed;
    totalPetsGiven += u.stats.petsGiven;
    totalAliveSec += u.stats.aliveSec;
    maxLevel = Math.max(maxLevel, u.stats.level);
    maxHeadersRecord = Math.max(maxHeadersRecord, u.stats.bestHeaders);
    maxQuizStreak = Math.max(maxQuizStreak, u.stats.quizStreak);
    sumLevel += u.stats.level;
    sumEnergy += u.stats.hunger;
    sumFun += u.stats.fun;
  }

  const totalAnswers = totalQuestionsRight + totalQuestionsWrong;

  return {
    schemaVersion: '1.0',
    source: 'cloudflare-d1' as const,
    generatedAt: now,
    generatedAtMadrid: formatMadridIso(now),
    summary: {
      access: {
        totalUsers: enrichedUsers.length,
        namedUsers: enrichedUsers.filter((u) => u.isNamed).length,
        anonymousDevices: enrichedUsers.filter((u) => !u.isNamed).length,
        activeLast24h: enrichedUsers.filter((u) => now - u.lastSeenAt <= ms24h)
          .length,
        activeLast7d: enrichedUsers.filter((u) => now - u.lastSeenAt <= ms7d)
          .length,
        totalSessions: enrichedUsers.reduce(
          (acc, u) => acc + (u.sessionsCount || 0),
          0
        ),
        recentEntrants: enrichedUsers.slice(0, 20).map((u) => ({
          displayName: u.displayName,
          userKey: u.userKey,
          sessionsCount: u.sessionsCount,
          lastSeenMadrid: u.lastSeenMadrid,
          firstSeenMadrid: u.firstSeenMadrid,
          mvpVotesCount: u.mvpVotesCount,
        })),
      },
      voting: {
        currentWeekId,
        currentWeekLabel,
        currentWeekTotalVoters: currentWeekData?.totalVoters ?? 0,
        currentWeekVoters: currentWeekData?.voterNames ?? [],
        totalWeeksWithVotes: mvpWeeks.length,
        totalBallotsAllWeeks: mvpWeeks.reduce(
          (acc, w) => acc + w.totalVoters,
          0
        ),
      },
      gameplay: {
        usersWithStats,
        totalQuestionsRight,
        totalQuestionsWrong,
        globalQuizAccuracyPct:
          totalAnswers > 0
            ? Math.round((totalQuestionsRight / totalAnswers) * 1000) / 10
            : 0,
        totalPlaysCompleted,
        totalPranksPulled,
        totalMealsFed,
        totalPetsGiven,
        totalAliveSec,
        maxLevel,
        maxHeadersRecord,
        maxQuizStreak,
        avgLevel:
          usersWithStats > 0
            ? Math.round((sumLevel / usersWithStats) * 10) / 10
            : 0,
        avgEnergy:
          usersWithStats > 0
            ? Math.round((sumEnergy / usersWithStats) * 10) / 10
            : 0,
        avgFun:
          usersWithStats > 0
            ? Math.round((sumFun / usersWithStats) * 10) / 10
            : 0,
      },
      push: {
        totalSubscribedDevices: pushSubscribers.length,
        activeLast24h: pushSubscribers.filter(
          (p) => now - (p.lastActiveAt || 0) <= ms24h
        ).length,
        activeLast7d: pushSubscribers.filter(
          (p) => now - (p.lastActiveAt || 0) <= ms7d
        ).length,
      },
    },
    users: enrichedUsers,
    mvpWeeks,
    accessAndActivityLogs,
    pushSubscribers,
  };
}

export async function handleDevExport(req: Request, env: Env): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let body: { password?: string };
  try {
    body = (await req.json()) as { password?: string };
  } catch {
    return jsonResponse({ ok: false, error: 'JSON inválido.' }, 400);
  }

  if (!(await verifyDevPassword(body?.password || '', env))) {
    return jsonResponse(
      { ok: false, error: 'Contraseña de desarrollador incorrecta.' },
      401
    );
  }

  try {
    const exportData = await buildDevExportPayload(env.DB);
    return jsonResponse({ ok: true, exportData });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: 'No se pudieron recopilar los logs en Cloudflare D1.',
        detail: err instanceof Error ? err.message : String(err),
      },
      500
    );
  }
}
