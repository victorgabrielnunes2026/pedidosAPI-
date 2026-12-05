import { pool } from "../config/database.js";
import * as orders from "../repositories/order-repository.js";
import * as products from "../repositories/product-repository.js";
import * as clients from "./client-service.js";
import { orderInput, object } from "../validation.js";
import { AppError } from "../errors.js";
import { calculateOrder, assertTransition } from "./order-rules.js";

export async function list(clienteId = null) {
  if (clienteId) await clients.find(clienteId);
  return orders.list(clienteId);
}
export async function find(id) {
  const order = await orders.find(id);
  if (!order) throw new AppError(404, "Pedido não encontrado.");
  return order;
}

export async function create(body) {
  const data = orderInput(body);
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const customer = await db.query(
      "SELECT id FROM clientes WHERE id=$1 FOR KEY SHARE",
      [data.cliente_id],
    );
    if (!customer.rowCount) throw new AppError(404, "Cliente não encontrado.");
    const locked = await products.lockByIds(
      db,
      data.itens.map((item) => item.produto_id),
    );
    const calculation = calculateOrder(data.itens, locked);
    const id = await orders.create(db, data.cliente_id, calculation.total);
    for (const item of calculation.items) {
      await orders.createItem(db, id, item);
      await products.changeStock(db, item.produto_id, -item.quantidade);
    }
    const created = await orders.find(id, db);
    await db.query("COMMIT");
    return created;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}

export async function updateStatus(id, body) {
  object(body);
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const order = await orders.lock(db, id);
    if (!order) throw new AppError(404, "Pedido não encontrado.");
    assertTransition(order.status, body.status);
    if (body.status === "Cancelado") {
      const { itens } = await orders.find(id, db);
      await products.lockByIds(
        db,
        itens.map((item) => item.produto_id),
      );
      for (const item of itens)
        await products.changeStock(db, item.produto_id, item.quantidade);
    }
    await orders.updateStatus(db, id, body.status);
    const updated = await orders.find(id, db);
    await db.query("COMMIT");
    return updated;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}
