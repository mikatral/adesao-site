CREATE TABLE IF NOT EXISTS tarefas (
  id TEXT PRIMARY KEY,
  adesao_id TEXT NOT NULL,
  titulo TEXT NOT NULL,
  descricao TEXT,
  status TEXT NOT NULL CHECK (status IN ('pendente', 'em_andamento', 'concluida', 'cancelada')),
  prioridade TEXT NOT NULL DEFAULT 'media' CHECK (prioridade IN ('baixa', 'media', 'alta', 'urgente')),
  responsavel_id TEXT,
  criado_por TEXT,
  prazo TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (adesao_id) REFERENCES adesoes(id) ON DELETE CASCADE,
  FOREIGN KEY (responsavel_id) REFERENCES usuarios(id) ON DELETE SET NULL,
  FOREIGN KEY (criado_por) REFERENCES usuarios(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_tarefas_adesao ON tarefas (adesao_id);
CREATE INDEX IF NOT EXISTS idx_tarefas_responsavel ON tarefas (responsavel_id);
CREATE INDEX IF NOT EXISTS idx_tarefas_status ON tarefas (status);
CREATE INDEX IF NOT EXISTS idx_tarefas_prazo ON tarefas (prazo);
