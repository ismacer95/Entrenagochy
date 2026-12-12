import {
  BALL_SKINS,
  BASE_FUN_DRAIN_PER_SEC,
  BASE_HUNGER_DRAIN_PER_SEC,
  CHARACTER_CATALOG,
  DEFAULT_OWNED_ITEMS,
  getEnergyDrainMultiplierFromFun,
  INITIAL_PET_STATE,
  SHOP_ITEMS,
} from './constants';
import {
  AlertItem,
  BallSkinId,
  CharacterId,
  FaceAccessoryId,
  HeadAccessoryId,
  PetState,
  SimSpeed,
} from './types';

const STORAGE_KEY = 'entrenagochy_save_v2';
const QUIZ_DECK_STORAGE_KEY = 'entrenagochy_quiz_deck_v1';
const SAVE_SCHEMA_VERSION = 1;

const VALID_CHARACTER_IDS = new Set<string>(CHARACTER_CATALOG.map((c) => c.id));
const VALID_HEAD_IDS = new Set<string>(
  SHOP_ITEMS.filter((i) => i.category === 'head').map((i) => i.id)
);
const VALID_FACE_IDS = new Set<string>(
  SHOP_ITEMS.filter((i) => i.category === 'face').map((i) => i.id)
);
const VALID_BALL_IDS = new Set<string>(Object.keys(BALL_SKINS));

export interface SavedGameBundle {
  pet: PetState;
  alerts: AlertItem[];
  browserNotifsEnabled: boolean;
  soundAlertsEnabled: boolean;
  simSpeed: SimSpeed;
}

export interface CloudSaveFetchResult {
  ok: boolean;
  found: boolean;
  updatedAt?: number;
  bundle?: SavedGameBundle;
  quizDeck?: unknown;
}

export interface CloudSavePushResult {
  ok: boolean;
  preservedExisting?: boolean;
  updatedAt?: number;
  restoredBundle?: SavedGameBundle;
  restoredQuizDeck?: unknown;
}

export function hasMeaningfulProgress(pet: PetState): boolean {
  return (
    pet.aliveSec > 2 ||
    pet.level > 1 ||
    pet.totalXp > 0 ||
    pet.money !== 15 ||
    pet.mealsFed > 0 ||
    pet.petsGiven > 0 ||
    pet.questionsRight > 0 ||
    pet.questionsWrong > 0 ||
    pet.bestHeaders > 0 ||
    pet.playsCompleted > 0 ||
    pet.pranksPulled > 0 ||
    pet.ownedItems.length > DEFAULT_OWNED_ITEMS.length
  );
}

export function sanitizeSavedGameBundle(raw: unknown): SavedGameBundle | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = raw as Partial<SavedGameBundle>;
  if (!parsed.pet || typeof parsed.pet.level !== 'number') {
    return null;
  }

  const base = INITIAL_PET_STATE();
  const rawOwned = Array.isArray(parsed.pet.ownedItems)
    ? parsed.pet.ownedItems.filter((id): id is string => typeof id === 'string')
    : [];
  const ownedItems = Array.from(new Set([...DEFAULT_OWNED_ITEMS, ...rawOwned]));

  const equippedCharacter: CharacterId =
    typeof parsed.pet.equippedCharacter === 'string' &&
    VALID_CHARACTER_IDS.has(parsed.pet.equippedCharacter) &&
    ownedItems.includes(parsed.pet.equippedCharacter)
      ? (parsed.pet.equippedCharacter as CharacterId)
      : 'char_mister';

  const equippedHead: HeadAccessoryId =
    typeof parsed.pet.equippedHead === 'string' &&
    VALID_HEAD_IDS.has(parsed.pet.equippedHead) &&
    ownedItems.includes(parsed.pet.equippedHead)
      ? (parsed.pet.equippedHead as HeadAccessoryId)
      : 'head_none';

  const equippedFace: FaceAccessoryId =
    typeof parsed.pet.equippedFace === 'string' &&
    VALID_FACE_IDS.has(parsed.pet.equippedFace) &&
    ownedItems.includes(parsed.pet.equippedFace)
      ? (parsed.pet.equippedFace as FaceAccessoryId)
      : 'face_none';

  const equippedBall: BallSkinId =
    typeof parsed.pet.equippedBall === 'string' &&
    VALID_BALL_IDS.has(parsed.pet.equippedBall) &&
    ownedItems.includes(parsed.pet.equippedBall)
      ? (parsed.pet.equippedBall as BallSkinId)
      : 'ball_classic';

  const rawFun = parsed.pet.fun;
  const loadedFun =
    typeof rawFun === 'number' && Number.isFinite(rawFun)
      ? Math.max(0, Math.min(100, rawFun))
      : base.fun;

  const pet: PetState = {
    ...base,
    ...parsed.pet,
    hunger: Math.max(0, Math.min(100, Number(parsed.pet.hunger) || 0)),
    fun: loadedFun,
    anger: Math.max(0, Math.min(100, Number(parsed.pet.anger) || 0)),
    money: Math.max(0, Math.floor(Number(parsed.pet.money) || 0)),
    level: Math.max(1, Math.floor(Number(parsed.pet.level) || 1)),
    xp: Math.max(0, Number(parsed.pet.xp) || 0),
    totalXp: Math.max(0, Number(parsed.pet.totalXp) || 0),
    playsCompleted: Math.max(0, Math.floor(Number(parsed.pet.playsCompleted) || 0)),
    ownedItems,
    equippedCharacter,
    equippedHead,
    equippedFace,
    equippedBall,
  };

  if (pet.hunger > 0 && pet.lastSavedAt) {
    const elapsedSec = Math.max(0, (Date.now() - pet.lastSavedAt) / 1000);
    if (elapsedSec > 10) {
      const prevFun = pet.fun;
      const offlineFunDrain = elapsedSec * BASE_FUN_DRAIN_PER_SEC;
      pet.fun = Math.max(0, pet.fun - offlineFunDrain);
      const avgFun = (prevFun + pet.fun) / 2;
      const funMultiplier = getEnergyDrainMultiplierFromFun(avgFun);
      const offlineDrain = Math.min(
        88,
        elapsedSec * BASE_HUNGER_DRAIN_PER_SEC * funMultiplier
      );
      pet.hunger = Math.max(12, pet.hunger - offlineDrain);
      pet.anger = Math.max(0, pet.anger - elapsedSec * 0.5);
    }
  }

  return {
    pet,
    alerts: Array.isArray(parsed.alerts) ? parsed.alerts.slice(0, 25) : [],
    browserNotifsEnabled: Boolean(parsed.browserNotifsEnabled),
    soundAlertsEnabled:
      parsed.soundAlertsEnabled === undefined
        ? true
        : Boolean(parsed.soundAlertsEnabled),
    simSpeed: parsed.simSpeed === 3 ? 3 : 1,
  };
}

export function loadSavedGame(): SavedGameBundle | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return sanitizeSavedGameBundle(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveGameBundle(bundle: SavedGameBundle): void {
  try {
    const payload: SavedGameBundle = {
      ...bundle,
      pet: {
        ...bundle.pet,
        lastSavedAt: Date.now(),
      },
      alerts: bundle.alerts.slice(0, 25),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors in sandboxed iframes
  }
}

export function clearSavedGame(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

function readLocalQuizDeck(): unknown {
  try {
    const raw = window.localStorage.getItem(QUIZ_DECK_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function restoreLocalQuizDeck(deck: unknown): void {
  if (!deck || typeof deck !== 'object') return;
  try {
    window.localStorage.setItem(QUIZ_DECK_STORAGE_KEY, JSON.stringify(deck));
  } catch {
    // Ignore storage errors
  }
}

export function shouldPreferCloudSave(
  local: SavedGameBundle | null,
  cloud: SavedGameBundle,
  cloudUpdatedAt: number,
  options?: { isIdentityChange?: boolean }
): boolean {
  const cloudHasProgress = hasMeaningfulProgress(cloud.pet);
  const localHasProgress = Boolean(local && hasMeaningfulProgress(local.pet));

  if (!localHasProgress) {
    return cloudHasProgress;
  }
  if (!cloudHasProgress) {
    return false;
  }
  if (options?.isIdentityChange) {
    return true;
  }

  const localSavedAt = local?.pet.lastSavedAt || 0;
  if (cloudUpdatedAt > localSavedAt + 2000) {
    return true;
  }
  if (localSavedAt === 0 && cloud.pet.totalXp > (local?.pet.totalXp || 0)) {
    return true;
  }
  return false;
}

export async function fetchCloudSave(
  username: string
): Promise<CloudSaveFetchResult> {
  const trimmed = username.trim();
  if (trimmed.length < 2) {
    return { ok: false, found: false };
  }

  try {
    const res = await fetch(
      `/api/player-save?user=${encodeURIComponent(trimmed)}`,
      { cache: 'no-store' }
    );
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      return { ok: false, found: false };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      found?: boolean;
      updatedAt?: number;
      save?: Record<string, unknown>;
    };
    if (!data?.ok) {
      return { ok: false, found: false };
    }
    if (!data.found || !data.save) {
      return { ok: true, found: false };
    }

    const bundle = sanitizeSavedGameBundle(data.save);
    if (!bundle) {
      return { ok: true, found: false };
    }

    return {
      ok: true,
      found: true,
      updatedAt: data.updatedAt,
      bundle,
      quizDeck: data.save.quizDeck ?? null,
    };
  } catch {
    return { ok: false, found: false };
  }
}

export async function pushCloudSave(
  username: string,
  bundle: SavedGameBundle,
  options?: {
    deviceId?: string;
    forceReset?: boolean;
    keepalive?: boolean;
  }
): Promise<CloudSavePushResult> {
  const trimmed = username.trim();
  if (trimmed.length < 2) {
    return { ok: false };
  }

  try {
    const savePayload = {
      ...bundle,
      pet: {
        ...bundle.pet,
        lastSavedAt: Date.now(),
      },
      alerts: bundle.alerts.slice(0, 25),
      quizDeck: readLocalQuizDeck(),
    };

    const res = await fetch('/api/player-save', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      keepalive: Boolean(options?.keepalive),
      body: JSON.stringify({
        username: trimmed,
        deviceId: options?.deviceId,
        schemaVersion: SAVE_SCHEMA_VERSION,
        forceReset: Boolean(options?.forceReset),
        save: savePayload,
      }),
    });

    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      return { ok: false };
    }

    const data = (await res.json()) as {
      ok?: boolean;
      preservedExisting?: boolean;
      updatedAt?: number;
      save?: Record<string, unknown>;
    };
    if (!data?.ok) {
      return { ok: false };
    }

    const restoredBundle =
      data.preservedExisting && data.save
        ? sanitizeSavedGameBundle(data.save) ?? undefined
        : undefined;

    return {
      ok: true,
      preservedExisting: Boolean(data.preservedExisting),
      updatedAt: data.updatedAt,
      restoredBundle,
      restoredQuizDeck: data.save?.quizDeck ?? undefined,
    };
  } catch {
    return { ok: false };
  }
}
