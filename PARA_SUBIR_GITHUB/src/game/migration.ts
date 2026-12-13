import { SavedGameBundle } from './persistence';

export const CLOUDFLARE_APP_URL =
  ((import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_CLOUDFLARE_URL || '').trim() ||
  'https://entrenagochy.ismcer.workers.dev/';

const QUIZ_DECK_STORAGE_KEY = 'entrenagochy_quiz_deck_v1';
const MIGRATION_PREFIX = 'EG1:';

export interface MigrationPayloadV1 {
  v: 1;
  exportedAt: number;
  username: string;
  save: SavedGameBundle;
  quizDeck?: unknown;
}

function encodeUtf8Base64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    const chunk = bytes.subarray(i, i + 0x8000);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function readLocalQuizDeck(): unknown {
  try {
    const raw = window.localStorage.getItem(QUIZ_DECK_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function buildMigrationToken(
  username: string,
  bundle: SavedGameBundle
): string {
  const payload: MigrationPayloadV1 = {
    v: 1,
    exportedAt: Date.now(),
    username: username.trim().slice(0, 28),
    save: {
      ...bundle,
      pet: {
        ...bundle.pet,
        lastSavedAt: Date.now(),
      },
      alerts: bundle.alerts.slice(0, 10),
    },
    quizDeck: readLocalQuizDeck() ?? undefined,
  };
  return `${MIGRATION_PREFIX}${encodeUtf8Base64Url(JSON.stringify(payload))}`;
}

export function buildCloudflareMigrationUrl(
  username: string,
  bundle: SavedGameBundle
): string {
  const token = buildMigrationToken(username, bundle);
  const baseUrl = CLOUDFLARE_APP_URL.endsWith('/')
    ? CLOUDFLARE_APP_URL
    : `${CLOUDFLARE_APP_URL}/`;
  return `${baseUrl}#import=${token}`;
}
