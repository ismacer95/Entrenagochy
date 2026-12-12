import { CHARACTER_CATALOG } from './constants';
import { getClientIsoWeekInfo, MVP_QUESTIONS, normalizeVoterKey } from './mvp';
import { MoodState, PetState, SimSpeed } from './types';

const DEVICE_ID_KEY = 'entrenagochy_device_id_v1';
const LOCAL_TELEMETRY_KEY = 'entrenagochy_dev_telemetry_local_v1';
const LOCAL_MVP_KEY = 'entrenagochy_mvp_local_fallback_v1';
const SESSION_ENTERED_KEY = 'entrenagochy_session_entered_v1';
const MAX_LOCAL_LOGS = 400;

// SHA-256 digest of the developer password (never store plaintext in client bundle)
const DEV_PASSWORD_SHA256 =
  'beb41fb64eadb6160e7bf5ec46417eb4cff2fe7efc6d43423ad25a9131761bff';

const PLAYER_NAMES: Record<string, string> = Object.fromEntries(
  CHARACTER_CATALOG.map((c) => [c.id, c.name])
);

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

export interface DevExportUser {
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
  mvpVotesCount: number;
  mvpVotedWeeks: string[];
  lastMvpVotedMadrid: string | null;
}

export interface DevExportAccessEvent {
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

export interface DevExportMvpWeek {
  weekId: string;
  weekLabel: string;
  updatedAt: number;
  updatedAtMadrid: string;
  totalVoters: number;
  voterNames: string[];
  winnerPoints: number;
  winnerNames: string[];
  leaderboard: Array<{
    playerId: string;
    playerName: string;
    points: number;
    mvpVotes: number;
    mentions: number;
    categoryVotes: Record<string, number>;
  }>;
  categoryLeaders: Array<{
    questionId: string;
    shortLabel: string;
    votes: number;
    playerIds: string[];
    playerNames: string[];
  }>;
  ballots: Array<{
    voterKey: string;
    voterName: string;
    submittedAt: number;
    submittedAtMadrid: string;
    answers: Record<string, string>;
    answersNamed: Record<string, string>;
  }>;
}

export interface DevExportPushSubscriber {
  id: string;
  endpointHost: string;
  createdAt: number;
  createdAtMadrid: string;
  lastActiveAt: number;
  lastActiveMadrid: string;
  lastNotifiedAt: number | null;
  lastNotifiedMadrid: string | null;
  lastMvpNotifiedWeek: string | null;
  userAgent: string | null;
}

export interface DevExportPayload {
  schemaVersion: string;
  source: 'cloudflare-d1' | 'netlify-cloud' | 'local-offline';
  generatedAt: number;
  generatedAtMadrid: string;
  offlineFallbackNote?: string;
  summary: {
    access: {
      totalUsers: number;
      namedUsers: number;
      anonymousDevices: number;
      activeLast24h: number;
      activeLast7d: number;
      totalSessions: number;
      recentEntrants: Array<{
        displayName: string;
        userKey: string;
        sessionsCount: number;
        lastSeenMadrid: string;
        firstSeenMadrid: string;
        mvpVotesCount: number;
      }>;
    };
    voting: {
      currentWeekId: string;
      currentWeekLabel: string;
      currentWeekTotalVoters: number;
      currentWeekVoters: string[];
      totalWeeksWithVotes: number;
      totalBallotsAllWeeks: number;
    };
    gameplay: {
      usersWithStats: number;
      totalQuestionsRight: number;
      totalQuestionsWrong: number;
      globalQuizAccuracyPct: number;
      totalPlaysCompleted: number;
      totalPranksPulled: number;
      totalMealsFed: number;
      totalPetsGiven: number;
      totalAliveSec: number;
      maxLevel: number;
      maxHeadersRecord: number;
      maxQuizStreak: number;
      avgLevel: number;
      avgEnergy: number;
      avgFun: number;
    };
    push: {
      totalSubscribedDevices: number;
      activeLast24h: number;
      activeLast7d: number;
    };
  };
  users: DevExportUser[];
  mvpWeeks: DevExportMvpWeek[];
  accessAndActivityLogs: DevExportAccessEvent[];
  pushSubscribers: DevExportPushSubscriber[];
}

export interface DevExportResult {
  ok: boolean;
  data?: DevExportPayload;
  error?: string;
}

interface LocalTelemetryStore {
  users: Record<string, DevExportUser>;
  logs: DevExportAccessEvent[];
}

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

export function getOrCreateDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing && existing.length >= 6) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return `mem_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function buildStatsSnapshot(
  pet: PetState,
  mood: MoodState,
  simSpeed: SimSpeed
): TelemetryStatsSnapshot {
  const totalQ = pet.questionsRight + pet.questionsWrong;
  return {
    level: pet.level,
    xp: Math.round(pet.xp),
    totalXp: Math.round(pet.totalXp),
    money: Math.round(pet.money),
    hunger: Math.round(pet.hunger * 10) / 10,
    fun: Math.round(pet.fun * 10) / 10,
    anger: Math.round(pet.anger * 10) / 10,
    mood,
    mealsFed: pet.mealsFed,
    petsGiven: pet.petsGiven,
    questionsRight: pet.questionsRight,
    questionsWrong: pet.questionsWrong,
    quizAccuracyPct:
      totalQ > 0 ? Math.round((pet.questionsRight / totalQ) * 1000) / 10 : 0,
    quizStreak: pet.quizStreak,
    bestHeaders: pet.bestHeaders,
    playsCompleted: pet.playsCompleted,
    pranksPulled: pet.pranksPulled,
    evolutionCount: pet.evolutionCount,
    aliveSec: Math.round(pet.aliveSec),
    careStreakSec: Math.round(pet.careStreakSec),
    bestStreakSec: Math.round(pet.bestStreakSec),
    equippedCharacter: pet.equippedCharacter,
    equippedCharacterName:
      PLAYER_NAMES[pet.equippedCharacter] || pet.equippedCharacter,
    equippedHead: pet.equippedHead,
    equippedFace: pet.equippedFace,
    equippedBall: pet.equippedBall,
    ownedItemsCount: pet.ownedItems.length,
    simSpeed,
  };
}

function loadLocalTelemetryStore(): LocalTelemetryStore {
  try {
    const raw = window.localStorage.getItem(LOCAL_TELEMETRY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalTelemetryStore>;
      if (parsed && typeof parsed.users === 'object' && Array.isArray(parsed.logs)) {
        return {
          users: parsed.users as Record<string, DevExportUser>,
          logs: parsed.logs as DevExportAccessEvent[],
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { users: {}, logs: [] };
}

function saveLocalTelemetryStore(store: LocalTelemetryStore): void {
  try {
    window.localStorage.setItem(LOCAL_TELEMETRY_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

function recordLocally(
  eventType: TelemetryEventType,
  username: string,
  deviceId: string,
  stats?: TelemetryStatsSnapshot | null,
  detail?: Record<string, unknown>
): void {
  const store = loadLocalTelemetryStore();
  const now = Date.now();
  const nowMadrid = formatMadridIso(now);
  const rawName = username.trim().slice(0, 28);
  const norm = rawName ? normalizeVoterKey(rawName) : '';
  const isNamed = Boolean(norm);
  const userKey = isNamed ? norm : `anon_${deviceId.slice(0, 24)}`;
  const displayName = isNamed
    ? rawName
    : `Sin identificar (${deviceId.slice(0, 6)})`;
  const ua =
    typeof navigator !== 'undefined'
      ? (navigator.userAgent || '').slice(0, 220)
      : '';

  const prev = store.users[userKey];
  store.users[userKey] = {
    userKey,
    displayName: isNamed ? rawName : prev?.displayName || displayName,
    isNamed: isNamed || Boolean(prev?.isNamed),
    firstSeenAt: prev?.firstSeenAt ?? now,
    firstSeenMadrid: prev?.firstSeenMadrid ?? nowMadrid,
    lastSeenAt: now,
    lastSeenMadrid: nowMadrid,
    sessionsCount:
      (prev?.sessionsCount ?? (eventType === 'enter' ? 0 : 1)) +
      (eventType === 'enter' ? 1 : 0),
    deviceIds: Array.from(new Set([...(prev?.deviceIds || []), deviceId])).slice(-10),
    userAgents: Array.from(
      new Set([...(prev?.userAgents || []), ...(ua ? [ua] : [])])
    ).slice(-5),
    lastEventType: eventType,
    stats: stats ?? prev?.stats ?? null,
    mvpVotesCount: prev?.mvpVotesCount ?? 0,
    mvpVotedWeeks: prev?.mvpVotedWeeks ?? [],
    lastMvpVotedMadrid: prev?.lastMvpVotedMadrid ?? null,
  };

  if (eventType !== 'stats_sync') {
    const entry: DevExportAccessEvent = {
      id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: now,
      isoMadrid: nowMadrid,
      type: eventType,
      userKey,
      displayName: store.users[userKey].displayName,
      deviceId,
      userAgent: ua || undefined,
      detail,
    };
    store.logs = [entry, ...store.logs].slice(0, MAX_LOCAL_LOGS);
  }

  saveLocalTelemetryStore(store);
}

export function trackTelemetryEvent(
  eventType: TelemetryEventType,
  opts: {
    username: string;
    stats?: TelemetryStatsSnapshot | null;
    detail?: Record<string, unknown>;
  }
): void {
  if (typeof window === 'undefined') return;
  const deviceId = getOrCreateDeviceId();
  recordLocally(
    eventType,
    opts.username,
    deviceId,
    opts.stats ?? null,
    opts.detail
  );

  try {
    void fetch('/.netlify/functions/dev-telemetry', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        deviceId,
        username: opts.username,
        eventType,
        stats: opts.stats ?? null,
        detail: opts.detail,
      }),
    }).catch(() => {});
  } catch {
    // Offline fallback already saved locally
  }
}

export function trackSessionEntryOnce(
  username: string,
  stats?: TelemetryStatsSnapshot | null
): void {
  if (typeof window === 'undefined') return;
  try {
    const marker = window.sessionStorage.getItem(SESSION_ENTERED_KEY);
    const currentKey = username.trim() ? normalizeVoterKey(username) : 'anon';
    if (marker === currentKey) return;
    if (marker && currentKey !== 'anon') {
      // Already entered anon this session; let identify handle naming without inflating sessions
      return;
    }
    window.sessionStorage.setItem(SESSION_ENTERED_KEY, currentKey);
  } catch {
    // ignore sessionStorage failure
  }
  trackTelemetryEvent('enter', { username, stats });
}

// Pure-JS SHA-256 fallback so local password verification works even on plain HTTP LAN
function sha256HexFallback(ascii: string): string {
  const bytes = new TextEncoder().encode(ascii);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
    0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
    0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
    0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
    0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
    0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ]);
  const l = bytes.length;
  const totalLen = Math.ceil((l + 9) / 64) * 64;
  const padded = new Uint8Array(totalLen);
  padded.set(bytes);
  padded[l] = 0x80;
  const bitLen = l * 8;
  const dv = new DataView(padded.buffer);
  dv.setUint32(totalLen - 4, bitLen >>> 0, false);
  dv.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);

  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));
  const w = new Uint32Array(64);
  for (let i = 0; i < totalLen; i += 64) {
    for (let j = 0; j < 16; j++) w[j] = dv.getUint32(i + j * 4, false);
    for (let j = 16; j < 64; j++) {
      const s0 = rotr(7, w[j - 15]) ^ rotr(18, w[j - 15]) ^ (w[j - 15] >>> 3);
      const s1 = rotr(17, w[j - 2]) ^ rotr(19, w[j - 2]) ^ (w[j - 2] >>> 10);
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let j = 0; j < 64; j++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[j] + w[j]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }
  return Array.from(H)
    .map((x) => x.toString(16).padStart(8, '0'))
    .join('');
}

async function verifyPasswordLocally(candidate: string): Promise<boolean> {
  const clean = candidate.trim();
  if (!clean) return false;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const buf = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(clean)
      );
      const hex = Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return hex === DEV_PASSWORD_SHA256;
    } catch {
      // fall through
    }
  }
  return sha256HexFallback(clean) === DEV_PASSWORD_SHA256;
}

function buildLocalOfflineExport(
  currentUsername: string,
  currentStats: TelemetryStatsSnapshot | null
): DevExportPayload {
  const now = Date.now();
  const deviceId = getOrCreateDeviceId();
  if (currentStats) {
    recordLocally('stats_sync', currentUsername, deviceId, currentStats);
  }
  const localStore = loadLocalTelemetryStore();
  const { weekId, weekLabel } = getClientIsoWeekInfo(new Date(now));

  // Read local MVP fallback ballots if any
  const mvpWeeks: DevExportMvpWeek[] = [];
  try {
    const rawMvp = window.localStorage.getItem(LOCAL_MVP_KEY);
    if (rawMvp) {
      const parsed = JSON.parse(rawMvp) as {
        weekId: string;
        weekLabel: string;
        updatedAt: number;
        ballots: Record<
          string,
          {
            voterKey: string;
            voterName: string;
            submittedAt: number;
            answers: Record<string, string>;
          }
        >;
      };
      if (parsed?.ballots) {
        const ballotsArr = Object.values(parsed.ballots);
        const byPlayer = new Map<
          string,
          {
            playerId: string;
            playerName: string;
            points: number;
            mvpVotes: number;
            mentions: number;
            categoryVotes: Record<string, number>;
          }
        >();
        for (const b of ballotsArr) {
          for (const q of MVP_QUESTIONS) {
            const pid = b.answers?.[q.id];
            if (!pid) continue;
            let row = byPlayer.get(pid);
            if (!row) {
              row = {
                playerId: pid,
                playerName: PLAYER_NAMES[pid] || pid,
                points: 0,
                mvpVotes: 0,
                mentions: 0,
                categoryVotes: {},
              };
              byPlayer.set(pid, row);
            }
            row.points += q.points;
            row.mentions += 1;
            row.categoryVotes[q.id] = (row.categoryVotes[q.id] || 0) + 1;
            if (q.id === 'mvp') row.mvpVotes += 1;
          }
        }
        const leaderboard = Array.from(byPlayer.values()).sort(
          (a, b) => b.points - a.points || b.mvpVotes - a.mvpVotes
        );
        const topPts = leaderboard[0]?.points ?? 0;

        mvpWeeks.push({
          weekId: parsed.weekId || weekId,
          weekLabel: parsed.weekLabel || weekLabel,
          updatedAt: parsed.updatedAt || now,
          updatedAtMadrid: formatMadridIso(parsed.updatedAt || now),
          totalVoters: ballotsArr.length,
          voterNames: ballotsArr.map((b) => b.voterName),
          winnerPoints: topPts,
          winnerNames: leaderboard
            .filter((r) => r.points === topPts)
            .map((r) => r.playerName),
          leaderboard,
          categoryLeaders: MVP_QUESTIONS.map((q) => {
            const max = Math.max(
              0,
              ...leaderboard.map((r) => r.categoryVotes[q.id] || 0)
            );
            const leaders = leaderboard.filter(
              (r) => max > 0 && (r.categoryVotes[q.id] || 0) === max
            );
            return {
              questionId: q.id,
              shortLabel: q.shortLabel,
              votes: max,
              playerIds: leaders.map((l) => l.playerId),
              playerNames: leaders.map((l) => l.playerName),
            };
          }),
          ballots: ballotsArr.map((b) => ({
            voterKey: b.voterKey,
            voterName: b.voterName,
            submittedAt: b.submittedAt,
            submittedAtMadrid: formatMadridIso(b.submittedAt),
            answers: b.answers,
            answersNamed: Object.fromEntries(
              MVP_QUESTIONS.map((q) => [
                q.shortLabel,
                PLAYER_NAMES[b.answers?.[q.id] || ''] || b.answers?.[q.id] || '',
              ])
            ),
          })),
        });
      }
    }
  } catch {
    // ignore local MVP read errors
  }

  const users = Object.values(localStore.users)
    .map((u) => {
      const mvpBallots = mvpWeeks.flatMap((w) =>
        w.ballots
          .filter((b) => b.voterKey === u.userKey)
          .map((b) => ({ weekId: w.weekId, submittedAt: b.submittedAt }))
      );
      return {
        ...u,
        mvpVotesCount: mvpBallots.length,
        mvpVotedWeeks: mvpBallots.map((m) => m.weekId),
        lastMvpVotedMadrid:
          mvpBallots.length > 0
            ? formatMadridIso(Math.max(...mvpBallots.map((m) => m.submittedAt)))
            : null,
      };
    })
    .sort((a, b) => b.lastSeenAt - a.lastSeenAt);

  const ms24h = 24 * 60 * 60 * 1000;
  const ms7d = 7 * ms24h;
  const usersWithStats = users.filter((u) => Boolean(u.stats));
  const totalRight = usersWithStats.reduce(
    (s, u) => s + (u.stats?.questionsRight || 0),
    0
  );
  const totalWrong = usersWithStats.reduce(
    (s, u) => s + (u.stats?.questionsWrong || 0),
    0
  );
  const totalAns = totalRight + totalWrong;
  const currentWeekData = mvpWeeks.find((w) => w.weekId === weekId);

  return {
    schemaVersion: '1.0',
    source: 'local-offline',
    generatedAt: now,
    generatedAtMadrid: formatMadridIso(now),
    offlineFallbackNote:
      'Modo local offline (sin Netlify Functions). Contiene los datos registrados en este dispositivo.',
    summary: {
      access: {
        totalUsers: users.length,
        namedUsers: users.filter((u) => u.isNamed).length,
        anonymousDevices: users.filter((u) => !u.isNamed).length,
        activeLast24h: users.filter((u) => now - u.lastSeenAt <= ms24h).length,
        activeLast7d: users.filter((u) => now - u.lastSeenAt <= ms7d).length,
        totalSessions: users.reduce((s, u) => s + (u.sessionsCount || 0), 0),
        recentEntrants: users.slice(0, 20).map((u) => ({
          displayName: u.displayName,
          userKey: u.userKey,
          sessionsCount: u.sessionsCount,
          lastSeenMadrid: u.lastSeenMadrid,
          firstSeenMadrid: u.firstSeenMadrid,
          mvpVotesCount: u.mvpVotesCount,
        })),
      },
      voting: {
        currentWeekId: weekId,
        currentWeekLabel: weekLabel,
        currentWeekTotalVoters: currentWeekData?.totalVoters ?? 0,
        currentWeekVoters: currentWeekData?.voterNames ?? [],
        totalWeeksWithVotes: mvpWeeks.length,
        totalBallotsAllWeeks: mvpWeeks.reduce((s, w) => s + w.totalVoters, 0),
      },
      gameplay: {
        usersWithStats: usersWithStats.length,
        totalQuestionsRight: totalRight,
        totalQuestionsWrong: totalWrong,
        globalQuizAccuracyPct:
          totalAns > 0 ? Math.round((totalRight / totalAns) * 1000) / 10 : 0,
        totalPlaysCompleted: usersWithStats.reduce(
          (s, u) => s + (u.stats?.playsCompleted || 0),
          0
        ),
        totalPranksPulled: usersWithStats.reduce(
          (s, u) => s + (u.stats?.pranksPulled || 0),
          0
        ),
        totalMealsFed: usersWithStats.reduce(
          (s, u) => s + (u.stats?.mealsFed || 0),
          0
        ),
        totalPetsGiven: usersWithStats.reduce(
          (s, u) => s + (u.stats?.petsGiven || 0),
          0
        ),
        totalAliveSec: usersWithStats.reduce(
          (s, u) => s + (u.stats?.aliveSec || 0),
          0
        ),
        maxLevel: Math.max(
          0,
          ...usersWithStats.map((u) => u.stats?.level || 0)
        ),
        maxHeadersRecord: Math.max(
          0,
          ...usersWithStats.map((u) => u.stats?.bestHeaders || 0)
        ),
        maxQuizStreak: Math.max(
          0,
          ...usersWithStats.map((u) => u.stats?.quizStreak || 0)
        ),
        avgLevel:
          usersWithStats.length > 0
            ? Math.round(
                (usersWithStats.reduce((s, u) => s + (u.stats?.level || 0), 0) /
                  usersWithStats.length) *
                  10
              ) / 10
            : 0,
        avgEnergy:
          usersWithStats.length > 0
            ? Math.round(
                (usersWithStats.reduce(
                  (s, u) => s + (u.stats?.hunger || 0),
                  0
                ) /
                  usersWithStats.length) *
                  10
              ) / 10
            : 0,
        avgFun:
          usersWithStats.length > 0
            ? Math.round(
                (usersWithStats.reduce((s, u) => s + (u.stats?.fun || 0), 0) /
                  usersWithStats.length) *
                  10
              ) / 10
            : 0,
      },
      push: {
        totalSubscribedDevices: 0,
        activeLast24h: 0,
        activeLast7d: 0,
      },
    },
    users,
    mvpWeeks,
    accessAndActivityLogs: localStore.logs,
    pushSubscribers: [],
  };
}

export async function requestDevExport(
  password: string,
  currentUsername: string,
  currentStats: TelemetryStatsSnapshot | null
): Promise<DevExportResult> {
  const cleanPassword = password.trim();
  if (!cleanPassword) {
    return { ok: false, error: 'Introduce tu contraseña.' };
  }

  try {
    const res = await fetch('/.netlify/functions/dev-export', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ password: cleanPassword }),
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        exportData?: DevExportPayload;
      };
      if (res.status === 401) {
        return {
          ok: false,
          error: payload.error || 'Contraseña de desarrollador incorrecta.',
        };
      }
      if (res.ok && payload.ok && payload.exportData) {
        return { ok: true, data: payload.exportData };
      }
      if (!res.ok && payload.error) {
        return { ok: false, error: payload.error };
      }
    }
  } catch {
    // Offline or running under local vite dev/preview without Netlify Functions
  }

  const validLocal = await verifyPasswordLocally(cleanPassword);
  if (!validLocal) {
    return { ok: false, error: 'Contraseña de desarrollador incorrecta.' };
  }

  return {
    ok: true,
    data: buildLocalOfflineExport(currentUsername, currentStats),
  };
}

function mergePlayerIdLists(...lists: Array<string[] | undefined>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const list of lists) {
    if (!list) continue;
    for (const raw of list) {
      const clean = (raw || '').trim().slice(0, 28);
      if (clean.length < 2) continue;
      const norm = clean.toLowerCase();
      if (seen.has(norm)) continue;
      seen.add(norm);
      out.push(clean);
    }
  }
  return out;
}

export function getKnownLocalPlayerNames(
  currentUsername: string,
  extraNames: string[] = []
): string[] {
  const store = loadLocalTelemetryStore();
  const localNamed = Object.values(store.users)
    .filter((u) => u.isNamed && u.displayName)
    .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
    .map((u) => u.displayName);
  const roster = CHARACTER_CATALOG.map((c) => c.name);
  return mergePlayerIdLists(localNamed, extraNames, [currentUsername], roster);
}

export async function fetchKnownPlayerNames(
  currentUsername: string,
  extraNames: string[] = []
): Promise<string[]> {
  let cloudPlayers: string[] = [];
  try {
    const res = await fetch('/.netlify/functions/players-list', {
      cache: 'no-store',
    });
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const data = (await res.json()) as { ok?: boolean; players?: string[] };
      if (data.ok && Array.isArray(data.players)) {
        cloudPlayers = data.players;
      }
    }
  } catch {
    // Offline fallback uses local + roster names
  }
  return mergePlayerIdLists(
    cloudPlayers,
    getKnownLocalPlayerNames(currentUsername, extraNames)
  );
}
