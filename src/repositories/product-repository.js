import { pool } from "../config/database.js";
export async function list() {
  return (await pool.query("SELECT * FROM produtos ORDER BY nome,id")).rows;
}
export async function find(id) {
  return (await pool.query("SELECT * FROM produtos WHERE id=$1", [id])).rows[0];
}
export async function create(data) {
  return (
    await pool.query(
      "INSERT INTO produtos(nome,descricao,preco_centavos,estoque) VALUES($1,$2,$3,$4) RETURNING *",
      [data.nome, data.descricao, data.preco_centavos, data.estoque],
    )
  ).rows[0];
}
export async function update(id, data) {
  return (
    await pool.query(
      "UPDATE produtos SET nome=$1,descricao=$2,preco_centavos=$3,estoque=$4 WHERE id=$5 RETURNING *",
      [data.nome, data.descricao, data.preco_centavos, data.estoque, id],
    )
  ).rows[0];
}
export async function remove(id) {
  return (
    await pool.query("DELETE FROM produtos WHERE id=$1 RETURNING id", [id])
  ).rowCount;
}
export async function lockByIds(db, ids) {
  // The order is consistent across all transactions to reduce deadlock risk.
  return (
    await db.query(
      "SELECT * FROM produtos WHERE id=ANY($1::int[]) ORDER BY id FOR UPDATE",
      [ids],
    )
  ).rows;
}
export async function changeStock(db, id, delta) {
  await db.query("UPDATE produtos SET estoque=estoque+$1 WHERE id=$2", [
    delta,
    id,
  ]);
}
