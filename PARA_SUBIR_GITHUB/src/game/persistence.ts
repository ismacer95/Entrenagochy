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

export function loadSavedGame(): SavedGameBundle | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedGameBundle>;
    if (!parsed || !parsed.pet || typeof parsed.pet.level !== 'number') {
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
        const offlineFunDrain = Math.min(82, elapsedSec * BASE_FUN_DRAIN_PER_SEC);
        pet.fun = Math.max(10, pet.fun - offlineFunDrain);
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
