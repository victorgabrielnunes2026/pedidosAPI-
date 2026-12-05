import * as service from "../services/order-service.js";
import { id } from "../validation.js";
export const list = async (req, res) =>
  res.json(
    await service.list(
      req.query.cliente_id === undefined ? null : id(req.query.cliente_id),
    ),
  );
export const byClient = async (req, res) =>
  res.json(await service.list(id(req.params.id)));
export const find = async (req, res) =>
  res.json(await service.find(id(req.params.id)));
export const create = async (req, res) => {
  const order = await service.create(req.body);
  res.location(`/api/pedidos/${order.id}`).status(201).json(order);
};
export const updateStatus = async (req, res) =>
  res.json(await service.updateStatus(id(req.params.id), req.body));
