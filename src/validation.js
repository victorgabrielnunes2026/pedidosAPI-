import { AppError } from "./errors.js";
const invalid = (message) => {
  throw new AppError(422, message);
};
export function object(body) {
  if (!body || typeof body !== "object" || Array.isArray(body))
    invalid("Envie um objeto JSON com os campos solicitados.");
  return body;
}
export function text(value, label, max, optional = false) {
  if (optional && (value === undefined || value === "")) return "";
  if (typeof value !== "string" || !value.trim() || value.trim().length > max)
    invalid(`${label}: informe um texto com até ${max} caracteres.`);
  return value.trim();
}
export function integer(value, label, min = 0, max = 1000000) {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < min ||
    value > max
  )
    invalid(`${label}: informe um número inteiro entre ${min} e ${max}.`);
  return value;
}
export function id(value) {
  if (
    typeof value !== "string" ||
    !/^[1-9]\d*$/.test(value) ||
    Number(value) > 2147483647
  )
    throw new AppError(
      400,
      "O identificador deve ser um número inteiro positivo válido.",
    );
  return Number(value);
}
export function clientInput(body) {
  object(body);
  const nome = text(body.nome, "Nome", 120);
  const email = text(body.email, "E-mail", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    invalid("E-mail: informe um endereço válido.");
  const telefone = text(body.telefone, "Telefone", 25, true);
  if (telefone && !/^[\d\s()+.-]{8,25}$/.test(telefone))
    invalid(
      "Telefone: use de 8 a 25 caracteres, com números e pontuação de telefone.",
    );
  return { nome, email, telefone };
}
export function productInput(body) {
  object(body);
  return {
    nome: text(body.nome, "Nome", 120),
    descricao: text(body.descricao, "Descrição", 1000, true),
    preco_centavos: integer(
      body.preco_centavos,
      "Preço em centavos",
      0,
      100000000,
    ),
    estoque: integer(body.estoque, "Estoque"),
  };
}
export function orderInput(body) {
  object(body);
  const cliente_id = integer(body.cliente_id, "Cliente", 1, 2147483647);
  if (
    !Array.isArray(body.itens) ||
    !body.itens.length ||
    body.itens.length > 100
  )
    invalid("Informe de 1 a 100 produtos no pedido.");
  const seen = new Set();
  const itens = body.itens.map((item) => {
    object(item);
    const produto_id = integer(item.produto_id, "Produto", 1, 2147483647);
    if (seen.has(produto_id))
      invalid(
        "Cada produto deve aparecer uma única vez. Some as quantidades do mesmo produto.",
      );
    seen.add(produto_id);
    return {
      produto_id,
      quantidade: integer(item.quantidade, "Quantidade", 1),
    };
  });
  return { cliente_id, itens };
}
