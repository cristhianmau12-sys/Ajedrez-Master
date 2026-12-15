import "server-only";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readdirSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";

/**
 * Base de datos SQLite local (módulo integrado `node:sqlite`, sin dependencias nativas).
 * Ubicación: CHESS_DATA_DIR o ./data. Contiene todo tu progreso.
 */
export const DATA_DIR = process.env.CHESS_DATA_DIR || join(process.cwd(), "data");
export const DB_PATH = join(DATA_DIR, "chess-master.db");
export const BACKUP_DIR = join(DATA_DIR, "backups");

const MIGRATIONS: string[] = [
  `
  CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL);
  CREATE TABLE games (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at INTEGER NOT NULL,
    ended_at INTEGER,
    mode TEXT NOT NULL CHECK (mode IN ('learning','competitive','imported')),
    player_color TEXT NOT NULL CHECK (player_color IN ('w','b')),
    opponent TEXT NOT NULL,
    opponent_elo INTEGER,
    result TEXT NOT NULL DEFAULT '*',
    termination TEXT,
    start_fen TEXT,
    moves_json TEXT NOT NULL DEFAULT '[]',
    pgn TEXT NOT NULL DEFAULT '',
    duration_sec INTEGER NOT NULL DEFAULT 0,
    opening_eco TEXT,
    opening_name TEXT,
    accuracy REAL,
    analysis_json TEXT,
    hints_used INTEGER NOT NULL DEFAULT 0,
    takebacks INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX games_created ON games(created_at);
  CREATE TABLE mistakes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
    ply INTEGER NOT NULL,
    fen TEXT NOT NULL,
    played_san TEXT NOT NULL,
    best_san TEXT,
    classification TEXT NOT NULL,
    win_drop REAL NOT NULL,
    phase TEXT NOT NULL,
    categories TEXT NOT NULL,
    motifs TEXT NOT NULL,
    missed INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    UNIQUE(game_id, ply)
  );
  CREATE TABLE exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source TEXT NOT NULL,
    source_ref TEXT,
    fen TEXT NOT NULL,
    solution_json TEXT NOT NULL,
    themes TEXT NOT NULL DEFAULT '[]',
    category TEXT NOT NULL,
    difficulty INTEGER NOT NULL DEFAULT 1,
    prompt TEXT,
    explanation TEXT,
    created_at INTEGER NOT NULL,
    srs_due INTEGER NOT NULL,
    srs_interval REAL NOT NULL DEFAULT 0,
    srs_ease REAL NOT NULL DEFAULT 2.5,
    srs_reps INTEGER NOT NULL DEFAULT 0,
    attempts INTEGER NOT NULL DEFAULT 0,
    successes INTEGER NOT NULL DEFAULT 0,
    UNIQUE(source, source_ref)
  );
  CREATE TABLE attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exercise_id INTEGER REFERENCES exercises(id) ON DELETE SET NULL,
    lesson_id TEXT,
    at INTEGER NOT NULL,
    success INTEGER NOT NULL,
    time_ms INTEGER NOT NULL DEFAULT 0,
    hints INTEGER NOT NULL DEFAULT 0,
    category TEXT
  );
  CREATE TABLE lesson_progress (
    lesson_id TEXT PRIMARY KEY,
    status TEXT NOT NULL,
    best_score REAL NOT NULL DEFAULT 0,
    attempts INTEGER NOT NULL DEFAULT 0,
    mastered_at INTEGER,
    srs_due INTEGER,
    srs_interval REAL NOT NULL DEFAULT 0,
    srs_ease REAL NOT NULL DEFAULT 2.5,
    srs_reps INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE training_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    started_at INTEGER NOT NULL,
    ended_at INTEGER,
    plan_json TEXT NOT NULL,
    results_json TEXT
  );
  CREATE TABLE activity (day TEXT PRIMARY KEY, seconds INTEGER NOT NULL DEFAULT 0);
  `,
];

let db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (db) return db;
  mkdirSync(DATA_DIR, { recursive: true });
  const d = new DatabaseSync(DB_PATH);
  d.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  migrate(d);
  db = d;
  autoBackup(d);
  return d;
}

function migrate(d: DatabaseSync) {
  const row = d.prepare("PRAGMA user_version").get() as { user_version: number };
  let v = row.user_version;
  while (v < MIGRATIONS.length) {
    d.exec("BEGIN");
    try {
      d.exec(MIGRATIONS[v]);
      v++;
      d.exec(`PRAGMA user_version = ${v}`);
      d.exec("COMMIT");
    } catch (e) {
      d.exec("ROLLBACK");
      throw e;
    }
  }
}

/** Copia de seguridad diaria automática (se conservan las 14 más recientes). */
function autoBackup(d: DatabaseSync) {
  try {
    mkdirSync(BACKUP_DIR, { recursive: true });
    const day = new Date().toISOString().slice(0, 10);
    const target = join(BACKUP_DIR, `chess-master-${day}.db`);
    if (!existsSync(target)) {
      d.exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
      const files = readdirSync(BACKUP_DIR).filter((f) => f.startsWith("chess-master-")).sort();
      for (const f of files.slice(0, Math.max(0, files.length - 14))) rmSync(join(BACKUP_DIR, f));
    }
  } catch (e) {
    console.error("No se pudo crear la copia de seguridad automática", e);
  }
}

export function listBackups(): string[] {
  if (!existsSync(BACKUP_DIR)) return [];
  return readdirSync(BACKUP_DIR).filter((f) => f.endsWith(".db")).sort().reverse();
}

export function tx<T>(fn: () => T): T {
  const d = getDb();
  d.exec("BEGIN");
  try {
    const r = fn();
    d.exec("COMMIT");
    return r;
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}

export function getSetting<T>(key: string): T | null {
  const row = getDb().prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined;
  return row ? (JSON.parse(row.value) as T) : null;
}

export function setSetting(key: string, value: unknown) {
  getDb()
    .prepare("INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(key, JSON.stringify(value));
}
