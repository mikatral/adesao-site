import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';

const MIGRATIONS_DIR = path.join(process.cwd(), 'db', 'migrations');
const DB_PATH = process.env.INTERNAL_DB_PATH || path.join(process.cwd(), 'data', 'internal.db');

function ensureParentDir(filePath) {
  const parent = path.dirname(filePath);
  if (!fs.existsSync(parent)) fs.mkdirSync(parent, { recursive: true });
}

export function runMigrations() {
  ensureParentDir(DB_PATH);

  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      name TEXT PRIMARY KEY,
      run_at TEXT NOT NULL
    );
  `);

  if (!fs.existsSync(MIGRATIONS_DIR)) {
    console.log('Nenhuma pasta de migration encontrada em db/migrations.');
    db.close();
    return;
  }

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));

  const hasMigration = db.prepare('SELECT 1 FROM _migrations WHERE name = ? LIMIT 1');
  const saveMigration = db.prepare('INSERT INTO _migrations (name, run_at) VALUES (?, ?)');

  for (const file of files) {
    const alreadyRan = hasMigration.get(file);
    if (alreadyRan) continue;

    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    const now = new Date().toISOString();

    const tx = db.transaction(() => {
      db.exec(sql);
      saveMigration.run(file, now);
    });

    tx();
    console.log(`Migration aplicada: ${file}`);
  }

  db.close();
}

if (process.argv[1]?.endsWith('db-migrate.mjs')) {
  runMigrations();
}

export { DB_PATH };
