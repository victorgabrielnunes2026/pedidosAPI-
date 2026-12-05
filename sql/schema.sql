BEGIN;

CREATE TABLE IF NOT EXISTS clientes (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome VARCHAR(120) NOT NULL CHECK (length(trim(nome)) > 0),
  email VARCHAR(254) NOT NULL,
  telefone VARCHAR(25) NOT NULL DEFAULT '',
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS clientes_email_unico ON clientes (lower(email));

CREATE TABLE IF NOT EXISTS produtos (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome VARCHAR(120) NOT NULL CHECK (length(trim(nome)) > 0),
  descricao VARCHAR(1000) NOT NULL DEFAULT '',
  preco_centavos INTEGER NOT NULL CHECK (preco_centavos BETWEEN 0 AND 100000000),
  estoque INTEGER NOT NULL CHECK (estoque BETWEEN 0 AND 1000000),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pedidos (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE RESTRICT,
  status VARCHAR(20) NOT NULL DEFAULT 'Pendente'
    CHECK (status IN ('Pendente', 'Em separação', 'Concluído', 'Cancelado')),
  total_centavos BIGINT NOT NULL CHECK (total_centavos BETWEEN 0 AND 9007199254740991),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pedidos_cliente_idx ON pedidos(cliente_id);

CREATE TABLE IF NOT EXISTS itens_pedido (
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  produto_id INTEGER NOT NULL REFERENCES produtos(id) ON DELETE RESTRICT,
  produto_nome VARCHAR(120) NOT NULL,
  quantidade INTEGER NOT NULL CHECK (quantidade BETWEEN 1 AND 1000000),
  preco_unitario_centavos INTEGER NOT NULL CHECK (preco_unitario_centavos BETWEEN 0 AND 100000000),
  subtotal_centavos BIGINT GENERATED ALWAYS AS (quantidade::BIGINT * preco_unitario_centavos) STORED,
  PRIMARY KEY (pedido_id, produto_id)
);

COMMIT;
