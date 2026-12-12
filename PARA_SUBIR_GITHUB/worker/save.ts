import { ensureSchema, jsonResponse } from './env';
import { normalizeVoterKey } from './mvp';

const SAVE_SCHEMA_VERSION = 1;
const MAX_SAVE_JSON_CHARS = 120_000;

interface PlayerSaveDbRow {
  user_key: string;
  display_name: string;
  schema_version: number;
  level: number;
  money: number;
  total_xp: number;
  save_json: string;
  device_id: string | null;
  created_at: number;
  updated_at: number;
}

function hasMeaningfulPetProgress(pet: Record<string, unknown>): boolean {
  const level = Number(pet.level) || 1;
  const totalXp = Number(pet.totalXp) || 0;
  const money = Number(pet.money);
  const mealsFed = Number(pet.mealsFed) || 0;
  const petsGiven = Number(pet.petsGiven) || 0;
  const questionsRight = Number(pet.questionsRight) || 0;
  const questionsWrong = Number(pet.questionsWrong) || 0;
  const bestHeaders = Number(pet.bestHeaders) || 0;
  const playsCompleted = Number(pet.playsCompleted) || 0;
  const pranksPulled = Number(pet.pranksPulled) || 0;
  const aliveSec = Number(pet.aliveSec) || 0;
  const ownedCount = Array.isArray(pet.ownedItems) ? pet.ownedItems.length : 0;

  return (
    level > 1 ||
    totalXp > 0 ||
    (Number.isFinite(money) && money !== 15) ||
    mealsFed > 0 ||
    petsGiven > 0 ||
    questionsRight > 0 ||
    questionsWrong > 0 ||
    bestHeaders > 0 ||
    playsCompleted > 0 ||
    pranksPulled > 0 ||
    ownedCount > 3 ||
    aliveSec > 5
  );
}

function safeParseSaveJson(raw: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export async function handlePlayerSave(
  req: Request,
  db: D1Database
): Promise<Response> {
  if (req.method === 'GET') {
    const url = new URL(req.url);
    const rawUser = (url.searchParams.get('user') || '').trim().slice(0, 28);
    const userKey = normalizeVoterKey(rawUser);
    if (!userKey) {
      return jsonResponse({ ok: false, error: 'Usuario inválido.' }, 400);
    }

    try {
      await ensureSchema(db);
      const row = await db
        .prepare(
          `SELECT user_key, display_name, schema_version, level, money, total_xp,
                  save_json, device_id, created_at, updated_at
           FROM player_saves WHERE user_key = ?`
        )
        .bind(userKey)
        .first<PlayerSaveDbRow>();

      if (!row) {
        return jsonResponse({ ok: true, found: false, userKey });
      }

      const save = safeParseSaveJson(row.save_json);
      if (!save) {
        return jsonResponse({ ok: true, found: false, userKey });
      }

      return jsonResponse({
        ok: true,
        found: true,
        userKey: row.user_key,
        displayName: row.display_name,
        schemaVersion: row.schema_version,
        updatedAt: row.updated_at,
        save,
      });
    } catch (err) {
      return jsonResponse(
        {
          ok: false,
          error: 'No se pudo cargar el progreso desde Cloudflare D1.',
          detail: err instanceof Error ? err.message : String(err),
        },
        500
      );
    }
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let body: {
    username?: string;
    deviceId?: string;
    schemaVersion?: number;
    forceReset?: boolean;
    save?: {
      pet?: Record<string, unknown>;
      [key: string]: unknown;
    };
  };

  try {
    body = (await req.json()) as typeof body;
  } catch {
    return jsonResponse({ ok: false, error: 'JSON inválido.' }, 400);
  }

  const rawName = (body?.username || '').trim().slice(0, 28);
  const userKey = normalizeVoterKey(rawName);
  if (rawName.length < 2 || !userKey) {
    return jsonResponse(
      { ok: false, error: 'Nombre de usuario inválido.' },
      400
    );
  }

  const save = body?.save;
  const pet = save?.pet;
  if (!save || !pet || typeof pet !== 'object' || typeof pet.level !== 'number') {
    return jsonResponse(
      { ok: false, error: 'Datos de partida inválidos.' },
      400
    );
  }

  const serializedSave = JSON.stringify(save);
  if (serializedSave.length > MAX_SAVE_JSON_CHARS) {
    return jsonResponse(
      { ok: false, error: 'El guardado excede el tamaño permitido.' },
      413
    );
  }

  const level = Math.max(1, Math.floor(Number(pet.level) || 1));
  const money = Math.max(0, Math.floor(Number(pet.money) || 0));
  const totalXp = Math.max(0, Math.floor(Number(pet.totalXp) || 0));
  const schemaVersion =
    typeof body.schemaVersion === 'number' && body.schemaVersion > 0
      ? Math.floor(body.schemaVersion)
      : SAVE_SCHEMA_VERSION;
  const deviceId =
    typeof body.deviceId === 'string'
      ? body.deviceId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48)
      : null;

  try {
    await ensureSchema(db);
    const existing = await db
      .prepare(
        `SELECT user_key, display_name, schema_version, level, money, total_xp,
                save_json, device_id, created_at, updated_at
         FROM player_saves WHERE user_key = ?`
      )
      .bind(userKey)
      .first<PlayerSaveDbRow>();

    const incomingHasProgress = hasMeaningfulPetProgress(pet);
    if (existing && !body.forceReset && !incomingHasProgress) {
      const existingSave = safeParseSaveJson(existing.save_json);
      const existingPet =
        existingSave?.pet && typeof existingSave.pet === 'object'
          ? (existingSave.pet as Record<string, unknown>)
          : null;
      if (existingPet && hasMeaningfulPetProgress(existingPet)) {
        return jsonResponse({
          ok: true,
          preservedExisting: true,
          userKey: existing.user_key,
          displayName: existing.display_name,
          schemaVersion: existing.schema_version,
          updatedAt: existing.updated_at,
          save: existingSave,
        });
      }
    }

    const now = Date.now();
    await db
      .prepare(
        `INSERT INTO player_saves (
           user_key, display_name, schema_version, level, money, total_xp,
           save_json, device_id, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_key) DO UPDATE SET
           display_name = excluded.display_name,
           schema_version = excluded.schema_version,
           level = excluded.level,
           money = excluded.money,
           total_xp = excluded.total_xp,
           save_json = excluded.save_json,
           device_id = COALESCE(excluded.device_id, player_saves.device_id),
           updated_at = excluded.updated_at`
      )
      .bind(
        userKey,
        rawName,
        schemaVersion,
        level,
        money,
        totalXp,
        serializedSave,
        deviceId,
        now,
        now
      )
      .run();

    return jsonResponse({
      ok: true,
      preservedExisting: false,
      userKey,
      displayName: rawName,
      schemaVersion,
      updatedAt: now,
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: 'No se pudo guardar el progreso en Cloudflare D1.',
        detail: err instanceof Error ? err.message : String(err),
      },
      500
    );
  }
}
