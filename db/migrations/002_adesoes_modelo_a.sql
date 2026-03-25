CREATE TABLE IF NOT EXISTS adesoes (
  id TEXT PRIMARY KEY,
  cnpj TEXT,
  razao_social TEXT,
  email TEXT,
  telefone TEXT,
  cidade TEXT,
  uf TEXT,
  cep TEXT,
  quantidade_vidas INTEGER NOT NULL DEFAULT 0,
  origem TEXT NOT NULL CHECK (origem IN ('iniciada_por_vendedor', 'site_publico')),
  status TEXT NOT NULL,
  criado_por TEXT,
  vendedor_id TEXT,
  responsavel_atual TEXT,
  ultimo_movimento_por TEXT,
  link_token TEXT UNIQUE,
  envio_modo TEXT NOT NULL DEFAULT 'form',
  anexos_json TEXT,
  data_envio_cliente TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (criado_por) REFERENCES usuarios(id) ON DELETE SET NULL,
  FOREIGN KEY (vendedor_id) REFERENCES usuarios(id) ON DELETE SET NULL,
  FOREIGN KEY (responsavel_atual) REFERENCES usuarios(id) ON DELETE SET NULL,
  FOREIGN KEY (ultimo_movimento_por) REFERENCES usuarios(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_adesoes_vendedor ON adesoes (vendedor_id);
CREATE INDEX IF NOT EXISTS idx_adesoes_status ON adesoes (status);
CREATE INDEX IF NOT EXISTS idx_adesoes_origem ON adesoes (origem);
CREATE INDEX IF NOT EXISTS idx_adesoes_created ON adesoes (created_at);
CREATE INDEX IF NOT EXISTS idx_adesoes_cnpj ON adesoes (cnpj);

CREATE TABLE IF NOT EXISTS colaboradores (
  id TEXT PRIMARY KEY,
  adesao_id TEXT NOT NULL,
  nome TEXT NOT NULL,
  cpf TEXT NOT NULL,
  data_nascimento TEXT NOT NULL,
  nome_mae TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (adesao_id) REFERENCES adesoes(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_colaboradores_adesao ON colaboradores (adesao_id);
CREATE INDEX IF NOT EXISTS idx_colaboradores_cpf ON colaboradores (cpf);

CREATE TABLE IF NOT EXISTS historico_adesao (
  id TEXT PRIMARY KEY,
  adesao_id TEXT NOT NULL,
  acao TEXT NOT NULL,
  descricao TEXT NOT NULL,
  usuario_id TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (adesao_id) REFERENCES adesoes(id) ON DELETE CASCADE,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_historico_adesao ON historico_adesao (adesao_id, created_at);
