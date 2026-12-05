# PedidosAPI

Aplicação de portfólio de **Victor Gabriel Nunes**, desenvolvedor júnior. Gerencia clientes, produtos e pedidos com interface em português, API REST documentada e estoque consistente no PostgreSQL.

**Tecnologias:** Node.js, Express 5, PostgreSQL, `pg`, HTML, CSS, JavaScript e Swagger UI. Sem ORM, framework de frontend ou classes genéricas de repositório.

## Executar localmente

Requisitos: Node.js **22.12+**, npm e PostgreSQL **15+**. A entrega foi testada com PostgreSQL 18.

```bash
npm ci
cp .env.example .env
```

No Windows, `Copy-Item .env.example .env` também funciona. Edite **apenas o `.env` local**, substituindo os placeholders por seu usuário, senha, host e nome do banco. Senhas com caracteres especiais precisam de codificação de URL. Não envie esse arquivo para o Git.

Crie o banco com seu usuário PostgreSQL. Se as ferramentas do PostgreSQL não estiverem no PATH, execute pelo SQL Shell ou informe o caminho completo do executável:

```bash
createdb -U postgres pedidos_api
npm run db:setup
npm run db:seed
npm start
```

O `DATABASE_URL` deve apontar para o banco criado. `db:setup` cria tabelas e índices; `db:seed` adiciona 3 clientes, 6 produtos e 3 pedidos fictícios, descontando o estoque correspondente. O seed **recusa um banco com dados**, para evitar duplicação acidental. Não é executado automaticamente em cada inicialização.

Com `PORT=3000`, abra:

- Interface: [http://localhost:3000](http://localhost:3000)
- Swagger interativo: [http://localhost:3000/api-docs](http://localhost:3000/api-docs)
- Especificação OpenAPI: [http://localhost:3000/api-docs.json](http://localhost:3000/api-docs.json)
- Saúde do banco: [http://localhost:3000/health](http://localhost:3000/health)

O servidor usa `process.env.PORT` (padrão 3000) e escuta em **0.0.0.0**. `npm run dev` reinicia o servidor ao editar arquivos. O frontend é servido pelo próprio Express, sem build.

## Experimentar

1. Na interface, consulte os cadastros em **Clientes** e **Produtos**.
2. Clique em **Novo pedido**, escolha um cliente e adicione um ou mais produtos.
3. Confira o total e confirme. O servidor valida o estoque e registra o pedido como **Pendente**.
4. Use **Iniciar separação** e **Concluir pedido**, ou cancele para devolver o estoque.
5. Filtre a lista por cliente. O botão **Pedidos** de cada cliente abre sua consulta.

Registros em uso por pedidos não podem ser excluídos, inclusive após cancelamento. A interface mostra o motivo e a API responde `409`.

## Rotas

| Método | Rota | Comportamento |
| --- | --- | --- |
| GET / POST | `/api/clientes` | Listar / cadastrar clientes |
| GET / PUT / DELETE | `/api/clientes/:id` | Consultar / editar / excluir cliente |
| GET / POST | `/api/produtos` | Listar / cadastrar produtos |
| GET / PUT / DELETE | `/api/produtos/:id` | Consultar / editar / excluir produto |
| GET / POST | `/api/pedidos` | Listar / cadastrar pedidos |
| GET | `/api/pedidos?cliente_id=1` | Filtrar pedidos por cliente |
| GET | `/api/clientes/:id/pedidos` | Consultar pedidos do cliente |
| GET | `/api/pedidos/:id` | Consultar pedido com seus itens |
| PATCH | `/api/pedidos/:id/status` | Alterar status |
| GET | `/health` | Confirmar disponibilidade do PostgreSQL |

Exemplo de criação de pedido (IDs devem existir):

```json
{
  "cliente_id": 1,
  "itens": [
    { "produto_id": 1, "quantidade": 2 },
    { "produto_id": 2, "quantidade": 3 }
  ]
}
```

Exemplo de produto:

```json
{
  "nome": "Caneca cerâmica",
  "descricao": "Caneca de 300 ml.",
  "preco_centavos": 2550,
  "estoque": 20
}
```

Dinheiro é representado por **centavos inteiros**: `2550` significa R$ 25,50. A interface faz a conversão para reais. Quantidades são inteiros de 1 a 1.000.000 nos pedidos; saldo pode ser zero. Preço pode ser zero e vai até 100.000.000 centavos. Pedidos aceitam até 100 produtos distintos e rejeitam IDs repetidos. O servidor ignora preço e total enviados no pedido e calcula pelos valores atuais do catálogo.

`PUT` recebe novamente todos os campos obrigatórios. O estoque de um produto editado é um **saldo absoluto**, apropriado para uma correção manual. Não é uma entrada relativa de mercadorias. O nome e o preço dos itens já vendidos permanecem preservados no pedido.

## Status e estoque

O fluxo permitido é **Pendente → Em separação → Concluído**. Pedidos pendentes ou em separação podem virar **Cancelado**. Concluído e Cancelado são estados finais; uma transição repetida retorna `409`.

A criação de um pedido utiliza uma conexão única do pool:

1. `BEGIN`.
2. Confere e protege o cliente com `FOR KEY SHARE`.
3. Busca os produtos com `SELECT ... ORDER BY id FOR UPDATE`.
4. Valida disponibilidade e calcula o total.
5. Insere pedido e itens e desconta as quantidades.
6. `COMMIT`; qualquer falha executa `ROLLBACK`; a conexão sempre é liberada.

O bloqueio impede que pedidos concorrentes leiam o mesmo saldo disponível. A ordenação dos bloqueios reduz o risco de deadlocks. Cancelamento também usa transação: bloqueia o pedido, verifica a transição e devolve o estoque uma única vez. As consultas com dados da requisição utilizam parâmetros `$1`, `$2`, etc. O banco reforça as regras com chaves estrangeiras, unicidade e restrições `CHECK`.

Essa abordagem segue as orientações de [transações do node-postgres](https://node-postgres.com/features/transactions) e [bloqueios de linha do PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html).

## Organização

```text
src/
  routes/         # Endpoints e seus controllers
  controllers/    # Entrada HTTP, parâmetros e códigos de resposta
  services/       # Validação, regras e transações
  repositories/   # SQL parametrizado
  config/         # Pool de conexões
  docs/           # Especificação OpenAPI
  validation.js   # Validação de campos
  errors.js       # AppError e middleware central de erros
  app.js          # Configuração do Express
  server.js       # Porta, host e encerramento
public/           # Interface HTML/CSS/JS
sql/              # schema.sql e seed.sql
scripts/          # Preparação explícita do banco
tests/            # Testes unitários e de integração
```

As respostas usam `200`, `201` com `Location`, `204` sem corpo, `400` para JSON/ID inválido, `404` para ausência, `409` para conflito, `413` para corpo excessivo, `422` para campos inválidos e `500`/`503` para falhas do serviço. Erros têm o formato `{ "erro": "mensagem em português" }`; detalhes SQL e credenciais não são expostos.

## Testes

Testes unitários das regras, sem precisar do banco:

```bash
npm test
```

Para integração, crie **outro banco, descartável**, configure `TEST_DATABASE_URL` no `.env` e execute:

```bash
createdb -U postgres pedidos_api_test
npm run test:integration
```

O nome do banco deve terminar em `_test`. O script confirma esse nome antes de limpar tabelas. Esses testes apagam os dados **do banco de teste**, nunca use a URL de produção. A suíte cobre CRUD, códigos HTTP, SQL parametrizado, preços históricos, pedidos com múltiplos itens, falha após gravação parcial, concorrência e cancelamento repetido.

## Publicar no Render como Web Service

1. Envie este projeto a um repositório Git, sem `.env` ou `node_modules`.
2. No Render, crie um **Postgres** e escolha a mesma região do Web Service. Guarde as URLs no painel, sem versioná-las. Consulte [criação e conexão do Render Postgres](https://render.com/docs/postgresql-creating-connecting).
3. Prepare o banco **antes de abrir o serviço**. Uma opção que funciona sem shell remoto é configurar temporariamente seu `.env` local com a **External Database URL**, `DATABASE_SSL=true` e executar `npm run db:setup` e, uma única vez, `npm run db:seed`. Use a URL completa sem acrescentar opções `sslmode` para que a configuração TLS deste projeto seja aplicada. Depois restaure seu `.env` local. Não execute a suíte de integração nesse banco.
4. Crie **New → Web Service** e conecte o repositório. Se os dois projetos estiverem no mesmo repositório, use **Root Directory: `pedidos-api`**; se esta pasta for a raiz, deixe o campo vazio.
5. Configure **Build Command: `npm ci`**, **Start Command: `npm start`** e **Health Check Path: `/health`**.
6. Nas variáveis de ambiente, adicione `NODE_ENV=production`, `DATABASE_URL` com a **Internal Database URL** e `DATABASE_SSL=false`. A conexão interna exige serviço e banco na mesma conta/região. `PORT` é fornecida pelo Render; não fixe a porta no código.
7. Faça o deploy e confira `/health`, a interface e `/api-docs`. O arquivo `render.yaml` oferece os mesmos parâmetros para um Blueprint de repositório individual; `DATABASE_URL` é solicitada pelo painel.

O passo a passo usa o fluxo oficial de [deploy de Express](https://render.com/docs/deploy-node-express-app) e o requisito de [porta e host do Render](https://render.com/docs/web-services#port-binding). Conexões externas usam TLS; internas podem usar a rede privada sem TLS, conforme a [documentação de conexão](https://render.com/docs/postgresql-creating-connecting#internal-connections).

**Planos gratuitos:** em 05/12/2026, a documentação informa que Web Services gratuitos podem hibernar e bancos Postgres gratuitos expiram após 30 dias. Confira os [limites atuais](https://render.com/docs/free) antes de divulgar um link de longo prazo. Esta entrega contém configuração e instruções; nenhum serviço foi publicado na sua conta.

## Escopo do portfólio

Sem autenticação, permissões, pagamento, frete ou emissão fiscal. Qualquer visitante de uma instalação pública pode alterar os dados fictícios. Para uso real, esses recursos precisam ser definidos e implementados. A implementação simples permite explicar cada camada e transação em entrevista.

**Autor:** Victor Gabriel Nunes  
**Contato:** [victorgabrielnunes2021@outlook.com](mailto:victorgabrielnunes2021@outlook.com)
