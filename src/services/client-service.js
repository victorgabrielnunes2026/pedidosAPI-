import * as repository from "../repositories/client-repository.js";
import { clientInput } from "../validation.js";
import { AppError } from "../errors.js";
export const list = repository.list;
export async function find(id) {
  const client = await repository.find(id);
  if (!client) throw new AppError(404, "Cliente não encontrado.");
  return client;
}
export async function create(body) {
  return repository.create(clientInput(body));
}
export async function update(id, body) {
  const result = await repository.update(id, clientInput(body));
  if (!result) throw new AppError(404, "Cliente não encontrado.");
  return result;
}
export async function remove(id) {
  if (!(await repository.remove(id)))
    throw new AppError(404, "Cliente não encontrado.");
}
