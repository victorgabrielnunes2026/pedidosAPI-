import "dotenv/config";
import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import request from "supertest";

const url = process.env.TEST_DATABASE_URL;
if (!url || !decodeURIComponent(new URL(url).pathname).endsWith("_test"))
  throw new Error(
    "Defina TEST_DATABASE_URL para um banco exclusivo cujo nome termina em _test.",
  );
process.env.DATABASE_URL = url;
const { app } = await import("../../src/app.js");
const { pool } = await import("../../src/config/database.js");
before(async () => {
  const actual = (await pool.query("SELECT current_database() AS name")).rows[0]
    .name;
  assert.ok(
    actual.endsWith("_test"),
    "O banco de integração deve terminar em _test.",
  );
  await pool.query(
    await readFile(new URL("../../sql/schema.sql", import.meta.url), "utf8"),
  );
});
beforeEach(async () => {
  await pool.query(
    "TRUNCATE itens_pedido,pedidos,produtos,clientes RESTART IDENTITY CASCADE",
  );
});
after(async () => pool.end());
const clientData = {
  nome: "Cliente Teste",
  email: "teste@example.com",
  telefone: "(11) 99999-1111",
};
const productData = {
  nome: "Caneca",
  descricao: "Cerâmica",
  preco_centavos: 2550,
  estoque: 10,
};
async function fixtures() {
  const c = await request(app)
    .post("/api/clientes")
    .send(clientData)
    .expect(201);
  const p = await request(app)
    .post("/api/produtos")
    .send(productData)
    .expect(201);
  return { client: c.body, product: p.body };
}
test("CRUD de clientes e produtos, 201/200/204/404 e e-mail único", async () => {
  const { client, product } = await fixtures();
  await request(app).get(`/api/clientes/${client.id}`).expect(200);
  await request(app).get(`/api/produtos/${product.id}`).expect(200);
  const edited = await request(app)
    .put(`/api/clientes/${client.id}`)
    .send({ ...clientData, nome: "Cliente Editado" })
    .expect(200);
  assert.equal(edited.body.nome, "Cliente Editado");
  await request(app)
    .post("/api/clientes")
    .send({ ...clientData, email: "TESTE@example.com" })
    .expect(409);
  await request(app)
    .put(`/api/produtos/${product.id}`)
    .send({ ...productData, estoque: 20 })
    .expect(200);
  await request(app).delete(`/api/clientes/${client.id}`).expect(204);
  await request(app).delete(`/api/produtos/${product.id}`).expect(204);
  await request(app).get(`/api/clientes/${client.id}`).expect(404);
  await request(app).get(`/api/produtos/${product.id}`).expect(404);
});
test("pedido com múltiplos produtos calcula R$81,00, reserva estoque e consulta por cliente", async () => {
  const { client, product } = await fixtures();
  const other = (
    await request(app)
      .post("/api/produtos")
      .send({
        ...productData,
        nome: "Caderno",
        preco_centavos: 1000,
        estoque: 5,
      })
      .expect(201)
  ).body;
  const order = (
    await request(app)
      .post("/api/pedidos")
      .send({
        cliente_id: client.id,
        total_centavos: 1,
        itens: [
          { produto_id: product.id, quantidade: 2 },
          { produto_id: other.id, quantidade: 3 },
        ],
      })
      .expect(201)
  ).body;
  assert.equal(order.total_centavos, 8100);
  assert.equal(order.status, "Pendente");
  assert.equal(order.itens.length, 2);
  assert.equal(
    (await request(app).get(`/api/produtos/${product.id}`)).body.estoque,
    8,
  );
  assert.equal(
    (await request(app).get(`/api/produtos/${other.id}`)).body.estoque,
    2,
  );
  const byClient = await request(app)
    .get(`/api/clientes/${client.id}/pedidos`)
    .expect(200);
  assert.equal(byClient.body.length, 1);
  const query = await request(app)
    .get(`/api/pedidos?cliente_id=${client.id}`)
    .expect(200);
  assert.equal(query.body[0].id, order.id);
  await request(app).delete(`/api/clientes/${client.id}`).expect(409);
  await request(app).delete(`/api/produtos/${product.id}`).expect(409);
});
test("falha em um dos itens reverte pedido e todo o estoque", async () => {
  const { client, product } = await fixtures();
  const other = (
    await request(app)
      .post("/api/produtos")
      .send({ ...productData, nome: "Esgotado", estoque: 0 })
  ).body;
  await request(app)
    .post("/api/pedidos")
    .send({
      cliente_id: client.id,
      itens: [
        { produto_id: product.id, quantidade: 2 },
        { produto_id: other.id, quantidade: 1 },
      ],
    })
    .expect(409);
  assert.equal((await request(app).get("/api/pedidos")).body.length, 0);
  assert.equal(
    (await request(app).get(`/api/produtos/${product.id}`)).body.estoque,
    10,
  );
  assert.equal(
    (await pool.query("SELECT count(*)::int AS total FROM itens_pedido"))
      .rows[0].total,
    0,
  );
});
test("dois pedidos concorrentes não consomem o mesmo estoque", async () => {
  const { client, product } = await fixtures();
  const payload = {
    cliente_id: client.id,
    itens: [{ produto_id: product.id, quantidade: 7 }],
  };
  const results = await Promise.all([
    request(app).post("/api/pedidos").send(payload),
    request(app).post("/api/pedidos").send(payload),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  assert.equal(
    (await request(app).get(`/api/produtos/${product.id}`)).body.estoque,
    3,
  );
  assert.equal((await request(app).get("/api/pedidos")).body.length, 1);
});
test("erro do banco após gravar o primeiro item reverte todas as alterações", async () => {
  const { client, product } = await fixtures();
  const other = (
    await request(app)
      .post("/api/produtos")
      .send({ ...productData, nome: "Segundo produto" })
  ).body;
  // Fault injection is limited to this disposable test database.
  await pool.query(`CREATE OR REPLACE FUNCTION falha_item_teste() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN IF NEW.produto_id=2 THEN RAISE EXCEPTION 'Falha simulada' USING ERRCODE='23514'; END IF; RETURN NEW; END $$;
    CREATE TRIGGER falha_item_teste BEFORE INSERT ON itens_pedido FOR EACH ROW EXECUTE FUNCTION falha_item_teste();`);
  try {
    await request(app)
      .post("/api/pedidos")
      .send({
        cliente_id: client.id,
        itens: [
          { produto_id: product.id, quantidade: 2 },
          { produto_id: other.id, quantidade: 1 },
        ],
      })
      .expect(422);
    assert.equal((await request(app).get("/api/pedidos")).body.length, 0);
    assert.equal(
      (await request(app).get(`/api/produtos/${product.id}`)).body.estoque,
      10,
    );
    assert.equal(
      (await pool.query("SELECT count(*)::int AS total FROM itens_pedido"))
        .rows[0].total,
      0,
    );
  } finally {
    await pool.query(
      "DROP TRIGGER falha_item_teste ON itens_pedido; DROP FUNCTION falha_item_teste();",
    );
  }
});
test("cancelamentos concorrentes devolvem estoque uma única vez", async () => {
  const { client, product } = await fixtures();
  const order = (
    await request(app)
      .post("/api/pedidos")
      .send({
        cliente_id: client.id,
        itens: [{ produto_id: product.id, quantidade: 4 }],
      })
  ).body;
  const responses = await Promise.all([
    request(app)
      .patch(`/api/pedidos/${order.id}/status`)
      .send({ status: "Cancelado" }),
    request(app)
      .patch(`/api/pedidos/${order.id}/status`)
      .send({ status: "Cancelado" }),
  ]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
  assert.equal(
    (await request(app).get(`/api/produtos/${product.id}`)).body.estoque,
    10,
  );
});
test("conclusão respeita estados e conserva preço e nome históricos", async () => {
  const { client, product } = await fixtures();
  const order = (
    await request(app)
      .post("/api/pedidos")
      .send({
        cliente_id: client.id,
        itens: [{ produto_id: product.id, quantidade: 2 }],
      })
  ).body;
  await request(app)
    .put(`/api/produtos/${product.id}`)
    .send({
      ...productData,
      nome: "Novo nome",
      preco_centavos: 9999,
      estoque: 8,
    })
    .expect(200);
  await request(app)
    .patch(`/api/pedidos/${order.id}/status`)
    .send({ status: "Concluído" })
    .expect(409);
  await request(app)
    .patch(`/api/pedidos/${order.id}/status`)
    .send({ status: "Em separação" })
    .expect(200);
  await request(app)
    .patch(`/api/pedidos/${order.id}/status`)
    .send({ status: "Concluído" })
    .expect(200);
  await request(app)
    .patch(`/api/pedidos/${order.id}/status`)
    .send({ status: "Cancelado" })
    .expect(409);
  const stored = (await request(app).get(`/api/pedidos/${order.id}`)).body;
  assert.equal(stored.total_centavos, 5100);
  assert.equal(stored.itens[0].produto_nome, "Caneca");
  assert.equal(stored.itens[0].preco_unitario_centavos, 2550);
});
test("validação, SQL parametrizado, JSON inválido, documentação e health", async () => {
  await request(app)
    .post("/api/clientes")
    .send({ nome: "", email: "x" })
    .expect(422);
  await request(app).get("/api/clientes/1%20OR%201=1").expect(400);
  await request(app)
    .post("/api/clientes")
    .set("Content-Type", "application/json")
    .send("{")
    .expect(400);
  const c = await request(app)
    .post("/api/clientes")
    .send({ ...clientData, nome: "Teste'); DROP TABLE produtos; --" })
    .expect(201);
  assert.ok(c.body.nome.includes("DROP TABLE"));
  await request(app).get("/api/produtos").expect(200);
  const doc = await request(app).get("/api-docs.json").expect(200);
  assert.equal(doc.body.openapi, "3.0.3");
  assert.ok(doc.body.paths["/api/pedidos/{id}/status"]);
  await request(app).get("/api-docs/").expect(200);
  await request(app).get("/health").expect(200);
  await request(app).get("/nao-existe").expect(404);
});
