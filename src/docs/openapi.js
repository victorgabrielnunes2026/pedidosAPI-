const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema) => ({ "application/json": { schema } });
const ok = (schema, description = "Operação realizada.") => ({
  description,
  content: json(schema),
});
const failure = (description) => ok(ref("Erro"), description);
const errors = {
  400: failure("JSON ou identificador inválido."),
  404: failure("Registro não encontrado."),
  409: failure("Conflito, vínculo ou estoque insuficiente."),
  422: failure("Dados inválidos."),
  500: failure("Erro interno."),
};
const param = {
  name: "id",
  in: "path",
  required: true,
  schema: { type: "integer", minimum: 1 },
  description: "Identificador do registro.",
};
const body = (name) => ({ required: true, content: json(ref(name)) });
const money = {
  type: "integer",
  minimum: 0,
  maximum: 100000000,
  description: "Valor inteiro em centavos: 2550 representa R$ 25,50.",
  example: 2550,
};
const date = { type: "string", format: "date-time" };
const clientFields = {
  nome: { type: "string", maxLength: 120, example: "Marina Costa" },
  email: {
    type: "string",
    format: "email",
    maxLength: 254,
    example: "marina@example.com",
  },
  telefone: { type: "string", maxLength: 25, example: "(11) 98888-1001" },
};
const productFields = {
  nome: { type: "string", maxLength: 120, example: "Caneca cerâmica" },
  descricao: { type: "string", maxLength: 1000, example: "Caneca de 300 ml." },
  preco_centavos: money,
  estoque: { type: "integer", minimum: 0, maximum: 1000000, example: 20 },
};
const orderItem = {
  type: "object",
  required: ["produto_id", "quantidade"],
  properties: {
    produto_id: { type: "integer", minimum: 1, example: 1 },
    quantidade: { type: "integer", minimum: 1, maximum: 1000000, example: 2 },
  },
};
const schemas = {
  Erro: {
    type: "object",
    required: ["erro"],
    properties: {
      erro: {
        type: "string",
        example: "Estoque insuficiente para Caneca cerâmica. Disponível: 0.",
      },
    },
  },
  ClienteInput: {
    type: "object",
    required: ["nome", "email"],
    properties: clientFields,
  },
  Cliente: {
    type: "object",
    properties: { id: { type: "integer" }, ...clientFields, criado_em: date },
  },
  ProdutoInput: {
    type: "object",
    required: ["nome", "preco_centavos", "estoque"],
    properties: productFields,
  },
  Produto: {
    type: "object",
    properties: { id: { type: "integer" }, ...productFields, criado_em: date },
  },
  PedidoInput: {
    type: "object",
    required: ["cliente_id", "itens"],
    properties: {
      cliente_id: { type: "integer", minimum: 1, example: 1 },
      itens: {
        type: "array",
        minItems: 1,
        maxItems: 100,
        items: orderItem,
        description:
          "Não repita o mesmo produto. Preços e total são obtidos pelo servidor.",
      },
    },
  },
  Pedido: {
    type: "object",
    properties: {
      id: { type: "integer" },
      cliente_id: { type: "integer" },
      cliente_nome: { type: "string" },
      status: {
        type: "string",
        enum: ["Pendente", "Em separação", "Concluído", "Cancelado"],
      },
      total_centavos: {
        type: "integer",
        minimum: 0,
        maximum: 9007199254740991,
      },
      criado_em: date,
      atualizado_em: date,
    },
  },
  PedidoDetalhado: {
    allOf: [
      ref("Pedido"),
      {
        type: "object",
        properties: {
          itens: {
            type: "array",
            items: {
              type: "object",
              properties: {
                pedido_id: { type: "integer" },
                produto_id: { type: "integer" },
                produto_nome: { type: "string" },
                quantidade: { type: "integer" },
                preco_unitario_centavos: money,
                subtotal_centavos: { type: "integer" },
              },
            },
          },
        },
      },
    ],
  },
  StatusInput: {
    type: "object",
    required: ["status"],
    properties: {
      status: {
        type: "string",
        enum: ["Em separação", "Concluído", "Cancelado"],
        example: "Em separação",
      },
    },
  },
};
function crudPaths(resource, singular, tag) {
  return {
    [`/api/${resource}`]: {
      get: {
        tags: [tag],
        summary: `Listar ${resource}`,
        responses: {
          200: ok({ type: "array", items: ref(singular) }),
          500: errors[500],
        },
      },
      post: {
        tags: [tag],
        summary: `Cadastrar ${singular.toLowerCase()}`,
        requestBody: body(`${singular}Input`),
        responses: {
          201: ok(
            ref(singular),
            "Criado. O cabeçalho Location indica o recurso.",
          ),
          ...errors,
        },
      },
    },
    [`/api/${resource}/{id}`]: {
      parameters: [param],
      get: {
        tags: [tag],
        summary: `Consultar ${singular.toLowerCase()}`,
        responses: { 200: ok(ref(singular)), ...errors },
      },
      put: {
        tags: [tag],
        summary: `Substituir campos do ${singular.toLowerCase()}`,
        description:
          singular === "Produto"
            ? "O estoque enviado é o saldo absoluto desejado; use esta operação para correções de cadastro."
            : "Envie novamente todos os campos obrigatórios.",
        requestBody: body(`${singular}Input`),
        responses: { 200: ok(ref(singular)), ...errors },
      },
      delete: {
        tags: [tag],
        summary: `Excluir ${singular.toLowerCase()}`,
        description:
          "Registros vinculados a pedidos, inclusive cancelados, não podem ser excluídos.",
        responses: {
          204: { description: "Excluído. Resposta sem corpo." },
          ...errors,
        },
      },
    },
  };
}
export const specification = {
  openapi: "3.0.3",
  info: {
    title: "PedidosAPI",
    version: "1.0.0",
    description:
      "Projeto de portfólio. Clientes, produtos e pedidos com estoque transacional. Valores monetários são inteiros em centavos. Sem autenticação: use apenas dados fictícios na demonstração pública.",
    contact: {
      name: "Victor Gabriel Nunes",
      email: "victorgabrielnunes2021@outlook.com",
    },
  },
  servers: [{ url: "/", description: "Servidor atual" }],
  tags: [
    { name: "Clientes" },
    { name: "Produtos" },
    { name: "Pedidos" },
    { name: "Saúde" },
  ],
  components: { schemas },
  paths: {
    ...crudPaths("clientes", "Cliente", "Clientes"),
    ...crudPaths("produtos", "Produto", "Produtos"),
    "/api/pedidos": {
      get: {
        tags: ["Pedidos"],
        summary: "Listar pedidos, com filtro opcional por cliente",
        parameters: [
          {
            name: "cliente_id",
            in: "query",
            schema: { type: "integer", minimum: 1 },
          },
        ],
        responses: {
          200: ok({ type: "array", items: ref("Pedido") }),
          ...errors,
        },
      },
      post: {
        tags: ["Pedidos"],
        summary: "Cadastrar pedido e reservar estoque",
        description:
          "BEGIN, bloqueio dos produtos em ordem de ID, validação, gravação e baixa de estoque, COMMIT. Qualquer falha causa ROLLBACK. O preço e o nome dos produtos são preservados no pedido.",
        requestBody: body("PedidoInput"),
        responses: {
          201: ok(ref("PedidoDetalhado"), "Pedido criado com status Pendente."),
          ...errors,
        },
      },
    },
    "/api/pedidos/{id}": {
      parameters: [param],
      get: {
        tags: ["Pedidos"],
        summary: "Consultar pedido e itens",
        responses: { 200: ok(ref("PedidoDetalhado")), ...errors },
      },
    },
    "/api/pedidos/{id}/status": {
      parameters: [param],
      patch: {
        tags: ["Pedidos"],
        summary: "Atualizar status",
        description:
          "Pendente → Em separação → Concluído. Pendente e Em separação podem ser cancelados. Cancelamento devolve estoque em transação e só pode ocorrer uma vez. Estados finais não podem ser reabertos.",
        requestBody: body("StatusInput"),
        responses: { 200: ok(ref("PedidoDetalhado")), ...errors },
      },
    },
    "/api/clientes/{id}/pedidos": {
      parameters: [param],
      get: {
        tags: ["Pedidos"],
        summary: "Consultar pedidos de um cliente",
        responses: {
          200: ok({ type: "array", items: ref("Pedido") }),
          ...errors,
        },
      },
    },
    "/health": {
      get: {
        tags: ["Saúde"],
        summary: "Verificar conexão com o PostgreSQL",
        responses: {
          200: ok({
            type: "object",
            properties: {
              status: { type: "string", example: "ok" },
              banco: { type: "string", example: "conectado" },
            },
          }),
          503: failure("Banco indisponível."),
        },
      },
    },
  },
};
