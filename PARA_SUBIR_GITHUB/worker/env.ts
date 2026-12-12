export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  MATCH_ROOMS: DurableObjectNamespace;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
  DEV_EXPORT_PASSWORD?: string;
}

let schemaReadyPromise: Promise<void> | null = null;

export function ensureSchema(db: D1Database): Promise<void> {
  if (!schemaReadyPromise) {
    schemaReadyPromise = db
      .batch([
        db.prepare(
          `CREATE TABLE IF NOT EXISTS push_subscriptions (
            id TEXT PRIMARY KEY,
            endpoint TEXT UNIQUE NOT NULL,
            subscription_json TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            last_active_at INTEGER NOT NULL,
            last_notified_at INTEGER,
            last_mvp_notified_week TEXT,
            user_agent TEXT
          )`
        ),
        db.prepare(
          `CREATE TABLE IF NOT EXISTS mvp_ballots (
            week_id TEXT NOT NULL,
            voter_key TEXT NOT NULL,
            week_label TEXT NOT NULL,
            voter_name TEXT NOT NULL,
            submitted_at INTEGER NOT NULL,
            answers_json TEXT NOT NULL,
            PRIMARY KEY (week_id, voter_key)
          )`
        ),
        db.prepare(
          `CREATE TABLE IF NOT EXISTS telemetry_users (
            user_key TEXT PRIMARY KEY,
            display_name TEXT NOT NULL,
            is_named INTEGER NOT NULL DEFAULT 0,
            first_seen_at INTEGER NOT NULL,
            first_seen_madrid TEXT NOT NULL,
            last_seen_at INTEGER NOT NULL,
            last_seen_madrid TEXT NOT NULL,
            sessions_count INTEGER NOT NULL DEFAULT 1,
            device_ids_json TEXT NOT NULL,
            user_agents_json TEXT NOT NULL,
            last_event_type TEXT NOT NULL,
            stats_json TEXT
          )`
        ),
        db.prepare(
          `CREATE TABLE IF NOT EXISTS telemetry_logs (
            id TEXT PRIMARY KEY,
            timestamp INTEGER NOT NULL,
            iso_madrid TEXT NOT NULL,
            type TEXT NOT NULL,
            user_key TEXT NOT NULL,
            display_name TEXT NOT NULL,
            device_id TEXT NOT NULL,
            user_agent TEXT,
            detail_json TEXT
          )`
        ),
        db.prepare(
          `CREATE INDEX IF NOT EXISTS idx_telemetry_logs_ts ON telemetry_logs (timestamp DESC)`
        ),
        db.prepare(
          `CREATE TABLE IF NOT EXISTS player_saves (
            user_key TEXT PRIMARY KEY,
            display_name TEXT NOT NULL,
            schema_version INTEGER NOT NULL DEFAULT 1,
            level INTEGER NOT NULL DEFAULT 1,
            money INTEGER NOT NULL DEFAULT 15,
            total_xp INTEGER NOT NULL DEFAULT 0,
            save_json TEXT NOT NULL,
            device_id TEXT,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
          )`
        ),
        db.prepare(
          `CREATE TABLE IF NOT EXISTS match_rooms (
            code TEXT PRIMARY KEY,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            host_json TEXT NOT NULL,
            guest_json TEXT
          )`
        ),
      ])
      .then(() => undefined)
      .catch((err) => {
        schemaReadyPromise = null;
        throw err;
      });
  }
  return schemaReadyPromise;
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function timingSafeEqualAscii(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
