import { AppError } from "../errors.js";
export const transitions = {
  Pendente: ["Em separação", "Cancelado"],
  "Em separação": ["Concluído", "Cancelado"],
  Concluído: [],
  Cancelado: [],
};
export function assertTransition(current, next) {
  if (typeof next !== "string" || !Object.hasOwn(transitions, next))
    throw new AppError(422, "Status de pedido inválido.");
  if (!transitions[current]?.includes(next))
    throw new AppError(
      409,
      `Não é possível alterar um pedido de ${current} para ${next}.`,
    );
}
export function calculateOrder(items, products) {
  let total = 0;
  const lines = items.map((item) => {
    const product = products.find((p) => p.id === item.produto_id);
    if (!product)
      throw new AppError(404, `Produto ${item.produto_id} não encontrado.`);
    if (product.estoque < item.quantidade)
      throw new AppError(
        409,
        `Estoque insuficiente para ${product.nome}. Disponível: ${product.estoque}.`,
      );
    const subtotal = product.preco_centavos * item.quantidade;
    total += subtotal;
    if (!Number.isSafeInteger(total))
      throw new AppError(
        422,
        "O total do pedido excede o limite de cálculo seguro.",
      );
    return {
      ...item,
      produto_nome: product.nome,
      preco_unitario_centavos: product.preco_centavos,
      subtotal_centavos: subtotal,
    };
  });
  return { items: lines, total };
}
