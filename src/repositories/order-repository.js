import { pool } from "../config/database.js";
const mapOrder = (row) =>
  row && { ...row, total_centavos: Number(row.total_centavos) };
export async function list(clienteId = null) {
  const result = await pool.query(
    `SELECT p.*,c.nome AS cliente_nome FROM pedidos p JOIN clientes c ON c.id=p.cliente_id
    WHERE ($1::int IS NULL OR p.cliente_id=$1) ORDER BY p.criado_em DESC,p.id DESC`,
    [clienteId],
  );
  return result.rows.map(mapOrder);
}
export async function find(id, db = pool) {
  const order = mapOrder(
    (
      await db.query(
        "SELECT p.*,c.nome AS cliente_nome FROM pedidos p JOIN clientes c ON c.id=p.cliente_id WHERE p.id=$1",
        [id],
      )
    ).rows[0],
  );
  if (!order) return null;
  const items = (
    await db.query(
      "SELECT * FROM itens_pedido WHERE pedido_id=$1 ORDER BY produto_id",
      [id],
    )
  ).rows;
  return {
    ...order,
    itens: items.map((item) => ({
      ...item,
      subtotal_centavos: Number(item.subtotal_centavos),
    })),
  };
}
export async function lock(db, id) {
  return mapOrder(
    (await db.query("SELECT * FROM pedidos WHERE id=$1 FOR UPDATE", [id]))
      .rows[0],
  );
}
export async function create(db, clienteId, total) {
  return (
    await db.query(
      "INSERT INTO pedidos(cliente_id,total_centavos) VALUES($1,$2) RETURNING id",
      [clienteId, total],
    )
  ).rows[0].id;
}
export async function createItem(db, pedidoId, item) {
  await db.query(
    "INSERT INTO itens_pedido(pedido_id,produto_id,produto_nome,quantidade,preco_unitario_centavos) VALUES($1,$2,$3,$4,$5)",
    [
      pedidoId,
      item.produto_id,
      item.produto_nome,
      item.quantidade,
      item.preco_unitario_centavos,
    ],
  );
}
export async function updateStatus(db, id, status) {
  await db.query(
    "UPDATE pedidos SET status=$1,atualizado_em=now() WHERE id=$2",
    [status, id],
  );
}
