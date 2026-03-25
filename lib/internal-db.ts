import { existsSync, mkdirSync, readdirSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import Database from 'better-sqlite3';

const DEFAULT_DB_PATH = join(process.cwd(), 'data', 'internal.db');
const MIGRATIONS_DIR = join(process.cwd(), 'db', 'migrations');

type InternalDbGlobal = {
  db?: Database.Database;
  dbReady?: boolean;
};

const globalDb = globalThis as unknown as InternalDbGlobal;

function ensureParentDir(filePath: string): void {
  const parent = dirname(filePath);
  if (!existsSync(parent)) mkdirSync(parent, { recursive: true });
}

function applyMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      name TEXT PRIMARY KEY,
      run_at TEXT NOT NULL
    );
  `);

  if (!existsSync(MIGRATIONS_DIR)) return;

  const files = readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));

  const hasMigration = db.prepare('SELECT 1 FROM _migrations WHERE name = ? LIMIT 1');
  const saveMigration = db.prepare('INSERT INTO _migrations (name, run_at) VALUES (?, ?)');

  for (const file of files) {
    const alreadyRan = hasMigration.get(file);
    if (alreadyRan) continue;

    const sql = readFileSync(join(MIGRATIONS_DIR, file), 'utf8');
    const now = new Date().toISOString();

    const transaction = db.transaction(() => {
      db.exec(sql);
      saveMigration.run(file, now);
    });

    transaction();
  }
}

export function getInternalDb(): Database.Database {
  if (!globalDb.db) {
    const dbPath = process.env.INTERNAL_DB_PATH || DEFAULT_DB_PATH;
    ensureParentDir(dbPath);

    const db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');

    globalDb.db = db;
  }

  if (!globalDb.dbReady) {
    applyMigrations(globalDb.db);
    globalDb.dbReady = true;
  }

  return globalDb.db;
}
