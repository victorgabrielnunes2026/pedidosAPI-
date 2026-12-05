import test from "node:test";
import assert from "node:assert/strict";
import {
  clientInput,
  productInput,
  orderInput,
  id,
} from "../../src/validation.js";
import {
  calculateOrder,
  assertTransition,
} from "../../src/services/order-rules.js";
const product = { id: 1, nome: "Caneca", preco_centavos: 2550, estoque: 10 };

test("total usa centavos e preços do catálogo, não valores enviados pelo cliente", () => {
  const input = orderInput({
    cliente_id: 1,
    total_centavos: 1,
    itens: [
      { produto_id: 1, quantidade: 2, preco_centavos: 1 },
      { produto_id: 2, quantidade: 3 },
    ],
  });
  const result = calculateOrder(input.itens, [
    product,
    { id: 2, nome: "Caderno", preco_centavos: 1000, estoque: 3 },
  ]);
  assert.equal(result.total, 8100);
  assert.equal(result.items[0].subtotal_centavos, 5100);
  assert.equal(result.items[0].preco_unitario_centavos, 2550);
});
test("estoque insuficiente e produto inexistente impedem o pedido", () => {
  assert.throws(
    () => calculateOrder([{ produto_id: 1, quantidade: 11 }], [product]),
    (e) => e.status === 409,
  );
  assert.throws(
    () => calculateOrder([{ produto_id: 2, quantidade: 1 }], [product]),
    (e) => e.status === 404,
  );
  assert.equal(product.estoque, 10);
});
test("produtos repetidos, pedido vazio e quantidades inválidas são rejeitados", () => {
  for (const itens of [
    [],
    [
      { produto_id: 1, quantidade: 1 },
      { produto_id: 1, quantidade: 1 },
    ],
    [{ produto_id: 1, quantidade: 0 }],
    [{ produto_id: 1, quantidade: 1.5 }],
    [{ produto_id: 1, quantidade: "2" }],
  ])
    assert.throws(
      () => orderInput({ cliente_id: 1, itens }),
      (e) => e.status === 422,
    );
});
test("status respeita o fluxo e cancelamento não pode ser repetido", () => {
  assert.doesNotThrow(() => assertTransition("Pendente", "Em separação"));
  assert.doesNotThrow(() => assertTransition("Em separação", "Concluído"));
  for (const current of ["Pendente", "Em separação"])
    assert.doesNotThrow(() => assertTransition(current, "Cancelado"));
  for (const [a, b] of [
    ["Pendente", "Concluído"],
    ["Concluído", "Cancelado"],
    ["Cancelado", "Cancelado"],
    ["Cancelado", "Pendente"],
  ])
    assert.throws(
      () => assertTransition(a, b),
      (e) => e.status === 409,
    );
  assert.throws(
    () => assertTransition("Pendente", "Entregue"),
    (e) => e.status === 422,
  );
});
test("dados de clientes e produtos são normalizados e validados", () => {
  assert.deepEqual(
    clientInput({ nome: " Marina ", email: "MARINA@example.com" }),
    { nome: "Marina", email: "marina@example.com", telefone: "" },
  );
  assert.throws(() => clientInput({ nome: "Marina", email: "invalido" }));
  for (const values of [
    { nome: "", preco_centavos: 100, estoque: 2 },
    { nome: "Produto", preco_centavos: 10.5, estoque: 2 },
    { nome: "Produto", preco_centavos: 100, estoque: -1 },
  ])
    assert.throws(() => productInput(values));
});
test("IDs malformados e total inseguro são rejeitados", () => {
  for (const value of ["0", "1 OR 1=1", "-1", "1.5", "99999999999"])
    assert.throws(
      () => id(value),
      (e) => e.status === 400,
    );
  assert.equal(id("123"), 123);
  const items = Array.from({ length: 100 }, (_, i) => ({
    produto_id: i + 1,
    quantidade: 1000000,
  }));
  const products = items.map((i) => ({
    id: i.produto_id,
    nome: "Produto",
    preco_centavos: 100000000,
    estoque: 1000000,
  }));
  assert.throws(
    () => calculateOrder(items, products),
    (e) => e.status === 422,
  );
});
