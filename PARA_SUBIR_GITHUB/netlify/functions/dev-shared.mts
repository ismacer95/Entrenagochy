import { createHash, timingSafeEqual } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import {
  computeMvpSummary,
  getCurrentIsoWeekInfo,
  getMvpStore,
  MVP_QUESTIONS,
  MvpQuestionId,
  MvpWeekRecord,
  normalizeVoterKey,
} from './mvp-shared.mts';
import { listAllSubscriptions } from './push-shared.mts';

const TELEMETRY_STORE_NAME = 'entrenagochy-telemetry';
const USER_PREFIX = 'users/';
const LOGS_KEY = 'logs/recent';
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

export interface TelemetryUserRecord {
  userKey: string;
  displayName: string;
  isNamed: boolean;
  firstSeenAt: number;
  firstSeenMadrid: string;
  lastSeenAt: number;
  lastSeenMadrid: string;
  sessionsCount: number;
  deviceIds: string[];
  userAgents: string[];
  lastEventType: TelemetryEventType;
  stats: TelemetryStatsSnapshot | null;
}

export interface TelemetryAccessEvent {
  id: string;
  timestamp: number;
  isoMadrid: string;
  type: TelemetryEventType;
  userKey: string;
  displayName: string;
  deviceId: string;
  userAgent?: string;
  detail?: Record<string, unknown>;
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

export function formatMadridIso(ts: number): string {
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

export function getTelemetryStore() {
  return getStore(TELEMETRY_STORE_NAME);
}

export function verifyDevPassword(candidate: string): boolean {
  const expected = (process.env.DEV_EXPORT_PASSWORD || DEFAULT_DEV_PASSWORD).trim();
  const normalizedCandidate = (candidate || '').trim();
  if (!normalizedCandidate) return false;
  const a = createHash('sha256').update(normalizedCandidate).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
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

export async function recordTelemetryEvent(
  input: IncomingTelemetryPayload
): Promise<void> {
  if (!VALID_EVENT_TYPES.has(input.eventType)) return;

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
  const displayName = isNamed
    ? rawName
    : `Sin identificar (${cleanDeviceId.slice(0, 6) || 'web'})`;

  const store = getTelemetryStore();
  const now = Date.now();
  const nowMadrid = formatMadridIso(now);
  const userBlobKey = `${USER_PREFIX}${userKey}`;
  const ua = (input.userAgent || '').trim().slice(0, 220);

  const existing = (await store.get(userBlobKey, {
    type: 'json',
  })) as TelemetryUserRecord | null;

  const nextDeviceIds = Array.from(
    new Set([...(existing?.deviceIds || []), ...(cleanDeviceId ? [cleanDeviceId] : [])])
  ).slice(-10);

  const nextUas = Array.from(
    new Set([...(existing?.userAgents || []), ...(ua ? [ua] : [])])
  ).slice(-5);

  const cleanStats = sanitizeStats(input.stats) ?? existing?.stats ?? null;

  const updatedUser: TelemetryUserRecord = {
    userKey,
    displayName: isNamed ? rawName : existing?.displayName || displayName,
    isNamed: isNamed || Boolean(existing?.isNamed),
    firstSeenAt: existing?.firstSeenAt ?? now,
    firstSeenMadrid: existing?.firstSeenMadrid ?? nowMadrid,
    lastSeenAt: now,
    lastSeenMadrid: nowMadrid,
    sessionsCount:
      (existing?.sessionsCount ?? (input.eventType === 'enter' ? 0 : 1)) +
      (input.eventType === 'enter' ? 1 : 0),
    deviceIds: nextDeviceIds,
    userAgents: nextUas,
    lastEventType: input.eventType,
    stats: cleanStats,
  };

  await store.setJSON(userBlobKey, updatedUser);

  // Append discrete events (omit pure periodic stats_sync to keep event log clean)
  if (input.eventType !== 'stats_sync') {
    const rawLogs = (await store.get(LOGS_KEY, {
      type: 'json',
    })) as TelemetryAccessEvent[] | null;
    const logs = Array.isArray(rawLogs) ? rawLogs : [];

    const entry: TelemetryAccessEvent = {
      id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: now,
      isoMadrid: nowMadrid,
      type: input.eventType,
      userKey,
      displayName: updatedUser.displayName,
      deviceId: cleanDeviceId,
      userAgent: ua || undefined,
      detail: input.detail,
    };

    const nextLogs = [entry, ...logs].slice(0, MAX_LOGS);
    await store.setJSON(LOGS_KEY, nextLogs);
  }
}

export async function buildDevExportPayload() {
  const now = Date.now();
  const telemetryStore = getTelemetryStore();
  const mvpStore = getMvpStore();

  // 1. Telemetry Users
  const { blobs: userBlobs } = await telemetryStore.list({ prefix: USER_PREFIX });
  const usersRaw = await Promise.all(
    userBlobs.map(
      (b) => telemetryStore.get(b.key, { type: 'json' }) as Promise<TelemetryUserRecord | null>
    )
  );
  const users = usersRaw
    .filter((u): u is TelemetryUserRecord => Boolean(u && u.userKey))
    .sort((a, b) => b.lastSeenAt - a.lastSeenAt);

  // 2. Access & Activity Logs
  const rawLogs = (await telemetryStore.get(LOGS_KEY, {
    type: 'json',
  })) as TelemetryAccessEvent[] | null;
  const accessAndActivityLogs = Array.isArray(rawLogs) ? rawLogs : [];

  // 3. MVP Weekly Records & Ballots
  const { blobs: weekBlobs } = await mvpStore.list({ prefix: 'week/' });
  const weekRecordsRaw = await Promise.all(
    weekBlobs.map(
      (b) => mvpStore.get(b.key, { type: 'json' }) as Promise<MvpWeekRecord | null>
    )
  );
  const questionById = new Map<MvpQuestionId, string>(
    MVP_QUESTIONS.map((q) => [q.id, q.shortLabel])
  );

  const mvpWeeks = weekRecordsRaw
    .filter((r): r is MvpWeekRecord => Boolean(r && r.weekId && r.ballots))
    .sort((a, b) => b.weekId.localeCompare(a.weekId))
    .map((rec) => {
      const summary = computeMvpSummary(rec);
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

  // Enrich user records with MVP vote count if they voted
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

  // 4. Push Subscribers (sanitized: omit secret keys/endpoint paths)
  const pushRecords = await listAllSubscriptions().catch(() => []);
  const pushSubscribers = pushRecords
    .slice()
    .sort((a, b) => (b.lastActiveAt || 0) - (a.lastActiveAt || 0))
    .map((p) => {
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

  // 5. Global Summaries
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
    source: 'netlify-cloud' as const,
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
