import { shell, icon, escapeHTML as esc, toast } from "./ui.js";
import * as api from "./api.js";
let clients = [],
  products = [],
  orders = [],
  section = "orders",
  editingId = null,
  formKind = "clients",
  selectedOrder = null,
  busy = false;
let clientFilter = "",
  search = "",
  queriedOrders = null;
const money = (cents) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    cents / 100,
  );
const number = (n) => n.toLocaleString("pt-BR");
const dateTime = (value) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
const statusClass = {
  Pendente: "blue",
  "Em separação": "warn",
  Concluído: "good",
  Cancelado: "neutral",
};
const nextStatus = { Pendente: "Em separação", "Em separação": "Concluído" };
const nextLabel = {
  Pendente: "Iniciar separação",
  "Em separação": "Concluir pedido",
};
const nav = () =>
  [
    ["orders", "Pedidos", "ticket"],
    ["clients", "Clientes", "grid"],
    ["products", "Produtos", "box"],
  ]
    .map(
      ([key, label, symbol]) =>
        `<button class="nav-button ${section === key ? "active" : ""}" data-nav="${key}">${icon(symbol)}<span>${label}</span></button>`,
    )
    .join("");
document.querySelector("#app").innerHTML = shell({
  name: "Do pedido à entrega.",
  section: "Gestão de pedidos",
  subtitle:
    "Clientes, produtos e pedidos conectados. Estoque atualizado a cada venda.",
  kind: "ticket",
  content: `
  <div class="page-heading"><div><p class="eyebrow">COMERCIAL / OPERAÇÃO</p><h1>PedidosAPI</h1><p>Uma operação simples. Do cadastro ao pedido concluído.</p></div><div class="heading-actions"><a class="api-link" href="/api-docs" target="_blank" rel="noopener">${icon("file", 18)}Documentação da API</a><button class="primary" id="new-order">${icon("plus", 18)}Novo pedido</button></div></div>
  <nav class="mobile-nav" aria-label="Seções da aplicação">${nav()}</nav><div class="warning" id="page-error" role="alert" hidden></div>
  <section class="stats four" id="stats" aria-label="Indicadores gerais"></section><section class="panel" id="content"><div class="empty">Carregando dados do servidor...</div></section>
  <div class="intro-note">${icon("shield", 18)}<span>Ambiente de portfólio com dados fictícios. As alterações são gravadas no PostgreSQL.</span><button class="ghost" id="refresh">${icon("reset", 16)}Atualizar</button></div>
  <dialog id="entity-dialog" aria-labelledby="entity-title"><form id="entity-form"><div class="dialog-head"><h2 id="entity-title"></h2><button type="button" class="ghost icon-button" data-close="entity-dialog" aria-label="Fechar cadastro">${icon("close")}</button></div><div class="dialog-body" id="entity-fields"></div><div class="dialog-actions"><button type="button" data-close="entity-dialog">Cancelar</button><button class="primary" type="submit" id="entity-save">Salvar</button></div></form></dialog>
  <dialog class="wide-dialog" id="order-dialog" aria-labelledby="order-title"><form id="order-form"><div class="dialog-head"><div><p class="eyebrow">NOVA VENDA</p><h2 id="order-title">Criar pedido</h2></div><button type="button" class="ghost icon-button" data-close="order-dialog" aria-label="Fechar pedido">${icon("close")}</button></div><div class="dialog-body"><label>Cliente<select id="order-client" aria-label="Cliente" required></select></label><div class="section-title"><h3>Produtos do pedido</h3><span class="muted">Até 100 itens</span></div><div class="order-lines" id="order-lines"></div><button type="button" class="add-line" id="add-line">${icon("plus", 16)}Adicionar produto</button><div class="summary-total"><span>Total estimado</span><strong id="order-total">R$ 0,00</strong></div><p class="field-help">O servidor confere os preços e o estoque ao confirmar. O pedido começa como Pendente.</p><p class="form-error" id="order-error" role="alert"></p></div><div class="dialog-actions"><button type="button" data-close="order-dialog">Cancelar</button><button type="submit" class="primary" id="order-save">Confirmar pedido</button></div></form></dialog>
  <dialog class="wide-dialog" id="detail-dialog" aria-labelledby="detail-title"><div class="dialog-head"><h2 id="detail-title">Detalhes do pedido</h2><button class="ghost icon-button" data-close="detail-dialog" aria-label="Fechar detalhes">${icon("close")}</button></div><div class="dialog-body order-details" id="order-detail"></div><div class="dialog-actions wrap" id="detail-actions"></div></dialog>
  <dialog id="delete-dialog" aria-labelledby="delete-title"><div class="dialog-head"><h2 id="delete-title">Confirmar exclusão</h2></div><div class="dialog-body"><p id="delete-description"></p><p class="field-help">Registros vinculados a pedidos são preservados e não podem ser excluídos.</p><p id="delete-error" class="form-error" role="alert"></p></div><div class="dialog-actions"><button data-close="delete-dialog" autofocus>Cancelar</button><button class="danger" id="confirm-delete">Excluir registro</button></div></dialog>`,
});
document.querySelector(".nav-active").outerHTML =
  `<nav class="app-nav" aria-label="Menu principal">${nav()}</nav>`;
document.querySelector(".stack").innerHTML =
  "<span>Node.js</span><span>Express</span><span>PostgreSQL</span>";
document.querySelector(".sidebar-note>small").textContent =
  "API REST / SWAGGER";
function pageError(message = "") {
  const el = document.querySelector("#page-error");
  el.textContent = message;
  el.hidden = !message;
}
async function reload() {
  try {
    const result = await Promise.all([
      api.request("/clientes"),
      api.request("/produtos"),
      api.request("/pedidos"),
    ]);
    [clients, products, orders] = result;
    queriedOrders = null;
    pageError();
    render();
    return true;
  } catch (error) {
    pageError(error.message);
    return false;
  }
}
function render() {
  document.querySelector(".app-nav").innerHTML = nav();
  document.querySelector(".mobile-nav").innerHTML = nav();
  const active = orders.filter((o) =>
    ["Pendente", "Em separação"].includes(o.status),
  ).length;
  const total = orders
    .filter((o) => o.status !== "Cancelado")
    .reduce((sum, o) => sum + o.total_centavos, 0);
  document.querySelector("#stats").innerHTML = [
    ["Pedidos em aberto", number(active), "Aguardando conclusão", "ticket", ""],
    [
      "Clientes cadastrados",
      number(clients.length),
      "Relacionamentos ativos",
      "grid",
      "",
    ],
    [
      "Valor dos pedidos",
      money(total),
      "Exceto pedidos cancelados",
      "money",
      "featured",
    ],
    [
      "Produtos disponíveis",
      number(products.filter((p) => p.estoque > 0).length),
      "Itens com saldo positivo",
      "box",
      "",
    ],
  ]
    .map(
      ([label, value, note, symbol, extra]) =>
        `<article class="stat ${extra}"><span class="stat-icon">${icon(symbol)}</span><p class="stat-label">${label}</p><div class="stat-value ${extra ? "money-value" : ""}">${value}</div><p class="stat-note">${note}</p></article>`,
    )
    .join("");
  const title = {
      orders: "Pedidos recentes",
      clients: "Clientes",
      products: "Catálogo de produtos",
    }[section],
    description = {
      orders: "Acompanhe cada etapa, da reserva à conclusão.",
      clients: "Mantenha seus contatos organizados.",
      products: "Preços e disponibilidade para os próximos pedidos.",
    }[section];
  document.querySelector("#content").innerHTML =
    `<div class="panel-heading"><div><h2>${title} <span class="pill">${{ orders, clients, products }[section].length}</span></h2><p>${description}</p></div>${section === "orders" ? '<span class="pill">Atualizado pelo servidor</span>' : `<button class="primary" id="new-entity">${icon("plus", 16)}${section === "clients" ? "Novo cliente" : "Novo produto"}</button>`}</div><div class="table-toolbar">${section === "orders" ? `<label for="client-filter">Filtrar por cliente</label><select id="client-filter"><option value="">Todos os clientes</option>${clients.map((c) => `<option value="${c.id}" ${String(c.id) === clientFilter ? "selected" : ""}>${esc(c.nome)}</option>`).join("")}</select>` : `<label class="search-box"><span class="sr-only">Pesquisar cadastro</span>${icon("search", 18)}<input id="search" type="search" placeholder="Pesquisar pelo nome..." value="${esc(search)}"></label>`}</div><div class="table-scroll" tabindex="0" role="region" aria-label="${title}"><table id="data-table"></table></div><div class="table-empty" id="table-empty" hidden>${icon("box", 32)}<h3>Nenhum registro encontrado</h3><p>Cadastre um novo registro ou altere os filtros.</p></div><div class="table-footer"><span id="table-count" role="status"></span><span>Dados fictícios para demonstração</span></div>`;
  renderTable();
}
function renderTable() {
  let rows, head;
  if (section === "orders") {
    rows =
      queriedOrders ??
      orders.filter(
        (o) => !clientFilter || String(o.cliente_id) === clientFilter,
      );
    head =
      '<th>Pedido</th><th>Cliente</th><th>Data</th><th>Status</th><th class="numeric">Total</th><th>Ação</th>';
    document.querySelector("#data-table").innerHTML =
      `<thead><tr>${head}</tr></thead><tbody>${rows.map((o) => `<tr><td><strong>#${String(o.id).padStart(4, "0")}</strong></td><td class="name-cell">${esc(o.cliente_nome)}</td><td style="white-space:nowrap">${dateTime(o.criado_em)}</td><td><span class="badge ${statusClass[o.status]}">${o.status}</span></td><td class="numeric money-total">${money(o.total_centavos)}</td><td><div class="table-actions"><button data-detail="${o.id}" aria-label="Ver pedido ${o.id}">Ver pedido</button></div></td></tr>`).join("")}</tbody>`;
  } else {
    rows = (section === "clients" ? clients : products).filter((r) =>
      r.nome.toLowerCase().includes(search.toLowerCase().trim()),
    );
    head =
      section === "clients"
        ? "<th>Cliente</th><th>E-mail</th><th>Telefone</th><th>Ações</th>"
        : '<th>Produto</th><th class="numeric">Preço unitário</th><th class="numeric">Estoque</th><th>Situação</th><th>Ações</th>';
    document.querySelector("#data-table").innerHTML =
      `<thead><tr>${head}</tr></thead><tbody>${rows.map((r) => `<tr><td class="name-cell">${esc(r.nome)}<small>#${r.id}${section === "products" && r.descricao ? " · " + esc(r.descricao) : ""}</small></td>${section === "clients" ? `<td>${esc(r.email)}</td><td style="white-space:nowrap">${esc(r.telefone) || "—"}</td>` : `<td class="numeric">${money(r.preco_centavos)}</td><td class="numeric stock-number">${number(r.estoque)}</td><td><span class="badge ${r.estoque ? "good" : "bad"}">${r.estoque ? "Disponível" : "Sem estoque"}</span></td>`}<td><div class="table-actions">${section === "clients" ? `<button data-client-orders="${r.id}" aria-label="Pedidos de ${esc(r.nome)}">Pedidos</button>` : ""}<button data-edit="${r.id}" aria-label="Editar ${esc(r.nome)}">Editar</button><button class="danger-text" data-delete="${r.id}" aria-label="Excluir ${esc(r.nome)}">Excluir</button></div></td></tr>`).join("")}</tbody>`;
  }
  document.querySelector("#table-empty").hidden = rows.length > 0;
  document.querySelector("#table-count").textContent =
    `${rows.length} registros exibidos`;
}
function openEntity(id = null) {
  editingId = id;
  formKind = section;
  const data = (section === "clients" ? clients : products).find(
    (r) => r.id === id,
  );
  document.querySelector("#entity-title").textContent =
    `${id ? "Editar" : "Novo"} ${section === "clients" ? "cliente" : "produto"}`;
  document.querySelector("#entity-fields").innerHTML =
    `<label>Nome<input name="nome" required maxlength="120" value="${esc(data?.nome || "")}" placeholder="${section === "clients" ? "Nome do cliente" : "Nome do produto"}"></label>${section === "clients" ? `<label>E-mail<input name="email" type="email" required maxlength="254" value="${esc(data?.email || "")}" placeholder="cliente@example.com"></label><label>Telefone<input name="telefone" maxlength="25" value="${esc(data?.telefone || "")}" placeholder="(11) 98888-0000"></label>` : `<label>Descrição<textarea name="descricao" maxlength="1000">${esc(data?.descricao || "")}</textarea></label><div class="form-row"><label>Preço unitário (R$)<input name="preco" required inputmode="decimal" value="${data ? (data.preco_centavos / 100).toFixed(2).replace(".", ",") : ""}" placeholder="25,50"></label><label>Estoque<input name="estoque" type="number" required min="0" max="1000000" step="1" value="${data?.estoque ?? 0}"></label></div><p class="field-help">O estoque informado será o novo saldo absoluto deste produto.</p>`}<p class="form-error" id="entity-error" role="alert"></p>`;
  document.querySelector("#entity-dialog").showModal();
}
function lineOptions() {
  return products
    .map(
      (p) =>
        `<option value="${p.id}" ${p.estoque === 0 ? "disabled" : ""}>${esc(p.nome)} · ${money(p.preco_centavos)} · ${p.estoque} un.</option>`,
    )
    .join("");
}
function addLine() {
  if (document.querySelectorAll(".item-row").length >= 100) return;
  const row = document.createElement("div");
  row.className = "item-row";
  row.innerHTML = `<label>Produto<select aria-label="Produto do pedido" required><option value="">Selecione...</option>${lineOptions()}</select></label><label>Quantidade<input aria-label="Quantidade do item" type="number" min="1" max="1000000" step="1" value="1" required></label><button type="button" class="icon-button ghost" data-remove-line aria-label="Remover produto do pedido">${icon("close", 18)}</button>`;
  document.querySelector("#order-lines").append(row);
  updateTotal();
}
function updateTotal() {
  let total = 0;
  for (const row of document.querySelectorAll(".item-row")) {
    const p = products.find(
      (p) => p.id === Number(row.querySelector("select").value),
    );
    const input = row.querySelector("input");
    input.max = p ? p.estoque : 1000000;
    if (p) total += p.preco_centavos * Number(input.value || 0);
  }
  document.querySelector("#order-total").textContent = Number.isSafeInteger(
    total,
  )
    ? money(total)
    : "Revise as quantidades";
}
async function openOrder() {
  if (!(await reload())) return;
  if (!clients.length || !products.some((p) => p.estoque > 0)) {
    pageError(
      "Cadastre ao menos um cliente e um produto com estoque antes de criar um pedido.",
    );
    return;
  }
  document.querySelector("#order-error").textContent = "";
  document.querySelector("#order-client").innerHTML = clients
    .map((c) => `<option value="${c.id}">${esc(c.nome)}</option>`)
    .join("");
  document.querySelector("#order-lines").innerHTML = "";
  addLine();
  document.querySelector("#order-dialog").showModal();
}
async function openDetail(id) {
  try {
    selectedOrder = await api.request(`/pedidos/${id}`);
    renderDetail();
    if (!document.querySelector("#detail-dialog").open)
      document.querySelector("#detail-dialog").showModal();
  } catch (error) {
    pageError(error.message);
  }
}
function renderDetail() {
  const o = selectedOrder;
  document.querySelector("#detail-title").textContent =
    `Pedido #${String(o.id).padStart(4, "0")}`;
  document.querySelector("#order-detail").innerHTML =
    `<div class="detail-meta"><div><h3>${esc(o.cliente_nome)}</h3><p>${dateTime(o.criado_em)}</p></div><span class="badge ${statusClass[o.status]}">${o.status}</span></div><div class="table-scroll"><table><thead><tr><th>Produto</th><th class="numeric">Qtd.</th><th class="numeric">Preço</th><th class="numeric">Subtotal</th></tr></thead><tbody>${o.itens.map((i) => `<tr><td class="name-cell">${esc(i.produto_nome)}</td><td class="numeric">${i.quantidade}</td><td class="numeric">${money(i.preco_unitario_centavos)}</td><td class="numeric">${money(i.subtotal_centavos)}</td></tr>`).join("")}</tbody></table></div><div class="summary-total"><span>Total do pedido</span><strong>${money(o.total_centavos)}</strong></div><p class="status-caption">${o.status === "Cancelado" ? "Pedido cancelado. Os produtos foram devolvidos ao estoque." : o.status === "Concluído" ? "Pedido concluído. Os valores originais foram preservados." : "Estoque reservado. Ao cancelar, as quantidades voltam ao catálogo."}</p><p class="form-error" id="status-error" role="alert"></p>`;
  document.querySelector("#detail-actions").innerHTML =
    `${nextStatus[o.status] ? '<button class="ghost left" id="cancel-order">Cancelar pedido</button>' : ""}<button data-close="detail-dialog">Fechar</button>${nextStatus[o.status] ? `<button class="primary" id="advance-order">${icon("check", 17)}${nextLabel[o.status]}</button>` : ""}`;
}
async function changeStatus(status) {
  if (busy) return;
  busy = true;
  document
    .querySelectorAll("#detail-actions button")
    .forEach((b) => (b.disabled = true));
  try {
    selectedOrder = await api.patch(`/pedidos/${selectedOrder.id}/status`, {
      status,
    });
    renderDetail();
    await reload();
    toast(
      `Pedido ${status === "Cancelado" ? "cancelado; estoque devolvido." : status === "Concluído" ? "concluído." : "em separação."}`,
    );
  } catch (error) {
    document.querySelector("#status-error").textContent = error.message;
  } finally {
    busy = false;
    document
      .querySelectorAll("#detail-actions button")
      .forEach((b) => (b.disabled = false));
  }
}
let deleteTarget;
document.addEventListener("click", async (event) => {
  const b = event.target.closest("button");
  if (!b) return;
  if (b.dataset.close) document.querySelector(`#${b.dataset.close}`).close();
  if (b.dataset.nav) {
    section = b.dataset.nav;
    search = "";
    render();
  }
  if (b.dataset.clientOrders) {
    clientFilter = b.dataset.clientOrders;
    queriedOrders = null;
    section = "orders";
    render();
    await filterByClient(clientFilter);
  }
  if (b.dataset.edit) openEntity(Number(b.dataset.edit));
  if (b.dataset.detail) await openDetail(Number(b.dataset.detail));
  if (b.dataset.delete) {
    deleteTarget = { kind: section, id: Number(b.dataset.delete) };
    const name = (section === "clients" ? clients : products).find(
      (r) => r.id === deleteTarget.id,
    ).nome;
    document.querySelector("#delete-description").textContent =
      `Deseja excluir “${name}”?`;
    document.querySelector("#delete-error").textContent = "";
    document.querySelector("#delete-dialog").showModal();
  }
  if (b.id === "new-entity") openEntity();
  if (b.id === "new-order") await openOrder();
  if (b.id === "refresh") await reload();
  if (b.id === "add-line") addLine();
  if (b.hasAttribute("data-remove-line")) {
    b.closest(".item-row").remove();
    updateTotal();
  }
  if (b.id === "advance-order")
    await changeStatus(nextStatus[selectedOrder.status]);
  if (
    b.id === "cancel-order" &&
    confirm("Cancelar este pedido e devolver os produtos ao estoque?")
  )
    await changeStatus("Cancelado");
});
document.addEventListener("input", (event) => {
  if (event.target.id === "search") {
    search = event.target.value;
    renderTable();
  }
  if (event.target.closest("#order-lines")) updateTotal();
});
async function filterByClient(value) {
  clientFilter = value;
  queriedOrders = null;
  renderTable();
  try {
    const result = await api.request(
      value ? `/clientes/${value}/pedidos` : "/pedidos",
    );
    if (clientFilter === value && section === "orders") {
      queriedOrders = result;
      renderTable();
    }
  } catch (error) {
    pageError(error.message);
  }
}
document.addEventListener("change", async (event) => {
  if (event.target.id === "client-filter")
    await filterByClient(event.target.value);
  if (event.target.closest("#order-lines")) updateTotal();
});
document
  .querySelector("#entity-form")
  .addEventListener("submit", async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget)),
      button = document.querySelector("#entity-save");
    if (button.disabled) return;
    button.disabled = true;
    try {
      let data = values;
      if (formKind === "products") {
        if (!/^\d+([,.]\d{1,2})?$/.test(values.preco))
          throw new Error(
            "Preço: informe um valor como 25,50, sem separador de milhar.",
          );
        const [whole, decimal = ""] = values.preco.replace(",", ".").split(".");
        data = {
          nome: values.nome,
          descricao: values.descricao,
          preco_centavos: Number(whole) * 100 + Number(decimal.padEnd(2, "0")),
          estoque: Number(values.estoque),
        };
      }
      const path = formKind === "clients" ? "/clientes" : "/produtos";
      await (editingId
        ? api.update(`${path}/${editingId}`, data)
        : api.create(path, data));
      document.querySelector("#entity-dialog").close();
      await reload();
      toast("Cadastro salvo com sucesso.");
    } catch (error) {
      document.querySelector("#entity-error").textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
document
  .querySelector("#order-form")
  .addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = document.querySelector("#order-save");
    if (button.disabled) return;
    button.disabled = true;
    try {
      const data = {
        cliente_id: Number(document.querySelector("#order-client").value),
        itens: [...document.querySelectorAll(".item-row")].map((row) => ({
          produto_id: Number(row.querySelector("select").value),
          quantidade: Number(row.querySelector("input").value),
        })),
      };
      const order = await api.create("/pedidos", data);
      document.querySelector("#order-dialog").close();
      clientFilter = "";
      section = "orders";
      await reload();
      await openDetail(order.id);
      toast("Pedido criado. Estoque reservado com sucesso.");
    } catch (error) {
      document.querySelector("#order-error").textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
document
  .querySelector("#confirm-delete")
  .addEventListener("click", async (event) => {
    const b = event.currentTarget;
    if (b.disabled) return;
    b.disabled = true;
    try {
      await api.remove(
        `/${deleteTarget.kind === "clients" ? "clientes" : "produtos"}/${deleteTarget.id}`,
      );
      document.querySelector("#delete-dialog").close();
      await reload();
      toast("Registro excluído.");
    } catch (error) {
      document.querySelector("#delete-error").textContent = error.message;
    } finally {
      b.disabled = false;
    }
  });
await reload();
