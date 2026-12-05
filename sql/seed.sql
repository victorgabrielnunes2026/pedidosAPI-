-- Execute em um banco recém-criado. O seed recusa um banco com registros.
BEGIN;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM clientes) OR EXISTS (SELECT 1 FROM produtos) OR EXISTS (SELECT 1 FROM pedidos) THEN
    RAISE EXCEPTION 'O banco já contém dados. O seed deve ser executado apenas em um banco vazio.';
  END IF;
END $$;

INSERT INTO clientes (nome,email,telefone) VALUES
  ('Marina Costa','marina@example.com','(11) 98888-1001'),
  ('Lucas Almeida','lucas@example.com','(11) 98888-1002'),
  ('Papelaria Horizonte','horizonte@example.com','(11) 3333-1003');
INSERT INTO produtos (nome,descricao,preco_centavos,estoque) VALUES
  ('Caneca cerâmica','Caneca de 300 ml, coleção Aurora.',2550,40),
  ('Caderno pontilhado','Caderno A5 com 80 folhas.',1890,60),
  ('Ecobag algodão','Bolsa reutilizável de algodão cru.',3500,18),
  ('Garrafa térmica','Garrafa de 500 ml com tampa rosqueável.',6990,8),
  ('Kit de canetas','Conjunto com três canetas de ponta fina.',1290,25),
  ('Organizador de mesa','Organizador modular para escritório.',4590,0);

-- Cria um pedido e desconta exatamente as mesmas quantidades do estoque.
WITH novo AS (
  INSERT INTO pedidos(cliente_id,total_centavos)
  SELECT id,8880 FROM clientes WHERE email='marina@example.com' RETURNING id
)
INSERT INTO itens_pedido(pedido_id,produto_id,produto_nome,quantidade,preco_unitario_centavos)
SELECT novo.id,p.id,p.nome,2,p.preco_centavos FROM novo CROSS JOIN produtos p
WHERE p.nome IN ('Caneca cerâmica','Caderno pontilhado');
UPDATE produtos SET estoque=estoque-2 WHERE nome IN ('Caneca cerâmica','Caderno pontilhado');

WITH novo AS (
  INSERT INTO pedidos(cliente_id,status,total_centavos)
  SELECT id,'Em separação',13990 FROM clientes WHERE email='lucas@example.com' RETURNING id
)
INSERT INTO itens_pedido(pedido_id,produto_id,produto_nome,quantidade,preco_unitario_centavos)
SELECT novo.id,p.id,p.nome,CASE WHEN p.nome='Ecobag algodão' THEN 2 ELSE 1 END,p.preco_centavos
FROM novo CROSS JOIN produtos p WHERE p.nome IN ('Ecobag algodão','Garrafa térmica');
UPDATE produtos SET estoque=estoque-2 WHERE nome='Ecobag algodão';
UPDATE produtos SET estoque=estoque-1 WHERE nome='Garrafa térmica';

WITH novo AS (
  INSERT INTO pedidos(cliente_id,status,total_centavos)
  SELECT id,'Concluído',13320 FROM clientes WHERE email='horizonte@example.com' RETURNING id
)
INSERT INTO itens_pedido(pedido_id,produto_id,produto_nome,quantidade,preco_unitario_centavos)
SELECT novo.id,p.id,p.nome,CASE WHEN p.nome='Caderno pontilhado' THEN 5 ELSE 3 END,p.preco_centavos
FROM novo CROSS JOIN produtos p WHERE p.nome IN ('Caderno pontilhado','Kit de canetas');
UPDATE produtos SET estoque=estoque-5 WHERE nome='Caderno pontilhado';
UPDATE produtos SET estoque=estoque-3 WHERE nome='Kit de canetas';
COMMIT;
