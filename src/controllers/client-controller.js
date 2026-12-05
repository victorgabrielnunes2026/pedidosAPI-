import * as service from "../services/client-service.js";
import { id } from "../validation.js";
export const list = async (req, res) => res.json(await service.list());
export const find = async (req, res) =>
  res.json(await service.find(id(req.params.id)));
export const create = async (req, res) => {
  const client = await service.create(req.body);
  res.location(`/api/clientes/${client.id}`).status(201).json(client);
};
export const update = async (req, res) =>
  res.json(await service.update(id(req.params.id), req.body));
export const remove = async (req, res) => {
  await service.remove(id(req.params.id));
  res.status(204).end();
};
