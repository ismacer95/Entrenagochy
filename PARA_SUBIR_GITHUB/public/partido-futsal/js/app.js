import { soundEngine } from './audio.js';
import {
  BALL_SKINS,
  BALL_RAD,
  drawArrowLine,
  drawCourt,
  drawPlayerToken,
  drawStyledFutsalBall,
  WORLD_H,
  WORLD_W
} from './renderer.js';
import { LocalMatchEngine } from './localMatch.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const courtFrame = document.getElementById('court-frame');

const PROFILE_KEY = 'entrenagochy_futsal_profile_v2';
const HISTORY_KEY = 'entrenagochy_futsal_history_v2';
const LOCAL_COLOR = '#573E8C'; // Morado fijo para el equipo local
const RIVAL_COLOR = '#DC2626'; // Rojo por defecto para el rival
const FIXED_DURATION_SEC = 120;
const FIXED_GOAL_LIMIT = 3;
const ONLINE_WAGER_EUR = 20;
const DEFAULT_ROSTER_IDS = [
  'Nuria',
  'Valentina',
  'Alexandra',
  'Senent',
  'Vivó',
  'Nerea',
  'Andrea',
  'Aroa',
  'Sara L',
  'Liliam',
  'Anai',
  'Fora',
  'Sara C',
  'Albiuss',
  'Asensi',
  'Miguel',
  'Isma',
];

function parsePlayersParam(raw) {
  if (!raw) return [];
  return String(raw)
    .split(',')
    .map((s) => s.trim().slice(0, 14))
    .filter((s) => s.length >= 2);
}

// Optional query params from parent Entrenagochy app
const params = new URLSearchParams(window.location.search);
const savedProfile = loadJson(PROFILE_KEY, {});
const matchHistory = loadJson(HISTORY_KEY, []);

let knownPlayers = mergeUniquePlayers(
  parsePlayersParam(params.get('players')),
  DEFAULT_ROSTER_IDS
);

const initialRival = savedProfile.rivalName || '';
const profile = {
  name: (params.get('name') || savedProfile.name || 'Isma').slice(0, 14),
  color: LOCAL_COLOR,
  formation: savedProfile.formation || '1-2-1',
  ballSkin: BALL_SKINS[params.get('ball')] ? params.get('ball') : (BALL_SKINS[savedProfile.ballSkin] ? savedProfile.ballSkin : 'ball_classic'),
  rivalName: initialRival
};

function mergeUniquePlayers(...lists) {
  const seen = new Set();
  const res = [];
  for (const l of lists) {
    if (!Array.isArray(l)) continue;
    for (const item of l) {
      const clean = String(item || '').trim().slice(0, 14);
      if (clean.length < 2) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      res.push(clean);
    }
  }
  return res;
}

let activeTab = 'ai';
let aiDifficulty = 'normal';
let mode = null; // 'ai' | 'online'
let localEngine = null;
let walletMoney = params.has('money')
  ? Math.max(0, Math.floor(Number(params.get('money')) || 0))
  : null;
let onlineWagerChargedForMatch = false;

function hasEnoughForOnlineWager() {
  return walletMoney === null || walletMoney >= ONLINE_WAGER_EUR;
}

function refreshOnlineWagerUI() {
  const hintEl = document.getElementById('online-wager-hint');
  const createBtn = document.getElementById('btn-create-link');
  if (walletMoney === null) {
    if (hintEl) hintEl.classList.add('hidden');
    if (createBtn) createBtn.disabled = false;
    return;
  }
  const canAfford = hasEnoughForOnlineWager();
  if (hintEl) {
    hintEl.textContent = `Apuesta por partido: ${ONLINE_WAGER_EUR} € · Saldo: ${walletMoney} €`;
    hintEl.classList.remove('hidden');
  }
  if (createBtn) {
    createBtn.disabled = !canAfford;
  }
  if (!canAfford && activeTab === 'online') {
    showMenuError(
      `Necesitas ${ONLINE_WAGER_EUR} € para jugar online (tienes ${walletMoney} €). Consíguelos en Quiz o Pizarra.`
    );
  } else if (canAfford) {
    hideMenuError();
  }
}

// P2P 1v1 session state (BroadcastChannel local + WebRTC/Netlify signaling)
let p2pSession = null;
let myTeam = null;
let myRoomCode = null;
let gameState = null;
let selectedPlayerId = null;
let drag = { active: false, pointerId: null, st: { x: 0, y: 0 }, cur: { x: 0, y: 0 } };
let lastProcessedEventSeq = 0;
let lastOwnerId = null;
let matchRecorded = false;
let waitingForRematch = false;
let goalImpactTimer = 0;
let postShakeTimer = 0;
let ballTrail = [];
let snapshotBuffer = [];
const INTERP_DELAY_MS = 38;
let optimisticTargets = new Map();

function clearOnlineVisualBuffers() {
  snapshotBuffer = [];
  optimisticTargets.clear();
}

// DOM refs
const mainMenu = document.getElementById('main-menu');
const lobbyScreen = document.getElementById('lobby-screen');
const tacticsModal = document.getElementById('tactics-modal');
const summaryModal = document.getElementById('match-summary-modal');

const formationSelect = document.getElementById('player-formation');
const rivalSelect = document.getElementById('rival-select');
const rivalCustomWrap = document.getElementById('rival-custom-wrap');
const rivalCustomInput = document.getElementById('rival-custom');
const inviteLinkBox = document.getElementById('invite-link-box');
const inviteLinkInput = document.getElementById('invite-link-input');

const btnTactics = document.getElementById('btn-tactics');
const btnExitMatch = document.getElementById('btn-exit-match');
const btnMute = document.getElementById('btn-mute');
const btnFullscreen = document.getElementById('btn-fullscreen');
const controlsHint = document.getElementById('controls-hint');

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveProfile() {
  profile.color = LOCAL_COLOR;
  profile.formation = formationSelect.value;
  if (rivalSelect.value === '__custom__') {
    profile.rivalName = (rivalCustomInput.value || '').trim().slice(0, 14) || 'RIVAL';
  } else if (rivalSelect.value) {
    profile.rivalName = rivalSelect.value.slice(0, 14);
  }
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

function populateRivalOptions() {
  const myKey = (profile.name || '').trim().toLowerCase();
  const candidates = knownPlayers.filter((p) => p.toLowerCase() !== myKey);
  const currentVal = profile.rivalName || candidates[0] || 'RIVAL';
  const prevChoice = rivalSelect.value;

  rivalSelect.innerHTML = '';
  candidates.forEach((pName) => {
    const opt = document.createElement('option');
    opt.value = pName;
    opt.textContent = pName;
    rivalSelect.appendChild(opt);
  });

  const customOpt = document.createElement('option');
  customOpt.value = '__custom__';
  customOpt.textContent = 'Otro contrincante...';
  rivalSelect.appendChild(customOpt);

  const matchInList = candidates.find(
    (c) => c.toLowerCase() === currentVal.toLowerCase()
  );
  if (prevChoice === '__custom__' || (!matchInList && currentVal && currentVal !== 'RIVAL')) {
    rivalSelect.value = '__custom__';
    rivalCustomWrap.classList.remove('hidden');
    rivalCustomInput.value = currentVal;
  } else if (matchInList) {
    rivalSelect.value = matchInList;
    profile.rivalName = matchInList;
    rivalCustomWrap.classList.add('hidden');
  } else if (candidates[0]) {
    rivalSelect.value = candidates[0];
    profile.rivalName = candidates[0];
    rivalCustomWrap.classList.add('hidden');
  }
}

function initProfileUI() {
  formationSelect.value = profile.formation;
  populateRivalOptions();

  rivalSelect.addEventListener('change', () => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    if (rivalSelect.value === '__custom__') {
      rivalCustomWrap.classList.remove('hidden');
      rivalCustomInput.focus();
    } else {
      rivalCustomWrap.classList.add('hidden');
    }
    saveProfile();
  });

  rivalCustomInput.addEventListener('input', saveProfile);
  formationSelect.addEventListener('change', saveProfile);

  // Listen to optional parent postMessage profile sync from Entrenagochy
  window.addEventListener('message', (ev) => {
    if (!ev.data || typeof ev.data !== 'object') return;
    if (ev.data.type === 'ENTRENAGOCHY_WAGER_SYNC') {
      if (typeof ev.data.money === 'number' && Number.isFinite(ev.data.money)) {
        walletMoney = Math.max(0, Math.floor(ev.data.money));
        refreshOnlineWagerUI();
      }
      return;
    }
    if (ev.data.type === 'ENTRENAGOCHY_INIT_PROFILE') {
      if (ev.data.name) {
        profile.name = String(ev.data.name).slice(0, 14);
      }
      profile.color = LOCAL_COLOR;
      if (ev.data.ballSkin && BALL_SKINS[ev.data.ballSkin]) {
        profile.ballSkin = ev.data.ballSkin;
      }
      if (typeof ev.data.money === 'number' && Number.isFinite(ev.data.money)) {
        walletMoney = Math.max(0, Math.floor(ev.data.money));
      }
      if (Array.isArray(ev.data.players) && ev.data.players.length > 0) {
        knownPlayers = mergeUniquePlayers(ev.data.players, DEFAULT_ROSTER_IDS);
      }
      populateRivalOptions();
      saveProfile();
      refreshOnlineWagerUI();
      if (p2pSession && mode === 'online') {
        if (p2pSession.isHost && p2pSession.host) {
          p2pSession.host.name = profile.name;
          p2pSession.host.ballSkin = profile.ballSkin;
          if (p2pSession.serverHosted) {
            sendPeerMessage({ type: 'hello', host: p2pSession.host });
          } else if (!localEngine) {
            syncLobbyFromHost();
          }
        } else if (!p2pSession.isHost && p2pSession.guest) {
          p2pSession.guest.name = profile.name;
          p2pSession.guest.ballSkin = profile.ballSkin;
          if (p2pSession.connected) {
            sendPeerMessage({ type: 'hello', guest: p2pSession.guest });
          }
        }
      }
    }
  });
}

function renderHistory() {
  const section = document.getElementById('history-section');
  const container = document.getElementById('history-list');
  if (!matchHistory.length) {
    section.classList.add('hidden');
    container.innerHTML = '';
    return;
  }
  section.classList.remove('hidden');
  const recent = matchHistory.slice(-3).reverse();
  container.innerHTML = recent.map(m => {
    const badgeBg = m.result === 'VICTORIA' ? '#DCFCE7' : m.result === 'EMPATE' ? '#FEF3C7' : '#FEE2E2';
    const badgeColor = m.result === 'VICTORIA' ? '#166534' : m.result === 'EMPATE' ? '#92400E' : '#991B1B';
    return `
      <div class="history-card">
        <div style="min-width:0;">
          <div style="font-weight:800; font-size:13px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(m.me)} vs ${escapeHtml(m.opp)}</div>
          <div style="font-size:11px; color:var(--ink-muted);">${escapeHtml(m.modeLabel || 'Partido')} · ${escapeHtml(m.date)}</div>
        </div>
        <div style="text-align:right; flex-shrink:0;">
          <div class="font-mono-num" style="font-size:16px; font-weight:800;">${escapeHtml(m.score)}</div>
          <span style="display:inline-block; font-size:10px; font-weight:800; padding:2px 7px; border-radius:999px; background:${badgeBg}; color:${badgeColor};">${m.result}</span>
        </div>
      </div>
    `;
  }).join('');
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
}

// Tabs & Menu Controls
const tabAi = document.getElementById('tab-ai');
const tabOnline = document.getElementById('tab-online');
const panelAi = document.getElementById('panel-ai');
const panelOnline = document.getElementById('panel-online');

function switchTab(tab) {
  activeTab = tab;
  tabAi.classList.toggle('active', tab === 'ai');
  tabOnline.classList.toggle('active', tab === 'online');
  panelAi.classList.toggle('hidden', tab !== 'ai');
  panelOnline.classList.toggle('hidden', tab !== 'online');
  if (tab === 'online') {
    refreshOnlineWagerUI();
  } else {
    hideMenuError();
  }
}

tabAi.addEventListener('click', () => { soundEngine.unlock(); soundEngine.playUiClick(); switchTab('ai'); });
tabOnline.addEventListener('click', () => { soundEngine.unlock(); soundEngine.playUiClick(); switchTab('online'); });

document.getElementById('ai-diff-group').querySelectorAll('.choice-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    aiDifficulty = chip.dataset.diff;
    document.getElementById('ai-diff-group').querySelectorAll('.choice-chip').forEach(c => c.classList.remove('selected'));
    chip.classList.add('selected');
  });
});

// Start AI Match
document.getElementById('btn-start-ai').addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.playUiClick();
  saveProfile();

  mode = 'ai';
  myTeam = 'p1';
  myRoomCode = null;
  matchRecorded = false;
  lastProcessedEventSeq = 0;
  lastOwnerId = null;
  selectedPlayerId = null;
  ballTrail = [];

  mainMenu.classList.add('hidden');
  lobbyScreen.classList.add('hidden');
  summaryModal.classList.add('hidden');
  btnExitMatch.classList.remove('hidden');
  controlsHint.classList.remove('hidden');

  localEngine = new LocalMatchEngine({
    name: profile.name,
    rivalName: profile.rivalName,
    color: LOCAL_COLOR,
    rivalColor: RIVAL_COLOR,
    formation: profile.formation,
    ballSkin: profile.ballSkin,
    difficulty: aiDifficulty,
    durationSec: FIXED_DURATION_SEC,
    goalLimit: FIXED_GOAL_LIMIT
  }, (state) => {
    onStateReceived(state);
  });

  localEngine.start();
  resize();
});

// ---------------------------------------------------------------------------
// Online 1v1 (Cloudflare Durable Object WebSocket + BroadcastChannel local)
// ---------------------------------------------------------------------------

function buildInviteUrl(code) {
  let baseOrigin = window.location.origin;
  try {
    if (window.top && window.top.location && window.top.location.origin) {
      baseOrigin = window.top.location.origin;
    }
  } catch {
    // ignore cross-origin check
  }
  return `${baseOrigin}/?matchRoom=${encodeURIComponent(code)}`;
}

function buildMatchWsUrl(code, role, participant) {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const qs = new URLSearchParams({
    code,
    role,
    name: participant.name || 'Jugador',
    formation: participant.formation || '1-2-1',
    ballSkin: participant.ballSkin || 'ball_classic'
  });
  return `${proto}//${window.location.host}/api/match-ws?${qs.toString()}`;
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function showMenuError(msg) {
  const errEl = document.getElementById('menu-error');
  errEl.textContent = msg;
  errEl.classList.remove('hidden');
}

function hideMenuError() {
  document.getElementById('menu-error').classList.add('hidden');
}

function buildLobbyStateSnapshot(sess) {
  return {
    status: 'waiting',
    settings: { goalLimit: FIXED_GOAL_LIMIT, durationSec: FIXED_DURATION_SEC },
    playersConnected: { p1: true, p2: sess.connected },
    playersReady: { ...sess.ready },
    teamInfo: {
      p1: {
        name: sess.host.name.toUpperCase().slice(0, 14),
        color: LOCAL_COLOR,
        formation: sess.host.formation,
        ballSkin: sess.host.ballSkin
      },
      p2: {
        name: sess.guest ? sess.guest.name.toUpperCase().slice(0, 14) : 'ESPERANDO RIVAL…',
        color: RIVAL_COLOR,
        formation: sess.guest ? sess.guest.formation : '1-2-1',
        ballSkin: sess.host.ballSkin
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
    timeRemaining: FIXED_DURATION_SEC,
    isOut: false,
    isGoal: false,
    statusMsg: sess.connected
      ? 'Pulsa ¡Listo! para empezar'
      : (sess.isHost ? 'Esperando al rival…' : `Conectando a la sala ${sess.code}…`)
  };
}

function cleanupPeerSession() {
  if (!p2pSession) return;
  if (p2pSession.pingTimer) clearInterval(p2pSession.pingTimer);
  if (p2pSession.connectFailTimer) clearTimeout(p2pSession.connectFailTimer);
  if (p2pSession.ws) {
    const wsToClose = p2pSession.ws;
    p2pSession.ws = null;
    wsToClose.onopen = null;
    wsToClose.onmessage = null;
    wsToClose.onclose = null;
    wsToClose.onerror = null;
    try { wsToClose.close(1000, 'Session closed'); } catch {}
  }
  try { p2pSession.bc?.close(); } catch {}
  p2pSession = null;
}

function sendPeerMessage(msg) {
  if (!p2pSession) return;
  const serialized = JSON.stringify(msg);
  if (p2pSession.ws) {
    if (p2pSession.ws.readyState === WebSocket.OPEN) {
      try {
        p2pSession.ws.send(serialized);
        return;
      } catch {
        // fall through to local channel if available
      }
    } else if (p2pSession.ws.readyState === WebSocket.CONNECTING) {
      p2pSession.pendingMsgs.push(serialized);
      return;
    }
  }
  if (p2pSession.bc && (p2pSession.bcConnected || msg.type === 'bc_join_req' || msg.type === 'bc_join_ack')) {
    try {
      p2pSession.bc.postMessage(msg);
    } catch {
      // ignore closed channel
    }
  }
}

function syncLobbyFromHost() {
  if (!p2pSession || !p2pSession.isHost || p2pSession.serverHosted) return;
  const lobbySnap = buildLobbyStateSnapshot(p2pSession);
  sendPeerMessage({ type: 'state', state: lobbySnap });
  onStateReceived(lobbySnap);

  if (p2pSession.connected && p2pSession.ready.p1 && p2pSession.ready.p2) {
    startHostedOnlineMatch();
  }
}

function startHostedOnlineMatch() {
  if (!p2pSession || !p2pSession.isHost || p2pSession.serverHosted) return;

  matchRecorded = false;
  waitingForRematch = false;
  lastProcessedEventSeq = 0;
  selectedPlayerId = null;
  p2pSession.ready = { p1: false, p2: false };

  let lastSentAt = 0;
  let lastSentSeq = 0;
  let lastSentStatus = '';

  localEngine = new LocalMatchEngine({
    name: p2pSession.host.name,
    rivalName: p2pSession.guest?.name || 'RIVAL',
    rivalFormation: p2pSession.guest?.formation || '1-2-1',
    color: LOCAL_COLOR,
    rivalColor: RIVAL_COLOR,
    formation: p2pSession.host.formation,
    ballSkin: p2pSession.host.ballSkin,
    humanOpponent: true,
    durationSec: FIXED_DURATION_SEC,
    goalLimit: FIXED_GOAL_LIMIT
  }, (state) => {
    const now = performance.now();
    const important =
      state.eventSeq > lastSentSeq ||
      state.status !== lastSentStatus ||
      state.isGoal ||
      state.status === 'ended';

    if (important || now - lastSentAt >= 42) {
      lastSentAt = now;
      lastSentSeq = state.eventSeq;
      lastSentStatus = state.status;
      sendPeerMessage({ type: 'state', state });
    }
    onStateReceived(state);
  });

  localEngine.start();
  resize();
}

function abortJoinWithError(errorMsg) {
  cleanupPeerSession();
  mode = null;
  myTeam = null;
  myRoomCode = null;
  gameState = null;
  lobbyScreen.classList.add('hidden');
  summaryModal.classList.add('hidden');
  btnExitMatch.classList.add('hidden');
  controlsHint.classList.add('hidden');
  mainMenu.classList.remove('hidden');
  switchTab('online');
  showMenuError(errorMsg);
}

function expandCompactTick(tick) {
  const basePlayers = gameState?.players || [];
  const players = (tick.ps || []).map(([id, x, y, target]) => {
    const existing = basePlayers.find((p) => p.id === id);
    const team = existing ? existing.team : (id < 5 ? 'p1' : 'p2');
    const role = existing ? existing.role : (id % 5 === 0 ? 'GK' : 'FP');
    const jersey = existing ? existing.jersey : ([1, 3, 2, 8, 6][id % 5] ?? 1);
    const color = existing ? existing.color : (team === 'p1' ? LOCAL_COLOR : RIVAL_COLOR);
    return {
      id,
      x,
      y,
      team,
      role,
      jersey,
      color,
      target: target ? { x: target[0], y: target[1] } : null
    };
  });

  const b = tick.b || [250, 450, 0, 0, 'p2', null, 0];
  return {
    serverHosted: true,
    status: tick.s,
    settings: gameState?.settings || { goalLimit: FIXED_GOAL_LIMIT, durationSec: FIXED_DURATION_SEC },
    teamInfo: gameState?.teamInfo || buildLobbyStateSnapshot(p2pSession).teamInfo,
    players,
    ball: {
      x: b[0],
      y: b[1],
      vx: b[2],
      vy: b[3],
      lastTeam: b[4],
      lastKickerId: b[5],
      isShot: Boolean(b[6])
    },
    score: { p1: tick.sc?.[0] ?? 0, p2: tick.sc?.[1] ?? 0 },
    stats: tick.st || gameState?.stats || {
      p1: { shots: 0, passes: 0, steals: 0, saves: 0 },
      p2: { shots: 0, passes: 0, steals: 0, saves: 0 }
    },
    ballOwnerId: tick.bo,
    timeRemaining: tick.t,
    isOut: Boolean(tick.o),
    isGoal: Boolean(tick.g),
    turnToKick: tick.tk,
    outX: tick.ox,
    outY: tick.oy,
    kickTimeRemaining: tick.kt,
    statusMsg: tick.sm || '',
    winner: tick.w ?? null,
    eventSeq: tick.es,
    lastEvent: tick.le || null
  };
}

function handlePeerMessage(msg) {
  if (!msg || typeof msg !== 'object' || !p2pSession) return;
  if (msg.type === 'pong') return;

  if (msg.type === 'room_error') {
    abortJoinWithError(msg.error || 'No se pudo entrar a la sala.');
    return;
  }

  if (msg.serverHosted) {
    p2pSession.serverHosted = true;
    if (p2pSession.bc) {
      try { p2pSession.bc.close(); } catch {}
      p2pSession.bc = null;
      p2pSession.bcConnected = false;
    }
  }

  if (msg.type === 'tick') {
    p2pSession.serverHosted = true;
    p2pSession.connected = true;
    if (p2pSession.connectFailTimer) {
      clearTimeout(p2pSession.connectFailTimer);
      p2pSession.connectFailTimer = null;
    }
    onStateReceived(expandCompactTick(msg));
    return;
  }

  if (msg.type === 'rematch_sync' && msg.ready) {
    p2pSession.ready = { ...msg.ready };
    const oppKey = myTeam === 'p1' ? 'p2' : 'p1';
    const oppName = gameState?.teamInfo?.[oppKey]?.name || (myTeam === 'p1' ? p2pSession.guest?.name : p2pSession.host?.name) || 'El rival';
    if (!waitingForRematch && msg.ready[oppKey]) {
      const notice = document.getElementById('rematch-notice');
      notice.textContent = `${oppName} quiere jugar la revancha`;
      notice.classList.remove('hidden');
    } else if (waitingForRematch) {
      const rematchSnap = buildLobbyStateSnapshot(p2pSession);
      rematchSnap.status = 'ended';
      onStateReceived(rematchSnap);
    }
    return;
  }

  if (p2pSession.isHost) {
    if (msg.type === 'ws_welcome') {
      if (msg.guest) {
        p2pSession.guest = msg.guest;
        p2pSession.connected = true;
        p2pSession.ready.p2 = false;
        if (!p2pSession.serverHosted) syncLobbyFromHost();
      }
    } else if (msg.type === 'bc_join_req' && msg.guest && !p2pSession.serverHosted) {
      p2pSession.guest = msg.guest;
      p2pSession.connected = true;
      p2pSession.bcConnected = true;
      p2pSession.ready.p2 = false;
      sendPeerMessage({ type: 'bc_join_ack', host: p2pSession.host });
      syncLobbyFromHost();
    } else if (msg.type === 'hello' && msg.guest) {
      p2pSession.guest = msg.guest;
      p2pSession.connected = true;
      if (!p2pSession.serverHosted) syncLobbyFromHost();
    } else if (msg.type === 'state' && msg.state && p2pSession.serverHosted) {
      p2pSession.connected = Boolean(msg.state.playersConnected?.p2);
      if (msg.state.teamInfo?.p2?.name && p2pSession.connected && !p2pSession.guest) {
        p2pSession.guest = { name: msg.state.teamInfo.p2.name, formation: msg.state.teamInfo.p2.formation || '1-2-1', ballSkin: profile.ballSkin };
      }
      if (msg.state.playersReady) {
        p2pSession.ready = { ...msg.state.playersReady };
      }
      if (msg.state.status === 'playing') {
        p2pSession.ready = { p1: false, p2: false };
        if (waitingForRematch) waitingForRematch = false;
      }
      onStateReceived(msg.state);
    } else if ((msg.type === 'setReady' || msg.type === 'rematch_req') && !p2pSession.serverHosted) {
      p2pSession.ready.p2 = true;
      if (localEngine && gameState?.status === 'ended') {
        sendPeerMessage({ type: 'rematch_sync', ready: p2pSession.ready });
        if (waitingForRematch || p2pSession.ready.p1) {
          startHostedOnlineMatch();
        } else {
          const notice = document.getElementById('rematch-notice');
          notice.textContent = `${p2pSession.guest?.name || 'El rival'} quiere jugar la revancha`;
          notice.classList.remove('hidden');
        }
      } else {
        syncLobbyFromHost();
      }
    } else if (msg.type === 'action' && localEngine && msg.action && !p2pSession.serverHosted) {
      localEngine.handleAction(msg.action, 'p2');
    } else if (msg.type === 'setFormation' && msg.formation && !p2pSession.serverHosted) {
      if (p2pSession.guest) p2pSession.guest.formation = msg.formation;
      if (localEngine) {
        localEngine.setFormation(msg.formation, 'p2');
      }
    } else if (msg.type === 'leave') {
      if (localEngine) {
        localEngine.stop();
        localEngine = null;
      }
      clearOnlineVisualBuffers();
      p2pSession.connected = false;
      p2pSession.bcConnected = false;
      p2pSession.guest = null;
      p2pSession.ready = { p1: false, p2: false };
      waitingForRematch = false;
      inviteLinkBox.classList.remove('hidden');
      if (p2pSession.serverHosted) {
        onStateReceived(buildLobbyStateSnapshot(p2pSession));
      } else {
        syncLobbyFromHost();
      }
    }
  } else {
    // Guest side
    if (msg.type === 'ws_joined' && msg.host) {
      if (p2pSession.connectFailTimer) {
        clearTimeout(p2pSession.connectFailTimer);
        p2pSession.connectFailTimer = null;
      }
      p2pSession.host = msg.host;
      p2pSession.connected = true;
      const lobbySnap = buildLobbyStateSnapshot(p2pSession);
      onStateReceived(lobbySnap);
      if (!p2pSession.serverHosted) {
        sendPeerMessage({ type: 'hello', guest: p2pSession.guest });
      }
    } else if (msg.type === 'bc_join_ack' && msg.host && !p2pSession.serverHosted) {
      if (p2pSession.connectFailTimer) {
        clearTimeout(p2pSession.connectFailTimer);
        p2pSession.connectFailTimer = null;
      }
      p2pSession.host = msg.host;
      p2pSession.connected = true;
      p2pSession.bcConnected = true;
      const lobbySnap = buildLobbyStateSnapshot(p2pSession);
      onStateReceived(lobbySnap);
    } else if (msg.type === 'state' && msg.state) {
      if (p2pSession.connectFailTimer) {
        clearTimeout(p2pSession.connectFailTimer);
        p2pSession.connectFailTimer = null;
      }
      p2pSession.connected = true;
      if (msg.state.teamInfo?.p1?.name) {
        p2pSession.host.name = msg.state.teamInfo.p1.name;
      }
      if (msg.state.playersReady) {
        p2pSession.ready = { ...msg.state.playersReady };
      }
      if (msg.state.status === 'playing') {
        p2pSession.ready = { p1: false, p2: false };
        if (waitingForRematch) waitingForRematch = false;
      }
      onStateReceived(msg.state);
    } else if (msg.type === 'leave') {
      abortJoinWithError('El anfitrión salió de la sala.');
    }
  }
}

function attachRoomWebSocket(session, role, participant) {
  if (typeof WebSocket !== 'function') return;
  try {
    const ws = new WebSocket(buildMatchWsUrl(session.code, role, participant));
    session.ws = ws;

    ws.onopen = () => {
      if (p2pSession !== session) return;
      while (session.pendingMsgs.length > 0 && ws.readyState === WebSocket.OPEN) {
        const raw = session.pendingMsgs.shift();
        try { ws.send(raw); } catch {}
      }
      if (session.pingTimer) clearInterval(session.pingTimer);
      session.pingTimer = setInterval(() => {
        if (p2pSession !== session || ws.readyState !== WebSocket.OPEN) return;
        try { ws.send(JSON.stringify({ type: 'ping' })); } catch {}
      }, 20000);
    };

    ws.onmessage = (ev) => {
      if (p2pSession !== session) return;
      try {
        const parsed = JSON.parse(ev.data);
        handlePeerMessage(parsed);
      } catch {
        // ignore malformed frames
      }
    };

    ws.onclose = (ev) => {
      if (p2pSession !== session) return;
      if (session.pingTimer) {
        clearInterval(session.pingTimer);
        session.pingTimer = null;
      }
      // If guest failed to connect via WS (and isn't connected locally via BroadcastChannel)
      if (!session.isHost && !session.connected && !session.bcConnected) {
        if (ev.code === 4004) {
          abortJoinWithError('La sala ya no existe o el anfitrión salió.');
        } else if (ev.code === 4003) {
          abortJoinWithError('La sala ya está completa (2/2).');
        } else if (!session.connectFailTimer) {
          session.connectFailTimer = setTimeout(() => {
            if (p2pSession === session && !session.connected && !session.bcConnected) {
              abortJoinWithError('No se pudo conectar a la sala. Pide un nuevo enlace.');
            }
          }, 900);
        }
      }
    };

    ws.onerror = () => {
      // Handled gracefully by onclose fallback
    };
  } catch {
    // Local offline preview without WS still works via BroadcastChannel
  }
}

async function createInviteRoom() {
  if (!hasEnoughForOnlineWager()) {
    switchTab('online');
    showMenuError(
      `Necesitas ${ONLINE_WAGER_EUR} € para apostar en el partido online (tienes ${walletMoney} €). Consíguelos en Quiz o Pizarra.`
    );
    return;
  }

  cleanupPeerSession();
  saveProfile();
  hideMenuError();
  onlineWagerChargedForMatch = false;

  const code = generateRoomCode();
  const hostInfo = {
    name: profile.name,
    formation: profile.formation,
    ballSkin: profile.ballSkin
  };

  mode = 'online';
  myTeam = 'p1';
  myRoomCode = code;
  matchRecorded = false;
  waitingForRematch = false;
  lastProcessedEventSeq = 0;
  lastOwnerId = null;
  selectedPlayerId = null;
  ballTrail = [];

  const bc = typeof BroadcastChannel === 'function'
    ? new BroadcastChannel(`entrenagochy_match_${code}`)
    : null;

  p2pSession = {
    code,
    isHost: true,
    serverHosted: false,
    connected: false,
    bcConnected: false,
    ready: { p1: false, p2: false },
    host: hostInfo,
    guest: null,
    bc,
    ws: null,
    pingTimer: null,
    connectFailTimer: null,
    pendingMsgs: []
  };
  clearOnlineVisualBuffers();

  if (bc) {
    bc.onmessage = (ev) => handlePeerMessage(ev.data);
  }

  const inviteUrl = buildInviteUrl(code);
  inviteLinkBox.classList.remove('hidden');
  inviteLinkInput.value = inviteUrl;
  try {
    await navigator.clipboard.writeText(inviteUrl);
    document.getElementById('copy-feedback').textContent = '¡Enlace copiado! Compártelo para jugar';
  } catch {
    document.getElementById('copy-feedback').textContent = 'Copia el enlace y envíaselo a tu rival';
  }

  mainMenu.classList.add('hidden');
  summaryModal.classList.add('hidden');
  lobbyScreen.classList.remove('hidden');
  btnExitMatch.classList.remove('hidden');
  onStateReceived(buildLobbyStateSnapshot(p2pSession));

  // Connect persistent real-time WebSocket to Cloudflare Durable Object room
  attachRoomWebSocket(p2pSession, 'host', hostInfo);
}

async function joinOnlineRoomByCode(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (!code) return;

  if (!hasEnoughForOnlineWager()) {
    abortJoinWithError(
      `Necesitas ${ONLINE_WAGER_EUR} € para aceptar la apuesta del partido online (tienes ${walletMoney} €). Consíguelos en Quiz o Pizarra.`
    );
    return;
  }

  cleanupPeerSession();
  saveProfile();
  hideMenuError();
  onlineWagerChargedForMatch = false;

  const guestInfo = {
    name: profile.name,
    formation: profile.formation,
    ballSkin: profile.ballSkin
  };

  mode = 'online';
  myTeam = 'p2';
  myRoomCode = code;
  matchRecorded = false;
  waitingForRematch = false;
  lastProcessedEventSeq = 0;
  lastOwnerId = null;
  selectedPlayerId = null;
  ballTrail = [];

  const bc = typeof BroadcastChannel === 'function'
    ? new BroadcastChannel(`entrenagochy_match_${code}`)
    : null;

  p2pSession = {
    code,
    isHost: false,
    serverHosted: false,
    connected: false,
    bcConnected: false,
    ready: { p1: false, p2: false },
    host: { name: 'CONECTANDO…', formation: '1-2-1', ballSkin: profile.ballSkin },
    guest: guestInfo,
    bc,
    ws: null,
    pingTimer: null,
    connectFailTimer: null,
    pendingMsgs: []
  };
  clearOnlineVisualBuffers();

  if (bc) {
    bc.onmessage = (ev) => handlePeerMessage(ev.data);
  }

  inviteLinkBox.classList.add('hidden');
  mainMenu.classList.add('hidden');
  summaryModal.classList.add('hidden');
  lobbyScreen.classList.remove('hidden');
  btnExitMatch.classList.remove('hidden');
  onStateReceived(buildLobbyStateSnapshot(p2pSession));

  // 1) Connect real-time WebSocket to Cloudflare Durable Object room (authoritative server)
  attachRoomWebSocket(p2pSession, 'guest', guestInfo);

  // 2) Fallback BroadcastChannel handshake ONLY if WebSocket didn't connect (pure static dev preview without Worker)
  const sessRef = p2pSession;
  if (bc) {
    setTimeout(() => {
      if (p2pSession === sessRef && !sessRef.connected && !sessRef.serverHosted && sessRef.bc) {
        sessRef.bc.postMessage({ type: 'bc_join_req', guest: guestInfo });
      }
    }, 220);
  }

  // Safety timeout if neither WS nor BroadcastChannel responds
  sessRef.connectFailTimer = setTimeout(() => {
    if (p2pSession === sessRef && !sessRef.connected && !sessRef.bcConnected) {
      abortJoinWithError('No se encontró la sala o tardó demasiado en responder. Pide un nuevo enlace.');
    }
  }, 8000);
}

document.getElementById('btn-create-link').addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.playUiClick();
  void createInviteRoom();
});

document.getElementById('btn-copy-link').addEventListener('click', async () => {
  const url = inviteLinkInput.value;
  if (!url) return;
  soundEngine.playUiClick();
  try {
    await navigator.clipboard.writeText(url);
    document.getElementById('copy-feedback').textContent = '¡Enlace copiado! Compártelo con tu rival';
  } catch {
    inviteLinkInput.select();
    document.getElementById('copy-feedback').textContent = 'Selecciona y copia el enlace arriba';
  }
});

document.getElementById('btn-ready').addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.playUiClick();
  if (!p2pSession) return;
  if (!hasEnoughForOnlineWager()) {
    document.getElementById('lobby-title').textContent =
      `Necesitas ${ONLINE_WAGER_EUR} € para empezar (tienes ${walletMoney} €)`;
    return;
  }
  if (p2pSession.serverHosted) {
    const teamKey = myTeam || (p2pSession.isHost ? 'p1' : 'p2');
    p2pSession.ready[teamKey] = true;
    sendPeerMessage({ type: 'setReady' });
    if (gameState) {
      onStateReceived({
        ...gameState,
        playersReady: { ...(gameState.playersReady || {}), [teamKey]: true }
      });
    }
    return;
  }
  if (p2pSession.isHost) {
    p2pSession.ready.p1 = true;
    syncLobbyFromHost();
  } else {
    p2pSession.ready.p2 = true;
    sendPeerMessage({ type: 'setReady' });
    if (gameState) {
      onStateReceived({
        ...gameState,
        playersReady: { ...(gameState.playersReady || {}), p2: true }
      });
    }
  }
});

function exitToMenu() {
  soundEngine.playUiClick();
  if (localEngine) {
    localEngine.stop();
    localEngine = null;
  }
  if (p2pSession) {
    sendPeerMessage({ type: 'leave' });
    cleanupPeerSession();
  }
  mode = null;
  myTeam = null;
  myRoomCode = null;
  gameState = null;
  selectedPlayerId = null;
  matchRecorded = false;
  waitingForRematch = false;
  onlineWagerChargedForMatch = false;
  clearOnlineVisualBuffers();
  drag.active = false;
  ballTrail = [];

  lobbyScreen.classList.add('hidden');
  tacticsModal.classList.add('hidden');
  summaryModal.classList.add('hidden');
  btnExitMatch.classList.add('hidden');
  controlsHint.classList.add('hidden');
  document.getElementById('status-msg').classList.add('hidden');
  btnTactics.disabled = true;
  mainMenu.classList.remove('hidden');
}

document.getElementById('btn-leave').addEventListener('click', exitToMenu);
btnExitMatch.addEventListener('click', exitToMenu);
document.getElementById('btn-summary-menu').addEventListener('click', exitToMenu);

document.getElementById('btn-rematch').addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.playUiClick();
  lastProcessedEventSeq = 0;
  selectedPlayerId = null;
  summaryModal.classList.add('hidden');
  document.getElementById('rematch-notice').classList.add('hidden');

  if (mode === 'ai' && localEngine) {
    matchRecorded = false;
    waitingForRematch = false;
    localEngine.rematch();
  } else if (mode === 'online' && p2pSession) {
    if (!hasEnoughForOnlineWager()) {
      const notice = document.getElementById('rematch-notice');
      notice.textContent = `Necesitas ${ONLINE_WAGER_EUR} € para pedir la revancha online (tienes ${walletMoney} €).`;
      notice.classList.remove('hidden');
      summaryModal.classList.remove('hidden');
      return;
    }
    waitingForRematch = true;
    inviteLinkBox.classList.add('hidden');
    clearOnlineVisualBuffers();
    if (p2pSession.serverHosted) {
      const teamKey = myTeam || (p2pSession.isHost ? 'p1' : 'p2');
      p2pSession.ready[teamKey] = true;
      lobbyScreen.classList.remove('hidden');
      sendPeerMessage({ type: 'rematch_req' });
      const rematchSnap = buildLobbyStateSnapshot(p2pSession);
      rematchSnap.status = 'ended';
      onStateReceived(rematchSnap);
    } else if (p2pSession.isHost) {
      p2pSession.ready.p1 = true;
      sendPeerMessage({ type: 'rematch_sync', ready: p2pSession.ready });
      if (p2pSession.ready.p2) {
        startHostedOnlineMatch();
      } else {
        lobbyScreen.classList.remove('hidden');
        const rematchSnap = buildLobbyStateSnapshot(p2pSession);
        rematchSnap.status = 'ended';
        onStateReceived(rematchSnap);
      }
    } else {
      p2pSession.ready.p2 = true;
      lobbyScreen.classList.remove('hidden');
      sendPeerMessage({ type: 'rematch_req' });
      const rematchSnap = buildLobbyStateSnapshot(p2pSession);
      rematchSnap.status = 'ended';
      onStateReceived(rematchSnap);
    }
  }
});

// Tactics modal
btnTactics.addEventListener('click', () => {
  if (!gameState || !myTeam) return;
  soundEngine.unlock();
  soundEngine.playUiClick();
  const currentForm = gameState.teamInfo[myTeam].formation || '1-2-1';
  document.getElementById('tactics-choice-group').querySelectorAll('.choice-chip').forEach(c => {
    c.classList.toggle('selected', c.dataset.form === currentForm);
  });
  tacticsModal.classList.remove('hidden');
});

document.getElementById('btn-close-tactics').addEventListener('click', () => {
  soundEngine.playUiClick();
  tacticsModal.classList.add('hidden');
});

document.getElementById('tactics-choice-group').querySelectorAll('.choice-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    soundEngine.playUiClick();
    const form = chip.dataset.form;
    profile.formation = form;
    formationSelect.value = form;
    saveProfile();

    if (mode === 'ai' && localEngine) {
      localEngine.setFormation(form, 'p1');
    } else if (mode === 'online' && p2pSession) {
      if (p2pSession.serverHosted) {
        if (myTeam === 'p1' && p2pSession.host) p2pSession.host.formation = form;
        if (myTeam === 'p2' && p2pSession.guest) p2pSession.guest.formation = form;
        sendPeerMessage({ type: 'setFormation', formation: form });
      } else if (p2pSession.isHost && localEngine) {
        p2pSession.host.formation = form;
        localEngine.setFormation(form, 'p1');
      } else {
        sendPeerMessage({ type: 'setFormation', formation: form });
      }
    }
    tacticsModal.classList.add('hidden');
  });
});

// Audio & Fullscreen buttons
btnMute.addEventListener('click', () => {
  const nextMuted = !soundEngine.isMuted();
  soundEngine.setMuted(nextMuted);
  document.getElementById('icon-sound-on').classList.toggle('hidden', nextMuted);
  document.getElementById('icon-sound-off').classList.toggle('hidden', !nextMuted);
});

btnFullscreen.addEventListener('click', () => {
  if (window.parent && window.parent !== window) {
    window.parent.postMessage({ type: 'ENTRENAGOCHY_TOGGLE_FULLSCREEN' }, '*');
    return;
  }
  try {
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
      else if (document.documentElement.webkitRequestFullscreen) document.documentElement.webkitRequestFullscreen();
    } else {
      if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    }
  } catch {
    // ignore fullscreen restrictions
  }
});

// State updates
function pushInterpolationSnapshot(state) {
  if (mode !== 'online' || state.status !== 'playing' || !state.players?.length) {
    if (state.status !== 'playing') {
      clearOnlineVisualBuffers();
    }
    return;
  }
  const nowPerf = performance.now();
  const prev = snapshotBuffer[snapshotBuffer.length - 1];
  // Clear optimistic target once server snapshot confirms a move or clears target
  if (optimisticTargets.size > 0) {
    for (const [pid, opt] of optimisticTargets.entries()) {
      if (nowPerf > opt.expiresAt) {
        optimisticTargets.delete(pid);
        continue;
      }
      const p = state.players.find((pl) => pl.id === pid);
      if (p && p.target && Math.hypot(p.target.x - opt.x, p.target.y - opt.y) < 12) {
        optimisticTargets.delete(pid);
      }
    }
  }
  if (prev && state.eventSeq < prev.state.eventSeq) {
    snapshotBuffer = [{ recvPerf: nowPerf, state }];
    return;
  }
  snapshotBuffer.push({ recvPerf: nowPerf, state });
  if (snapshotBuffer.length > 10) {
    snapshotBuffer.shift();
  }
}

function getInterpolatedRenderState(nowPerf) {
  if (!gameState || mode !== 'online' || gameState.status !== 'playing' || snapshotBuffer.length < 2) {
    return gameState;
  }

  const targetTime = nowPerf - INTERP_DELAY_MS;
  while (snapshotBuffer.length > 2 && snapshotBuffer[1].recvPerf <= targetTime) {
    snapshotBuffer.shift();
  }

  const s0 = snapshotBuffer[0];
  const s1 = snapshotBuffer[1] || snapshotBuffer[0];
  const latest = snapshotBuffer[snapshotBuffer.length - 1];

  if (!s0 || !s1 || targetTime >= latest.recvPerf) {
    const base = latest.state;
    if (base.ballOwnerId !== null || base.isOut || base.isGoal) {
      return base;
    }
    // Gentle short dead-reckoning for moving ball between ticks (capped at ~1.4 frames)
    const dtFrames = Math.min(1.4, Math.max(0, (targetTime - latest.recvPerf) / 16.67));
    if (dtFrames <= 0.05) return base;
    return {
      ...base,
      ball: {
        ...base.ball,
        x: Math.max(26, Math.min(474, base.ball.x + (base.ball.vx || 0) * dtFrames)),
        y: Math.max(38, Math.min(862, base.ball.y + (base.ball.vy || 0) * dtFrames)),
      }
    };
  }

  let pairA = s0;
  let pairB = s1;
  for (let i = 0; i < snapshotBuffer.length - 1; i++) {
    if (snapshotBuffer[i].recvPerf <= targetTime && targetTime <= snapshotBuffer[i + 1].recvPerf) {
      pairA = snapshotBuffer[i];
      pairB = snapshotBuffer[i + 1];
      break;
    }
  }

  const span = Math.max(1, pairB.recvPerf - pairA.recvPerf);
  const alpha = Math.max(0, Math.min(1, (targetTime - pairA.recvPerf) / span));
  const stA = pairA.state;
  const stB = pairB.state;

  const players = stB.players.map((pb) => {
    const pa = stA.players.find((pl) => pl.id === pb.id);
    if (!pa) return pb;
    const jumpDist = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    if (jumpDist > 75) return pb; // snap on kickoff/reset/out placement
    return {
      ...pb,
      x: pa.x + (pb.x - pa.x) * alpha,
      y: pa.y + (pb.y - pa.y) * alpha
    };
  });

  let bx = stB.ball.x;
  let by = stB.ball.y;
  if (stB.ballOwnerId !== null && !stB.isOut) {
    const owner = players.find((p) => p.id === stB.ballOwnerId);
    if (owner) {
      bx = owner.x;
      by = owner.y;
    }
  } else {
    const ballJump = Math.hypot(stB.ball.x - stA.ball.x, stB.ball.y - stA.ball.y);
    if (ballJump <= 85) {
      bx = stA.ball.x + (stB.ball.x - stA.ball.x) * alpha;
      by = stA.ball.y + (stB.ball.y - stA.ball.y) * alpha;
    }
  }

  return {
    ...stB,
    players,
    ball: {
      ...stB.ball,
      x: bx,
      y: by
    }
  };
}

function onStateReceived(state) {
  gameState = state;
  pushInterpolationSnapshot(state);

  // Auto-select my player when my team gains possession
  if (state.ballOwnerId !== null && state.ballOwnerId !== lastOwnerId) {
    const newOwner = state.players.find(p => p.id === state.ballOwnerId);
    if (newOwner && newOwner.team === myTeam && !drag.active) {
      selectedPlayerId = newOwner.id;
    }
  }
  lastOwnerId = state.ballOwnerId;

  // Process authoritative sound/visual events once
  if (state.lastEvent && state.lastEvent.seq > lastProcessedEventSeq) {
    lastProcessedEventSeq = state.lastEvent.seq;
    handleGameEvent(state.lastEvent, state);
  }

  // Lobby state for online mode
  if (mode === 'online') {
    const oppTeam = myTeam === 'p1' ? 'p2' : 'p1';
    if (state.status === 'waiting' || (state.status === 'ended' && waitingForRematch)) {
      lobbyScreen.classList.remove('hidden');
      summaryModal.classList.add('hidden');
      controlsHint.classList.add('hidden');

      const bothIn = state.playersConnected?.p1 && state.playersConnected?.p2;
      document.getElementById('lobby-title').textContent = state.status === 'ended'
        ? 'Revancha · Esperando confirmación'
        : (state.statusMsg || (bothIn ? 'Pulsa ¡Listo! para empezar' : 'Esperando al rival…'));

      const t1 = state.teamInfo.p1;
      const t2 = state.teamInfo.p2;
      document.getElementById('lobby-p1-swatch').style.background = t1.color;
      document.getElementById('lobby-p1-name').textContent = t1.name;
      const p1St = document.getElementById('lobby-p1-status');
      p1St.textContent = state.playersReady.p1 ? 'Listo' : 'Esperando';
      p1St.className = 'status-pill ' + (state.playersReady.p1 ? 'ok' : 'wait');

      document.getElementById('lobby-p2-swatch').style.background = t2.color;
      document.getElementById('lobby-p2-name').textContent = state.playersConnected?.p2 ? t2.name : 'Esperando rival…';
      const p2St = document.getElementById('lobby-p2-status');
      p2St.textContent = !state.playersConnected?.p2 ? 'Vacío' : (state.playersReady.p2 ? 'Listo' : 'Esperando');
      p2St.className = 'status-pill ' + (state.playersReady.p2 ? 'ok' : 'wait');

      const btnReady = document.getElementById('btn-ready');
      btnReady.disabled = !bothIn || Boolean(state.playersReady[myTeam]);
      btnReady.textContent = state.playersReady[myTeam] ? 'Esperando rival…' : '¡Listo!';
    } else if (state.status === 'playing') {
      if (!onlineWagerChargedForMatch) {
        onlineWagerChargedForMatch = true;
        if (walletMoney !== null) {
          walletMoney = Math.max(0, walletMoney - ONLINE_WAGER_EUR);
          refreshOnlineWagerUI();
        }
        try {
          if (window.parent && window.parent !== window) {
            window.parent.postMessage(
              { type: 'ENTRENAGOCHY_MATCH_STARTED', mode: 'online', wager: ONLINE_WAGER_EUR },
              '*'
            );
          }
        } catch {
          // ignore
        }
      }
      matchRecorded = false;
      waitingForRematch = false;
      lobbyScreen.classList.add('hidden');
      summaryModal.classList.add('hidden');
      controlsHint.classList.remove('hidden');
    } else if (state.status === 'ended' && !waitingForRematch) {
      const notice = document.getElementById('rematch-notice');
      if (state.playersReady?.[oppTeam]) {
        notice.textContent = `${state.teamInfo[oppTeam].name} quiere jugar la revancha`;
        notice.classList.remove('hidden');
      } else {
        notice.classList.add('hidden');
      }
    }
  }

  // End of match
  if (state.status === 'ended' && !matchRecorded && myTeam) {
    matchRecorded = true;
    onlineWagerChargedForMatch = false;
    recordAndShowSummary(state);
  }

  updateHUD(state);
}

function handleGameEvent(ev, state) {
  if (ev.type === 'whistle_short') soundEngine.playWhistleShort();
  else if (ev.type === 'kick') soundEngine.playKick(false);
  else if (ev.type === 'shoot_hard') soundEngine.playKick(true);
  else if (ev.type === 'steal') soundEngine.playSteal();
  else if (ev.type === 'post') {
    soundEngine.playPost();
    postShakeTimer = 10;
  } else if (ev.type === 'whistle_goal') {
    soundEngine.playGoal();
    goalImpactTimer = 26;
    triggerGoalOverlay(state, ev.team);
  } else if (ev.type === 'whistle_end') {
    soundEngine.playMatchEnd();
  }
}

function triggerGoalOverlay(state, scoringTeam) {
  const container = document.getElementById('goal-anim-container');
  const scorerName = scoringTeam && state.teamInfo[scoringTeam] ? state.teamInfo[scoringTeam].name : '';
  container.innerHTML = `
    <div class="goal-anim-wrapper">
      <div class="goal-banner">
        <div class="goal-text">¡GOOOL!</div>
        ${scorerName ? `<div class="goal-sub">${escapeHtml(scorerName)}</div>` : ''}
      </div>
    </div>
  `;
  container.style.display = 'flex';
  setTimeout(() => { container.style.display = 'none'; }, 2300);

  if (typeof window.confetti === 'function') {
    const end = Date.now() + 1800;
    const colors = [state.teamInfo.p1.color, state.teamInfo.p2.color, '#FACC15', '#FFFFFF'];
    (function frame() {
      window.confetti({ particleCount: 4, angle: 60, spread: 55, origin: { x: 0, y: 0.78 }, colors, zIndex: 100 });
      window.confetti({ particleCount: 4, angle: 120, spread: 55, origin: { x: 1, y: 0.78 }, colors, zIndex: 100 });
      if (Date.now() < end) requestAnimationFrame(frame);
    })();
  }
}

function recordAndShowSummary(state) {
  const oppTeam = myTeam === 'p1' ? 'p2' : 'p1';
  const myScoreVal = state.score[myTeam];
  const oppScoreVal = state.score[oppTeam];

  let resTxt = 'EMPATE';
  let resultCode = 'draw';
  if (myScoreVal > oppScoreVal) { resTxt = 'VICTORIA'; resultCode = 'win'; }
  else if (myScoreVal < oppScoreVal) { resTxt = 'DERROTA'; resultCode = 'loss'; }

  const d = new Date();
  const timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

  matchHistory.push({
    date: timeStr,
    modeLabel: mode === 'ai' ? 'vs IA' : 'Online 1v1',
    me: state.teamInfo[myTeam].name,
    opp: state.teamInfo[oppTeam].name,
    score: `${myScoreVal} - ${oppScoreVal}`,
    result: resTxt
  });
  localStorage.setItem(HISTORY_KEY, JSON.stringify(matchHistory.slice(-20)));
  renderHistory();

  // Notify parent Entrenagochy app if embedded
  const payload = {
    type: 'ENTRENAGOCHY_MATCH_RESULT',
    mode,
    result: resultCode,
    myScore: myScoreVal,
    oppScore: oppScoreVal,
    myName: state.teamInfo[myTeam].name,
    oppName: state.teamInfo[oppTeam].name,
    stats: state.stats
  };
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(payload, '*');
    }
    if (typeof window.onEntrenagochyMatchEnd === 'function') {
      window.onEntrenagochyMatchEnd(payload);
    }
  } catch {
    // ignore cross-origin check errors
  }

  // Populate summary modal
  const titleEl = document.getElementById('summary-title');
  const subEl = document.getElementById('summary-subtitle');
  if (resultCode === 'win') {
    titleEl.textContent = '¡VICTORIA EN EL 40×20!';
    subEl.textContent = 'Gran trabajo táctico en pista';
  } else if (resultCode === 'loss') {
    titleEl.textContent = 'DERROTA AJUSTADA';
    subEl.textContent = 'Ajusta la pizarra e inténtalo de nuevo';
  } else {
    titleEl.textContent = '¡TABLAS EN EL MARCADOR!';
    subEl.textContent = 'Partido muy disputado';
  }

  document.getElementById('sum-p1-name').textContent = state.teamInfo[myTeam].name;
  document.getElementById('sum-p1-score').textContent = myScoreVal;
  document.getElementById('sum-p2-name').textContent = state.teamInfo[oppTeam].name;
  document.getElementById('sum-p2-score').textContent = oppScoreVal;

  const myStats = state.stats?.[myTeam] || { shots: 0, passes: 0, steals: 0, saves: 0 };
  const oppStats = state.stats?.[oppTeam] || { shots: 0, passes: 0, steals: 0, saves: 0 };

  document.getElementById('summary-stats').innerHTML = `
    <div class="stats-val-l">${myStats.shots}</div><div class="stats-label">Tiros</div><div class="stats-val-r">${oppStats.shots}</div>
    <div class="stats-val-l">${myStats.passes}</div><div class="stats-label">Pases</div><div class="stats-val-r">${oppStats.passes}</div>
    <div class="stats-val-l">${myStats.steals}</div><div class="stats-label">Robos</div><div class="stats-val-r">${oppStats.steals}</div>
    <div class="stats-val-l">${myStats.saves}</div><div class="stats-label">Paradas</div><div class="stats-val-r">${oppStats.saves}</div>
  `;

  document.getElementById('btn-rematch').textContent = mode === 'online' ? 'Pedir revancha' : 'Revancha';
  controlsHint.classList.add('hidden');
  lobbyScreen.classList.add('hidden');
  summaryModal.classList.remove('hidden');
}

function updateHUD(state) {
  if (!state) return;

  const leftTeam = myTeam || 'p1';
  const rightTeam = leftTeam === 'p1' ? 'p2' : 'p1';
  const goalLimit = state.settings?.goalLimit || 3;

  document.getElementById('hud-p1-swatch').style.background = state.teamInfo[leftTeam].color;
  document.getElementById('hud-p1-name').textContent = state.teamInfo[leftTeam].name;
  document.getElementById('hud-p1-score').textContent = state.score[leftTeam];

  document.getElementById('hud-p2-swatch').style.background = state.teamInfo[rightTeam].color;
  document.getElementById('hud-p2-name').textContent = state.teamInfo[rightTeam].name;
  document.getElementById('hud-p2-score').textContent = state.score[rightTeam];

  const m = Math.floor(state.timeRemaining / 60);
  const s = Math.floor(state.timeRemaining % 60);
  document.getElementById('timer').textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;

  renderDots('dots1', state.score[leftTeam], goalLimit, state.teamInfo[leftTeam].color);
  renderDots('dots2', state.score[rightTeam], goalLimit, state.teamInfo[rightTeam].color);

  btnTactics.disabled = state.status !== 'playing';

  const statusEl = document.getElementById('status-msg');
  if (state.status === 'playing' && state.statusMsg && !state.isGoal) {
    statusEl.textContent = state.statusMsg;
    statusEl.classList.remove('hidden');
  } else {
    statusEl.classList.add('hidden');
  }
}

function renderDots(containerId, score, limit, color) {
  const el = document.getElementById(containerId);
  if (el.children.length !== limit) {
    el.innerHTML = Array.from({ length: limit }, () => '<div class="dot"></div>').join('');
  }
  for (let i = 0; i < limit; i++) {
    const dot = el.children[i];
    if (i < score) {
      dot.classList.add('active');
      dot.style.background = color;
    } else {
      dot.classList.remove('active');
      dot.style.background = '';
    }
  }
}

// Coordinate mirror when playing as p2 online (so your team ALWAYS attacks UP ↑!)
function rx(x) { return myTeam === 'p2' ? WORLD_W - x : x; }
function ry(y) { return myTeam === 'p2' ? WORLD_H - y : y; }

function getCanvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * WORLD_W;
  const y = ((e.clientY - rect.top) / rect.height) * WORLD_H;
  return { x: rx(x), y: ry(y) };
}

function emitAction(action) {
  if (mode === 'ai' && localEngine) {
    localEngine.handleAction(action, 'p1');
  } else if (mode === 'online' && p2pSession) {
    if (action.type === 'move' && action.target && action.playerId !== undefined) {
      optimisticTargets.set(action.playerId, {
        x: Math.max(32, Math.min(468, action.target.x)),
        y: Math.max(44, Math.min(856, action.target.y)),
        expiresAt: performance.now() + 340
      });
    }
    if (!p2pSession.serverHosted && p2pSession.isHost && localEngine) {
      localEngine.handleAction(action, 'p1');
    } else {
      sendPeerMessage({ type: 'action', action });
    }
  }
}

canvas.addEventListener('pointerdown', (e) => {
  if (!gameState || !myTeam || gameState.status !== 'playing' || gameState.isGoal) return;
  soundEngine.unlock();

  const pos = getCanvasPoint(e);
  // Find closest player from my team within generous touch radius
  let hitPlayer = null;
  let minD = 42;
  for (const p of gameState.players) {
    if (p.team !== myTeam) continue;
    const d = Math.hypot(p.x - pos.x, p.y - pos.y);
    if (d < minD) {
      minD = d;
      hitPlayer = p;
    }
  }

  if (hitPlayer) {
    selectedPlayerId = hitPlayer.id;
    drag = { active: true, pointerId: e.pointerId, st: pos, cur: pos };
    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(e.pointerId); } catch {}
    }
  } else if (selectedPlayerId !== null) {
    if (gameState.isOut && gameState.ballOwnerId === selectedPlayerId) return;
    emitAction({ type: 'move', playerId: selectedPlayerId, target: pos });
  }
});

window.addEventListener('pointermove', (e) => {
  if (drag.active && e.pointerId === drag.pointerId) {
    drag.cur = getCanvasPoint(e);
  }
});

function endDrag(e) {
  if (!drag.active || e.pointerId !== drag.pointerId) return;
  if (gameState && selectedPlayerId !== null && gameState.status === 'playing' && !gameState.isGoal) {
    const dx = drag.cur.x - drag.st.x;
    const dy = drag.cur.y - drag.st.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 20) {
      if (gameState.ballOwnerId === selectedPlayerId) {
        if (!(gameState.isOut && gameState.turnToKick !== myTeam)) {
          // Power scales smoothly with drag length (20px -> min 3.6, 150px -> max 10.6)
          const ratio = Math.min(1, (dist - 20) / 130);
          const speed = 3.6 + ratio * (10.6 - 3.6);
          const angle = Math.atan2(dy, dx);
          emitAction({
            type: 'shoot',
            playerId: selectedPlayerId,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed
          });
        }
      } else {
        const selected = gameState.players.find(p => p.id === selectedPlayerId);
        if (selected && !(gameState.isOut && gameState.ballOwnerId === selected.id)) {
          emitAction({
            type: 'move',
            playerId: selectedPlayerId,
            target: { x: selected.x + dx, y: selected.y + dy }
          });
        }
      }
    }
  }
  drag.active = false;
  drag.pointerId = null;
}

window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

// Render loop
function render(now) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, WORLD_W, WORLD_H);

  ctx.save();
  if (goalImpactTimer > 0) {
    const intensity = goalImpactTimer / 26;
    const sx = (Math.random() - 0.5) * 14 * intensity;
    const sy = (Math.random() - 0.5) * 14 * intensity;
    ctx.translate(WORLD_W / 2 + sx, WORLD_H / 2 + sy);
    ctx.scale(1 + 0.04 * intensity, 1 + 0.04 * intensity);
    ctx.translate(-WORLD_W / 2, -WORLD_H / 2);
    goalImpactTimer--;
  } else if (postShakeTimer > 0) {
    const sx = (Math.random() - 0.5) * 7;
    const sy = (Math.random() - 0.5) * 7;
    ctx.translate(sx, sy);
    postShakeTimer--;
  }

  drawCourt(ctx);

  const nowPerf = performance.now();
  const renderState = getInterpolatedRenderState(nowPerf);

  if (renderState) {
    const pulsePhase = now / 1000;

    // Draw waypoints for my moving players (including immediate 0ms optimistic target)
    for (const p of renderState.players) {
      const opt = p.team === myTeam ? optimisticTargets.get(p.id) : null;
      const effTarget = (opt && nowPerf <= opt.expiresAt) ? opt : p.target;
      if (p.team === myTeam && effTarget) {
        const tx = rx(effTarget.x);
        const ty = ry(effTarget.y);
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(rx(p.x), ry(p.y));
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(tx, ty, 4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.fill();
        ctx.restore();
      }
    }

    // Draw drag aim / move arrow
    if (drag.active && selectedPlayerId !== null) {
      const sel = renderState.players.find(p => p.id === selectedPlayerId);
      if (sel) {
        const isBallHolder = renderState.ballOwnerId === sel.id;
        const dx = drag.cur.x - drag.st.x;
        const dy = drag.cur.y - drag.st.y;
        const dist = Math.hypot(dx, dy);

        if (dist > 14) {
          const sx = rx(isBallHolder ? renderState.ball.x : sel.x);
          const sy = ry(isBallHolder ? renderState.ball.y : sel.y);
          const ex = rx((isBallHolder ? renderState.ball.x : sel.x) + dx);
          const ey = ry((isBallHolder ? renderState.ball.y : sel.y) + dy);

          if (isBallHolder) {
            const ratio = Math.min(1, Math.max(0, (dist - 20) / 130));
            const arrowColor = ratio > 0.68 ? '#E85D3F' : '#FACC15';
            drawArrowLine(ctx, sx, sy, ex, ey, { color: arrowColor, dashed: false, lineWidth: 4, headSize: 13 });

            const pct = Math.round(ratio * 100);
            ctx.save();
            ctx.fillStyle = '#1F242D';
            ctx.fillRect(ex - 20, ey - 24, 40, 17);
            ctx.strokeStyle = arrowColor;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(ex - 20, ey - 24, 40, 17);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = '800 10px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${pct}%`, ex, ey - 15.5);
            ctx.restore();
          } else {
            drawArrowLine(ctx, sx, sy, ex, ey, { color: 'rgba(255, 255, 255, 0.88)', dashed: true, lineWidth: 3, headSize: 11 });
          }
        }
      }
    }

    // Draw players
    for (const p of renderState.players) {
      drawPlayerToken(ctx, p, rx(p.x), ry(p.y), {
        isOwner: renderState.ballOwnerId === p.id,
        isSelected: selectedPlayerId === p.id,
        isMyTeam: p.team === myTeam,
        pulsePhase
      });

      if (renderState.isOut && renderState.ballOwnerId === p.id) {
        const px = rx(p.x);
        const py = ry(p.y);
        const secs = Math.max(1, Math.ceil(renderState.kickTimeRemaining));
        ctx.save();
        ctx.fillStyle = secs <= 2 ? '#EF4444' : '#FDE047';
        ctx.strokeStyle = '#1F242D';
        ctx.lineWidth = 3;
        ctx.font = '800 17px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.strokeText(`${secs}s`, px, py - 34);
        ctx.fillText(`${secs}s`, px, py - 34);
        ctx.restore();
      }
    }

    // Ball motion trail
    const bx = rx(renderState.ball.x);
    const by = ry(renderState.ball.y);
    const speed = Math.hypot(renderState.ball.vx || 0, renderState.ball.vy || 0);
    if (renderState.ballOwnerId === null && speed > 4.5) {
      ballTrail.push({ x: bx, y: by });
      if (ballTrail.length > 7) ballTrail.shift();
    } else if (ballTrail.length > 0) {
      ballTrail.shift();
    }

    for (let i = 0; i < ballTrail.length; i++) {
      const pt = ballTrail[i];
      const alpha = ((i + 1) / ballTrail.length) * 0.25;
      ctx.fillStyle = `rgba(250, 204, 21, ${alpha})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, BALL_RAD * ((i + 1) / ballTrail.length), 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw futsal ball
    const activeBallSkin = renderState.teamInfo?.[myTeam || 'p1']?.ballSkin || profile.ballSkin || 'ball_classic';
    drawStyledFutsalBall(ctx, bx, by, BALL_RAD, activeBallSkin, renderState.isOut);

    if (goalImpactTimer > 16) {
      const flashAlpha = ((goalImpactTimer - 16) / 10) * 0.35;
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha})`;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }
  }

  ctx.restore();
  requestAnimationFrame(render);
}

function resize() {
  const container = document.querySelector('.view-container');
  const rect = container.getBoundingClientRect();
  const availW = Math.max(120, rect.width - 20);
  const availH = Math.max(200, rect.height - 20);
  const scale = Math.min(availW / WORLD_W, availH / WORLD_H);
  const w = Math.floor(WORLD_W * scale);
  const h = Math.floor(WORLD_H * scale);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = WORLD_W * dpr;
  canvas.height = WORLD_H * dpr;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  courtFrame.style.width = `${w + 5}px`;
  courtFrame.style.height = `${h + 5}px`;
}

window.addEventListener('resize', resize);
initProfileUI();
refreshOnlineWagerUI();
renderHistory();
resize();
requestAnimationFrame(render);

const initialRoomParam = params.get('room');
if (initialRoomParam) {
  void joinOnlineRoomByCode(initialRoomParam);
}
