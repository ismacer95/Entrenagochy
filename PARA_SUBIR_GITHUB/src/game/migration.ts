import {
  sanitizeSavedGameBundle,
  SavedGameBundle,
} from './persistence';

const MIGRATION_PREFIX = 'EG1:';
const QUIZ_DECK_STORAGE_KEY = 'entrenagochy_quiz_deck_v1';

export interface MigrationPayloadV1 {
  v: 1;
  exportedAt: number;
  username: string;
  save: SavedGameBundle;
  quizDeck?: unknown;
}

export type ParseMigrationResult =
  | {
      ok: true;
      data: MigrationPayloadV1;
    }
  | {
      ok: false;
      error: string;
    };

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

function decodeUtf8Base64Url(b64url: string): string {
  const cleaned = b64url.trim().replace(/-/g, '+').replace(/_/g, '/');
  const padded = cleaned + '='.repeat((4 - (cleaned.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function extractTokenFromInput(rawInput: string): string {
  let trimmed = rawInput.trim();
  if (!trimmed) return '';

  // Allow pasting a full migration URL directly into the code box
  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('#import=') || trimmed.includes('?import=')) {
    const hashIdx = trimmed.indexOf('#import=');
    if (hashIdx >= 0) {
      trimmed = trimmed.slice(hashIdx + '#import='.length);
    } else {
      const queryIdx = trimmed.indexOf('import=');
      if (queryIdx >= 0) {
        trimmed = trimmed.slice(queryIdx + 'import='.length).split('&')[0];
      }
    }
    try {
      trimmed = decodeURIComponent(trimmed);
    } catch {
      // keep raw
    }
  }

  return trimmed.trim();
}

export function parseMigrationToken(rawInput: string): ParseMigrationResult {
  const token = extractTokenFromInput(rawInput);
  if (!token) {
    return {
      ok: false,
      error: 'Pega el código o enlace de migración generado en Netlify.',
    };
  }

  const body = token.startsWith(MIGRATION_PREFIX)
    ? token.slice(MIGRATION_PREFIX.length).trim()
    : token;

  let jsonText = '';
  try {
    jsonText = body.startsWith('{') ? body : decodeUtf8Base64Url(body);
  } catch {
    return {
      ok: false,
      error: 'El código de migración no es válido o está incompleto.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      error: 'No se pudo leer la partida del código de migración.',
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Formato de partida inválido.' };
  }

  const obj = parsed as Record<string, unknown>;
  const rawSave = obj.save && typeof obj.save === 'object' ? obj.save : obj;
  const sanitized = sanitizeSavedGameBundle(rawSave);
  if (!sanitized) {
    return {
      ok: false,
      error: 'El código no contiene una partida válida de Entrenagochy.',
    };
  }

  const username =
    typeof obj.username === 'string' ? obj.username.trim().slice(0, 28) : '';
  const exportedAt =
    typeof obj.exportedAt === 'number' && Number.isFinite(obj.exportedAt)
      ? obj.exportedAt
      : Date.now();

  return {
    ok: true,
    data: {
      v: 1,
      exportedAt,
      username,
      save: sanitized,
      quizDeck: obj.quizDeck ?? undefined,
    },
  };
}

let cachedUrlMigration: ParseMigrationResult | null | undefined;

export function consumeMigrationFromWindowUrl(): ParseMigrationResult | null {
  if (cachedUrlMigration !== undefined) {
    return cachedUrlMigration;
  }

  try {
    const url = new URL(window.location.href);
    let rawToken = '';

    if (url.hash && url.hash.includes('import=')) {
      const hashBody = url.hash.startsWith('#') ? url.hash.slice(1) : url.hash;
      const params = new URLSearchParams(hashBody);
      rawToken = params.get('import') || '';
      if (rawToken) {
        params.delete('import');
        const nextHash = params.toString();
        url.hash = nextHash ? `#${nextHash}` : '';
      }
    }

    if (!rawToken && url.searchParams.has('import')) {
      rawToken = url.searchParams.get('import') || '';
      url.searchParams.delete('import');
    }

    if (!rawToken) {
      cachedUrlMigration = null;
      return null;
    }

    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    cachedUrlMigration = parseMigrationToken(rawToken);
    return cachedUrlMigration;
  } catch {
    cachedUrlMigration = null;
    return null;
  }
}

export function buildBackupMigrationToken(
  username: string,
  bundle: SavedGameBundle
): string {
  let quizDeck: unknown = undefined;
  try {
    const raw = window.localStorage.getItem(QUIZ_DECK_STORAGE_KEY);
    if (raw) quizDeck = JSON.parse(raw);
  } catch {
    // ignore
  }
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
    quizDeck,
  };
  return `${MIGRATION_PREFIX}${encodeUtf8Base64Url(JSON.stringify(payload))}`;
}
