import * as repository from "../repositories/product-repository.js";
import { productInput } from "../validation.js";
import { AppError } from "../errors.js";
export const list = repository.list;
export async function find(id) {
  const product = await repository.find(id);
  if (!product) throw new AppError(404, "Produto não encontrado.");
  return product;
}
export async function create(body) {
  return repository.create(productInput(body));
}
export async function update(id, body) {
  const result = await repository.update(id, productInput(body));
  if (!result) throw new AppError(404, "Produto não encontrado.");
  return result;
}
export async function remove(id) {
  if (!(await repository.remove(id)))
    throw new AppError(404, "Produto não encontrado.");
}
