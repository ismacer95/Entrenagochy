CREATE TABLE IF NOT EXISTS push_subscriptions (
  id TEXT PRIMARY KEY,
  endpoint TEXT UNIQUE NOT NULL,
  subscription_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_active_at INTEGER NOT NULL,
  last_notified_at INTEGER,
  last_mvp_notified_week TEXT,
  user_agent TEXT
);

CREATE TABLE IF NOT EXISTS mvp_ballots (
  week_id TEXT NOT NULL,
  voter_key TEXT NOT NULL,
  week_label TEXT NOT NULL,
  voter_name TEXT NOT NULL,
  submitted_at INTEGER NOT NULL,
  answers_json TEXT NOT NULL,
  PRIMARY KEY (week_id, voter_key)
);

CREATE TABLE IF NOT EXISTS telemetry_users (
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
);

CREATE TABLE IF NOT EXISTS telemetry_logs (
  id TEXT PRIMARY KEY,
  timestamp INTEGER NOT NULL,
  iso_madrid TEXT NOT NULL,
  type TEXT NOT NULL,
  user_key TEXT NOT NULL,
  display_name TEXT NOT NULL,
  device_id TEXT NOT NULL,
  user_agent TEXT,
  detail_json TEXT
);

CREATE INDEX IF NOT EXISTS idx_telemetry_logs_ts ON telemetry_logs (timestamp DESC);

CREATE TABLE IF NOT EXISTS player_saves (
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
);

CREATE TABLE IF NOT EXISTS match_rooms (
  code TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  host_json TEXT NOT NULL,
  guest_json TEXT
);
