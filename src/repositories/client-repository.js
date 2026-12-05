import { pool } from "../config/database.js";
export async function list() {
  return (await pool.query("SELECT * FROM clientes ORDER BY nome,id")).rows;
}
export async function find(id, db = pool) {
  return (await db.query("SELECT * FROM clientes WHERE id=$1", [id])).rows[0];
}
export async function create(data) {
  return (
    await pool.query(
      "INSERT INTO clientes(nome,email,telefone) VALUES($1,$2,$3) RETURNING *",
      [data.nome, data.email, data.telefone],
    )
  ).rows[0];
}
export async function update(id, data) {
  return (
    await pool.query(
      "UPDATE clientes SET nome=$1,email=$2,telefone=$3 WHERE id=$4 RETURNING *",
      [data.nome, data.email, data.telefone, id],
    )
  ).rows[0];
}
export async function remove(id) {
  return (
    await pool.query("DELETE FROM clientes WHERE id=$1 RETURNING id", [id])
  ).rowCount;
}
