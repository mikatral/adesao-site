import { randomUUID } from 'crypto';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import { DB_PATH, runMigrations } from './db-migrate.mjs';

function slugify(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

async function runSeed() {
  runMigrations();

  const db = new Database(DB_PATH);
  const defaultPassword = process.env.SEED_DEFAULT_PASSWORD || 'Adesao@123';

  const users = [
    { nome: 'Ana Paula Admin', email: 'ana.admin@adesao.local', perfil: 'admin' },
    { nome: 'Carlos Comercial', email: 'carlos.comercial@adesao.local', perfil: 'comercial' },
    { nome: 'Bruna Comercial', email: 'bruna.comercial@adesao.local', perfil: 'comercial' },
    { nome: 'Otavio Operacional', email: 'otavio.operacional@adesao.local', perfil: 'operacional' },
    { nome: 'Livia Leitura', email: 'livia.leitura@adesao.local', perfil: 'leitura' },
  ];

  const findByEmail = db.prepare('SELECT id FROM usuarios WHERE email = ? LIMIT 1');
  const insertUser = db.prepare(`
    INSERT INTO usuarios (id, nome, email, senha_hash, perfil, slug, ativo, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const updateUser = db.prepare(`
    UPDATE usuarios
    SET nome = ?, senha_hash = ?, perfil = ?, slug = ?, ativo = 1, updated_at = ?
    WHERE email = ?
  `);

  for (const user of users) {
    const now = new Date().toISOString();
    const senhaHash = await bcrypt.hash(defaultPassword, 12);
    const slug = slugify(user.nome);
    const existing = findByEmail.get(user.email);

    if (existing) {
      updateUser.run(user.nome, senhaHash, user.perfil, slug, now, user.email);
    } else {
      insertUser.run(
        randomUUID(),
        user.nome,
        user.email,
        senhaHash,
        user.perfil,
        slug,
        1,
        now,
        now
      );
    }
  }

  db.close();
  console.log('Seed concluido com 5 usuarios.');
  console.log(`Senha padrao: ${defaultPassword}`);
}

runSeed().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
