const icons = {
  home: '<svg viewBox="0 0 24 24"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1z"/></svg>',
  users: '<svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m7-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm7-7.5a4 4 0 0 1 0 7.7m2 3.8a4 4 0 0 1 3 3.9V21"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5zm0 0V21m4-14h8m-8 4h8"/></svg>',
  library: '<svg viewBox="0 0 24 24"><path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-7h6v7M3 9l9-6 9 6"/></svg>',
  logout: '<svg viewBox="0 0 24 24"><path d="M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/></svg>',
  menu: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
  person: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14m-7-7h14"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="m16 4 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16z"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M3 6h18m-2 0-.9 14H5.9L5 6m4 0V4h6v2m-5 4v6m4-6v6"/></svg>'
};

document.querySelectorAll("[data-icon]").forEach((el) => {
  el.innerHTML = icons[el.dataset.icon] || "";
});

const DB_NAME = "acervo-biblioteca";
const DB_VERSION = 2;
let db;
let currentPage = "inicio";
let toastTimer;
let searchTerm = "";

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains("clients")) database.createObjectStore("clients", { keyPath: "id" });
      if (!database.objectStoreNames.contains("books")) database.createObjectStore("books", { keyPath: "id" });
      if (!database.objectStoreNames.contains("rentals")) database.createObjectStore("rentals", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function storeRequest(storeName, mode, action, value) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const store = transaction.objectStore(storeName);
    let request;
    if (action === "all") request = store.getAll();
    else if (action === "get") request = store.get(value);
    else if (action === "put") request = store.put(value);
    else request = store.delete(value);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

const records = {
  clients: {
    all: () => storeRequest("clients", "readonly", "all"),
    get: (id) => storeRequest("clients", "readonly", "get", id),
    save: (item) => storeRequest("clients", "readwrite", "put", item),
    remove: (id) => storeRequest("clients", "readwrite", "delete", id)
  },
  books: {
    all: () => storeRequest("books", "readonly", "all"),
    get: (id) => storeRequest("books", "readonly", "get", id),
    save: (item) => storeRequest("books", "readwrite", "put", item),
    remove: (id) => storeRequest("books", "readwrite", "delete", id)
  },
  rentals: {
    all: () => storeRequest("rentals", "readonly", "all"),
    get: (id) => storeRequest("rentals", "readonly", "get", id),
    save: (item) => storeRequest("rentals", "readwrite", "put", item)
  }
};

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function formatCurrency(value) {
  return Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2600);
}

function showError(message) {
  showToast(message);
}

function emptyMessage(message) {
  return `<div class="empty-state">${escapeHtml(message)}</div>`;
}

function pageHeading(eyebrow, title, description, actions = "") {
  return `<div class="page-heading"><div><p class="eyebrow">${eyebrow}</p><h1>${title}</h1><p>${description}</p></div>${actions ? `<div class="heading-actions">${actions}</div>` : ""}</div>`;
}

async function renderPage(page = currentPage) {
  if (page !== currentPage) searchTerm = "";
  currentPage = page;
  document.querySelectorAll(".nav-link[data-page]").forEach((item) => item.classList.toggle("active", item.dataset.page === page));
  document.getElementById("sidebar").classList.remove("open");
  const content = document.getElementById("pageContent");
  try {
    if (page === "clientes") content.innerHTML = await renderClients();
    else if (page === "livros") content.innerHTML = await renderBooks();
    else if (page === "alugueis") content.innerHTML = await renderRentals();
    else content.innerHTML = await renderDashboard();
  } catch (error) {
    console.error("Não foi possível carregar os dados da biblioteca.", error);
    content.innerHTML = `<section class="panel">${emptyMessage("Não foi possível carregar os dados. Feche e abra o aplicativo novamente.")}</section>`;
    showError("Erro ao carregar os dados.");
  }
}

async function renderDashboard() {
  const [clients, books, rentals] = await Promise.all([records.clients.all(), records.books.all(), records.rentals.all()]);
  const totalCopies = books.reduce((sum, book) => sum + availableCopies(book, rentals), 0);
  const recentBooks = [...books].sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)).slice(0, 4);
  const bookRows = recentBooks.length ? recentBooks.map((book) => `
    <div class="recent-row"><span class="recent-cover">${icons.book}</span>
      <span class="recent-info"><strong>${escapeHtml(book.title)}</strong><span>${escapeHtml(book.author || "Autor não informado")}</span></span>
      <span class="recent-qty">${Number(book.quantity || 0)} ${Number(book.quantity || 0) === 1 ? "exemplar" : "exemplares"}</span>
    </div>`).join("") : emptyMessage("Cadastre seu primeiro livro para começar.");
  return `
    ${pageHeading("PAINEL DA BIBLIOTECA", "Visão geral", "Acompanhe seus clientes e o acervo em um só lugar.")}
    <section class="stats-grid">
      <article class="stat-card"><div class="stat-top"><span>Livros cadastrados</span><span class="stat-icon">${icons.book}</span></div><div class="stat-number">${books.length}</div><div class="stat-foot">títulos diferentes no acervo</div></article>
      <article class="stat-card"><div class="stat-top"><span>Exemplares disponíveis</span><span class="stat-icon">${icons.library}</span></div><div class="stat-number">${totalCopies}</div><div class="stat-foot">unidades livres para aluguel</div></article>
      <article class="stat-card"><div class="stat-top"><span>Clientes cadastrados</span><span class="stat-icon">${icons.users}</span></div><div class="stat-number">${clients.length}</div><div class="stat-foot">pessoas na sua biblioteca</div></article>
    </section>
    <section class="dashboard-grid">
      <article class="panel"><div class="panel-header"><h2>Livros do acervo</h2><button class="text-button" data-go="livros">Ver todos →</button></div><div class="recent-list">${bookRows}</div></article>
      <article class="panel"><div class="panel-header"><h2>Acesso rápido</h2></div>
        <div class="quick-actions">
          <button class="quick-action" data-action="new-client"><span class="quick-action-icon">${icons.person}</span><span class="quick-action-copy"><strong>Cadastrar cliente</strong><span>Adicionar uma pessoa à biblioteca</span></span></button>
          <button class="quick-action" data-action="new-book"><span class="quick-action-icon">${icons.plus}</span><span class="quick-action-copy"><strong>Cadastrar livro</strong><span>Adicionar um título ao acervo</span></span></button>
          <button class="quick-action" data-action="new-rental"><span class="quick-action-icon">${icons.book}</span><span class="quick-action-copy"><strong>Registrar aluguel</strong><span>Selecionar cliente, livro e pagamento</span></span></button>
          <button class="quick-action" data-go="clientes"><span class="quick-action-icon">${icons.users}</span><span class="quick-action-copy"><strong>Gerenciar clientes</strong><span>Consultar e atualizar cadastros</span></span></button>
        </div>
      </article>
    </section>`;
}

function personDisplay(client) {
  const image = client.photo
    ? `<img class="person-photo" src="${client.photo}" alt="">`
    : `<span class="person-photo">${escapeHtml((client.name || "?").trim().charAt(0).toUpperCase())}</span>`;
  return `<div class="person-cell">${image}<span><span class="person-name">${escapeHtml(client.name)}</span><span class="person-sub">${escapeHtml(client.email || "Sem e-mail")}</span></span></div>`;
}

async function renderClients() {
  const clients = (await records.clients.all()).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const filtered = clients.filter((client) => `${client.name} ${client.cpf} ${client.phone} ${client.email}`.toLowerCase().includes(searchTerm.toLowerCase()));
  const rows = filtered.length ? filtered.map((client) => `<tr>
    <td>${personDisplay(client)}</td><td>${escapeHtml(client.cpf || "—")}</td><td>${escapeHtml(client.phone || "—")}</td>
    <td><span class="pill ${client.student ? "" : "neutral"}">${client.student ? "Estudante · meia" : "Integral"}</span></td>
    <td><div class="row-actions"><button class="icon-button" data-edit-client="${client.id}" aria-label="Editar ${escapeHtml(client.name)}" title="Editar">${icons.edit}</button><button class="icon-button danger" data-delete-client="${client.id}" aria-label="Excluir ${escapeHtml(client.name)}" title="Excluir">${icons.trash}</button></div></td>
  </tr>`).join("") : `<tr><td class="table-empty" colspan="5">${clients.length ? "Nenhum cliente corresponde à busca." : "Nenhum cliente cadastrado ainda."}</td></tr>`;
  return `
    ${pageHeading("CADASTROS", "Clientes", `${clients.length} ${clients.length === 1 ? "cliente cadastrado" : "clientes cadastrados"}.`, `<button class="button button-dark" data-action="new-client">${icons.plus} Novo cliente</button>`)}
    <section class="panel">
      <div class="toolbar" style="padding: 14px 14px 0"><label class="search-box"><span>${icons.search}</span><input id="searchInput" type="search" placeholder="Buscar por nome, CPF ou telefone..." value="${escapeHtml(searchTerm)}"></label></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Cliente</th><th>CPF</th><th>Telefone</th><th>Categoria</th><th style="text-align:right">Ações</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="table-footer">${filtered.length} ${filtered.length === 1 ? "resultado" : "resultados"}</div>
    </section>`;
}

async function renderBooks() {
  const books = (await records.books.all()).sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
  const filtered = books.filter((book) => `${book.title} ${book.author} ${book.shelf}`.toLowerCase().includes(searchTerm.toLowerCase()));
  const rows = filtered.length ? filtered.map((book) => `<tr>
    <td><div class="book-cell"><span class="book-thumb">${icons.book}</span><span><span class="book-name">${escapeHtml(book.title)}</span><span class="book-sub">${escapeHtml(book.author || "Autor não informado")}</span></span></div></td>
    <td>${escapeHtml(book.shelf || "—")}</td><td>${Number(book.quantity || 0)}</td><td>${formatCurrency(book.priceFull)}</td><td>${formatCurrency(book.priceHalf)}</td>
    <td><div class="row-actions"><button class="icon-button" data-edit-book="${book.id}" aria-label="Editar ${escapeHtml(book.title)}" title="Editar">${icons.edit}</button><button class="icon-button danger" data-delete-book="${book.id}" aria-label="Excluir ${escapeHtml(book.title)}" title="Excluir">${icons.trash}</button></div></td>
  </tr>`).join("") : `<tr><td class="table-empty" colspan="6">${books.length ? "Nenhum livro corresponde à busca." : "Nenhum livro cadastrado ainda."}</td></tr>`;
  return `
    ${pageHeading("ACERVO", "Livros", `${books.length} ${books.length === 1 ? "título cadastrado" : "títulos cadastrados"}.`, `<button class="button button-dark" data-action="new-book">${icons.plus} Novo livro</button>`)}
    <section class="panel">
      <div class="toolbar" style="padding: 14px 14px 0"><label class="search-box"><span>${icons.search}</span><input id="searchInput" type="search" placeholder="Buscar por título, autor ou prateleira..." value="${escapeHtml(searchTerm)}"></label></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Livro</th><th>Prateleira</th><th>Quantidade</th><th>Inteira</th><th>Meia</th><th style="text-align:right">Ações</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="table-footer">${filtered.length} ${filtered.length === 1 ? "resultado" : "resultados"}</div>
    </section>`;
}

function activeRentalCount(bookId, rentals) {
  return rentals.filter((rental) => rental.bookId === bookId && !rental.returnedAt).length;
}

function availableCopies(book, rentals) {
  return Math.max(0, Number(book.quantity || 0) - activeRentalCount(book.id, rentals));
}

function formatDate(timestamp) {
  return new Date(timestamp).toLocaleDateString("pt-BR");
}

async function renderRentals() {
  const [rentals, clients, books] = await Promise.all([records.rentals.all(), records.clients.all(), records.books.all()]);
  const sortedRentals = rentals.sort((a, b) => b.createdAt - a.createdAt);
  const rows = sortedRentals.length ? sortedRentals.map((rental) => {
    const active = !rental.returnedAt;
    return `<tr>
      <td>${escapeHtml(rental.clientName)}</td>
      <td>${escapeHtml(rental.bookTitle)}</td>
      <td>${formatDate(rental.createdAt)}</td>
      <td>${formatCurrency(rental.amount)}</td>
      <td>${rental.paymentMethod === "cash" ? "Dinheiro" : "Pix"}</td>
      <td><span class="pill ${active ? "" : "neutral"}">${active ? "Alugado" : "Devolvido"}</span></td>
      <td><div class="row-actions">${active ? `<button class="button button-light return-button" data-return-rental="${escapeHtml(rental.id)}">Registrar devolução</button>` : "—"}</div></td>
    </tr>`;
  }).join("") : `<tr><td class="table-empty" colspan="7">Nenhum aluguel registrado ainda.</td></tr>`;
  const activeCount = sortedRentals.filter((rental) => !rental.returnedAt).length;
  const availableCount = books.reduce((sum, book) => sum + availableCopies(book, rentals), 0);
  return `
    ${pageHeading("EMPRÉSTIMOS", "Aluguéis", `${activeCount} ${activeCount === 1 ? "livro alugado" : "livros alugados"} · ${availableCount} exemplares disponíveis.`, `<button class="button button-dark" data-action="new-rental">${icons.plus} Novo aluguel</button>`)}
    <section class="panel">
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Cliente</th><th>Livro</th><th>Data</th><th>Valor pago</th><th>Pagamento</th><th>Status</th><th style="text-align:right">Ação</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="table-footer">${sortedRentals.length} ${sortedRentals.length === 1 ? "registro" : "registros"}</div>
    </section>`;
}

function openModal(title, eyebrow, html) {
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalEyebrow").textContent = eyebrow;
  document.getElementById("modalContent").innerHTML = html;
  document.getElementById("modalBackdrop").classList.remove("hidden");
  document.body.style.overflow = "hidden";
  document.querySelector("#modalContent input:not([type=hidden]), #modalContent textarea")?.focus();
}

function closeModal() {
  document.getElementById("modalBackdrop").classList.add("hidden");
  document.body.style.overflow = "";
}

function clientForm(client = {}) {
  const editing = Boolean(client.id);
  const photo = client.photo ? `<img src="${client.photo}" alt="Foto do cliente">` : icons.person;
  return `
    <form id="clientForm" data-id="${escapeHtml(client.id || "")}">
      <div class="form-grid">
        <div class="field full"><label>Foto do rosto <span class="optional">(opcional)</span></label>
          <div class="photo-field"><span class="photo-preview" id="photoPreview">${photo}</span>
            <span class="photo-control"><strong>Foto do cliente</strong><small>JPG ou PNG. A imagem fica salva neste dispositivo.</small><label class="file-button">Escolher foto<input id="photoInput" type="file" accept="image/*" capture="user"></label></span>
          </div>
        </div>
        <div class="field full"><label for="clientName">Nome completo *</label><input id="clientName" name="name" required maxlength="100" value="${escapeHtml(client.name || "")}" placeholder="Nome e sobrenome"></div>
        <div class="field"><label for="clientCpf">CPF</label><input id="clientCpf" name="cpf" maxlength="14" value="${escapeHtml(client.cpf || "")}" placeholder="000.000.000-00"></div>
        <div class="field"><label for="clientPhone">Telefone</label><input id="clientPhone" name="phone" maxlength="16" value="${escapeHtml(client.phone || "")}" placeholder="(00) 00000-0000"></div>
        <div class="field full"><label for="clientEmail">E-mail</label><input id="clientEmail" name="email" type="email" maxlength="120" value="${escapeHtml(client.email || "")}" placeholder="cliente@email.com"></div>
        <div class="field full"><label for="clientAddress">Endereço</label><input id="clientAddress" name="address" maxlength="180" value="${escapeHtml(client.address || "")}" placeholder="Rua, número, bairro, cidade"></div>
        <div class="field full"><label class="check-row"><input id="clientStudent" name="student" type="checkbox" ${client.student ? "checked" : ""}><span><strong>Cliente estudante</strong><span>Tem direito ao valor de meia-entrada nos livros.</span></span></label></div>
        <div class="field full ${client.student ? "" : "hidden"}" id="studentFields"><div class="student-fields">
          <div class="field"><label for="studentInstitution">Instituição de ensino</label><input id="studentInstitution" name="institution" maxlength="100" value="${escapeHtml(client.institution || "")}" placeholder="Nome da escola ou faculdade"></div>
          <div class="field"><label for="studentId">Matrícula / identificação</label><input id="studentId" name="studentId" maxlength="40" value="${escapeHtml(client.studentId || "")}" placeholder="Número de matrícula"></div>
        </div></div>
      </div>
      <div class="form-actions"><button type="button" class="button button-light" data-close-modal>Cancelar</button><button type="submit" class="button button-dark">${editing ? "Salvar alterações" : "Cadastrar cliente"}</button></div>
    </form>`;
}

function bookForm(book = {}) {
  const editing = Boolean(book.id);
  return `
    <form id="bookForm" data-id="${escapeHtml(book.id || "")}">
      <div class="form-grid">
        <div class="field full"><label for="bookTitle">Nome do livro *</label><input id="bookTitle" name="title" required maxlength="150" value="${escapeHtml(book.title || "")}" placeholder="Título do livro"></div>
        <div class="field full"><label for="bookAuthor">Autor(es)</label><input id="bookAuthor" name="author" maxlength="150" value="${escapeHtml(book.author || "")}" placeholder="Nome do autor ou autores"></div>
        <div class="field full"><label for="bookDescription">Descrição <span class="optional">(opcional)</span></label><textarea id="bookDescription" name="description" maxlength="1200" placeholder="Sinopse ou observações sobre o livro">${escapeHtml(book.description || "")}</textarea></div>
        <div class="field"><label for="bookPriceFull">Valor inteiro (R$) *</label><input id="bookPriceFull" name="priceFull" type="number" min="0" step="0.01" required value="${escapeHtml(book.priceFull ?? "")}" placeholder="0,00"></div>
        <div class="field"><label for="bookPriceHalf">Valor meia (R$) *</label><input id="bookPriceHalf" name="priceHalf" type="number" min="0" step="0.01" required value="${escapeHtml(book.priceHalf ?? "")}" placeholder="0,00"></div>
        <div class="field"><label for="bookShelf">Prateleira</label><input id="bookShelf" name="shelf" maxlength="30" value="${escapeHtml(book.shelf || "")}" placeholder="Ex.: A-03"></div>
        <div class="field"><label for="bookQuantity">Quantidade de exemplares *</label><input id="bookQuantity" name="quantity" type="number" min="0" step="1" required value="${escapeHtml(book.quantity ?? 0)}" placeholder="0"></div>
      </div>
      <div class="form-actions"><button type="button" class="button button-light" data-close-modal>Cancelar</button><button type="submit" class="button button-dark">${editing ? "Salvar alterações" : "Cadastrar livro"}</button></div>
    </form>`;
}

async function rentalForm() {
  const [clients, books, rentals] = await Promise.all([records.clients.all(), records.books.all(), records.rentals.all()]);
  const availableBooks = books.filter((book) => availableCopies(book, rentals) > 0);
  const clientOptions = clients.sort((a, b) => a.name.localeCompare(b.name, "pt-BR")).map((client) =>
    `<option value="${escapeHtml(client.id)}" data-student="${client.student ? "true" : "false"}">${escapeHtml(client.name)}${client.student ? " · estudante" : ""}</option>`
  ).join("");
  const bookOptions = availableBooks.sort((a, b) => a.title.localeCompare(b.title, "pt-BR")).map((book) =>
    `<option value="${escapeHtml(book.id)}" data-full="${Number(book.priceFull || 0)}" data-half="${Number(book.priceHalf || 0)}">${escapeHtml(book.title)} · ${availableCopies(book, rentals)} disponível(is)</option>`
  ).join("");
  const canRent = clients.length > 0 && availableBooks.length > 0;
  return `
    <form id="rentalForm">
      <div class="form-grid">
        <div class="field full"><label for="rentalClient">Cliente *</label><select id="rentalClient" name="clientId" required ${clients.length ? "" : "disabled"}><option value="">${clients.length ? "Selecione o cliente" : "Cadastre um cliente primeiro"}</option>${clientOptions}</select></div>
        <div class="field full"><label for="rentalBook">Livro disponível *</label><select id="rentalBook" name="bookId" required ${availableBooks.length ? "" : "disabled"}><option value="">${availableBooks.length ? "Selecione o livro" : "Não há exemplares disponíveis"}</option>${bookOptions}</select></div>
        <div class="field full"><div class="rental-price"><span>Valor do aluguel</span><strong id="rentalAmount">Selecione o cliente e o livro</strong><small id="rentalPriceType">Cliente estudante tem direito ao valor meia cadastrado.</small></div></div>
        <div class="field full"><label for="paymentMethod">Forma de pagamento *</label><select id="paymentMethod" name="paymentMethod" required><option value="pix">Pix</option><option value="cash">Dinheiro</option></select></div>
        <div class="field full hidden" id="cashPaymentField"><label for="cashReceived">Valor recebido (R$) *</label><input id="cashReceived" name="cashReceived" type="number" min="0" step="0.01" placeholder="0,00"><div class="change-summary">Troco: <strong id="cashChange">R$ 0,00</strong></div></div>
        ${canRent ? "" : `<div class="field full"><p class="form-note">${clients.length ? "Cadastre livros ou aumente a quantidade disponível para registrar um aluguel." : "Cadastre ao menos um cliente para registrar um aluguel."}</p></div>`}
      </div>
      <div class="form-actions"><button type="button" class="button button-light" data-close-modal>Cancelar</button><button type="submit" class="button button-dark" ${canRent ? "" : "disabled"}>Confirmar aluguel</button></div>
    </form>`;
}

function rentalAmountFromForm() {
  const clientSelect = document.getElementById("rentalClient");
  const bookSelect = document.getElementById("rentalBook");
  const client = clientSelect?.selectedOptions[0];
  const book = bookSelect?.selectedOptions[0];
  if (!client?.value || !book?.value) return null;
  return Number(client.dataset.student === "true" ? book.dataset.half : book.dataset.full);
}

function updateRentalPrice() {
  const amount = rentalAmountFromForm();
  const client = document.getElementById("rentalClient")?.selectedOptions[0];
  const amountElement = document.getElementById("rentalAmount");
  const typeElement = document.getElementById("rentalPriceType");
  if (amountElement) amountElement.textContent = amount === null ? "Selecione o cliente e o livro" : formatCurrency(amount);
  if (typeElement && client?.value) typeElement.textContent = client.dataset.student === "true" ? "Valor meia para cliente estudante." : "Valor inteiro.";
  updateCashChange();
}

function updateCashChange() {
  const changeElement = document.getElementById("cashChange");
  if (!changeElement) return;
  const amount = rentalAmountFromForm();
  const received = Number(document.getElementById("cashReceived")?.value || 0);
  changeElement.textContent = formatCurrency(amount === null ? 0 : Math.max(0, received - amount));
}

function makeId() {
  return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function imageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não foi possível ler a foto."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("O arquivo selecionado não é uma imagem válida."));
      image.onload = () => {
        const size = 360;
        const scale = Math.min(1, size / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.76));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

document.getElementById("loginForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  if (form.get("username").trim() !== "admin" || form.get("password") !== "biblioteca123") {
    document.getElementById("loginError").textContent = "Usuário ou senha incorretos.";
    return;
  }
  sessionStorage.setItem("acervo-authenticated", "true");
  document.getElementById("loginError").textContent = "";
  showApp();
});

function showApp() {
  document.getElementById("loginScreen").classList.add("hidden");
  document.getElementById("app").classList.remove("hidden");
  renderPage();
}

document.getElementById("logoutButton").addEventListener("click", () => {
  sessionStorage.removeItem("acervo-authenticated");
  document.getElementById("app").classList.add("hidden");
  document.getElementById("loginScreen").classList.remove("hidden");
  document.getElementById("loginForm").reset();
});

document.addEventListener("click", async (event) => {
  const target = event.target.closest("button, a");
  if (!target) return;
  if (target.dataset.page) await renderPage(target.dataset.page);
  if (target.dataset.pageLink) await renderPage(target.dataset.pageLink);
  if (target.dataset.go) await renderPage(target.dataset.go);
  if (target.dataset.action === "new-client") openModal("Novo cliente", "CADASTRO DE CLIENTE", clientForm());
  if (target.dataset.action === "new-book") openModal("Novo livro", "CADASTRO DE LIVRO", bookForm());
  if (target.dataset.action === "new-rental") {
    try { openModal("Novo aluguel", "REGISTRAR ALUGUEL", await rentalForm()); }
    catch (error) { console.error(error); showError("Não foi possível carregar os dados para o aluguel."); }
  }
  if (target.hasAttribute("data-close-modal") || target.id === "closeModal") closeModal();
  if (target.id === "mobileMenu") document.getElementById("sidebar").classList.toggle("open");
  if (target.dataset.editClient) {
    try {
      const client = await records.clients.get(target.dataset.editClient);
      if (client) openModal("Editar cliente", "ATUALIZAÇÃO DE CADASTRO", clientForm(client));
    } catch (error) { console.error(error); showError("Não foi possível abrir o cadastro."); }
  }
  if (target.dataset.editBook) {
    try {
      const book = await records.books.get(target.dataset.editBook);
      if (book) openModal("Editar livro", "ATUALIZAÇÃO DO ACERVO", bookForm(book));
    } catch (error) { console.error(error); showError("Não foi possível abrir o livro."); }
  }
  if (target.dataset.deleteClient) {
    const client = await records.clients.get(target.dataset.deleteClient);
    if (client && window.confirm(`Excluir o cadastro de ${client.name}? Esta ação não pode ser desfeita.`)) {
      try { await records.clients.remove(client.id); await renderPage("clientes"); showToast("Cliente excluído."); }
      catch (error) { console.error(error); showError("Não foi possível excluir o cliente."); }
    }
  }
  if (target.dataset.deleteBook) {
    const book = await records.books.get(target.dataset.deleteBook);
    if (book && window.confirm(`Excluir "${book.title}" do acervo? Esta ação não pode ser desfeita.`)) {
      try {
        const rentals = await records.rentals.all();
        if (activeRentalCount(book.id, rentals)) { showError("Devolva os exemplares alugados antes de excluir este livro."); return; }
        await records.books.remove(book.id);
        await renderPage("livros");
        showToast("Livro excluído do acervo.");
      }
      catch (error) { console.error(error); showError("Não foi possível excluir o livro."); }
    }
  }
  if (target.dataset.returnRental) {
    try {
      const rental = await records.rentals.get(target.dataset.returnRental);
      if (rental && !rental.returnedAt) {
        rental.returnedAt = Date.now();
        await records.rentals.save(rental);
        await renderPage("alugueis");
        showToast("Devolução registrada; exemplar disponível para novo aluguel.");
      }
    } catch (error) { console.error(error); showError("Não foi possível registrar a devolução."); }
  }
});

document.getElementById("modalBackdrop").addEventListener("click", (event) => {
  if (event.target.id === "modalBackdrop") closeModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeModal();
});

document.addEventListener("input", async (event) => {
  if (event.target.id === "searchInput") {
    searchTerm = event.target.value.trim();
    const position = event.target.selectionStart;
    await renderPage(currentPage);
    const input = document.getElementById("searchInput");
    input.focus();
    input.setSelectionRange(position, position);
  }
});

document.addEventListener("change", async (event) => {
  if (event.target.id === "clientStudent") document.getElementById("studentFields").classList.toggle("hidden", !event.target.checked);
  if (event.target.id === "rentalClient" || event.target.id === "rentalBook") updateRentalPrice();
  if (event.target.id === "paymentMethod") {
    const isCash = event.target.value === "cash";
    document.getElementById("cashPaymentField").classList.toggle("hidden", !isCash);
    document.getElementById("cashReceived").required = isCash;
    updateCashChange();
  }
  if (event.target.id === "photoInput" && event.target.files[0]) {
    try {
      const photo = await imageToDataUrl(event.target.files[0]);
      document.getElementById("photoPreview").innerHTML = `<img src="${photo}" alt="Prévia da foto">`;
      document.getElementById("clientForm").dataset.photo = photo;
    } catch (error) { console.error(error); showError(error.message); }
  }
});

document.addEventListener("input", (event) => {
  if (event.target.id === "cashReceived") updateCashChange();
});

document.addEventListener("submit", async (event) => {
  if (event.target.id === "clientForm") {
    event.preventDefault();
    const form = new FormData(event.target);
    const id = event.target.dataset.id;
    try {
      const previous = id ? await records.clients.get(id) : null;
      const client = {
        id: id || makeId(),
        name: form.get("name").trim(),
        cpf: form.get("cpf").trim(),
        phone: form.get("phone").trim(),
        email: form.get("email").trim(),
        address: form.get("address").trim(),
        student: form.get("student") === "on",
        institution: form.get("institution").trim(),
        studentId: form.get("studentId").trim(),
        photo: event.target.dataset.photo || previous?.photo || "",
        createdAt: previous?.createdAt || Date.now(),
        updatedAt: Date.now()
      };
      await records.clients.save(client);
      closeModal();
      await renderPage(currentPage);
      showToast(id ? "Cadastro do cliente atualizado." : "Cliente cadastrado.");
    } catch (error) { console.error(error); showError("Não foi possível salvar o cliente."); }
  }
  if (event.target.id === "bookForm") {
    event.preventDefault();
    const form = new FormData(event.target);
    const id = event.target.dataset.id;
    try {
      const previous = id ? await records.books.get(id) : null;
      const book = {
        id: id || makeId(),
        title: form.get("title").trim(),
        author: form.get("author").trim(),
        description: form.get("description").trim(),
        priceFull: Number(form.get("priceFull")),
        priceHalf: Number(form.get("priceHalf")),
        shelf: form.get("shelf").trim(),
        quantity: Number(form.get("quantity")),
        createdAt: previous?.createdAt || Date.now(),
        updatedAt: Date.now()
      };
      const activeRentals = await records.rentals.all();
      if (book.quantity < activeRentalCount(book.id, activeRentals)) {
        showError("A quantidade não pode ser menor que os exemplares atualmente alugados.");
        return;
      }
      await records.books.save(book);
      closeModal();
      await renderPage(currentPage);
      showToast(id ? "Livro atualizado no acervo." : "Livro cadastrado no acervo.");
    } catch (error) { console.error(error); showError("Não foi possível salvar o livro."); }
  }
  if (event.target.id === "rentalForm") {
    event.preventDefault();
    const form = new FormData(event.target);
    const clientId = form.get("clientId");
    const bookId = form.get("bookId");
    const paymentMethod = form.get("paymentMethod");
    try {
      const [client, book, rentals] = await Promise.all([
        records.clients.get(clientId),
        records.books.get(bookId),
        records.rentals.all()
      ]);
      if (!client || !book) { showError("Selecione um cliente e um livro válidos."); return; }
      if (availableCopies(book, rentals) < 1) { showError("Não há exemplares disponíveis deste livro."); return; }
      const amount = Number(client.student ? book.priceHalf : book.priceFull);
      const cashReceived = Number(form.get("cashReceived") || 0);
      if (paymentMethod === "cash" && cashReceived < amount) {
        showError("O valor recebido precisa ser igual ou maior que o valor do aluguel.");
        document.getElementById("cashReceived").focus();
        return;
      }
      const rental = {
        id: makeId(),
        clientId: client.id,
        clientName: client.name,
        bookId: book.id,
        bookTitle: book.title,
        amount,
        paymentMethod,
        cashReceived: paymentMethod === "cash" ? cashReceived : null,
        change: paymentMethod === "cash" ? Math.round((cashReceived - amount) * 100) / 100 : 0,
        createdAt: Date.now(),
        returnedAt: null
      };
      await records.rentals.save(rental);
      closeModal();
      await renderPage("alugueis");
      showToast(`Aluguel registrado. ${paymentMethod === "cash" ? `Troco: ${formatCurrency(rental.change)}.` : "Pagamento via Pix."}`);
    } catch (error) { console.error(error); showError("Não foi possível registrar o aluguel."); }
  }
});

document.getElementById("editLibraryName").addEventListener("click", () => {
  const currentName = localStorage.getItem("acervo-library-name") || "Minha biblioteca";
  const name = window.prompt("Nome da biblioteca:", currentName);
  if (name && name.trim()) {
    localStorage.setItem("acervo-library-name", name.trim());
    updateLibraryName();
  }
});

function updateLibraryName() {
  const name = localStorage.getItem("acervo-library-name") || "Minha biblioteca";
  document.getElementById("editLibraryName").innerHTML = `${escapeHtml(name)} <span aria-hidden="true">✎</span>`;
  document.getElementById("sidebarLibraryName").textContent = name;
  document.title = `${name} — Acervo`;
}

async function start() {
  updateLibraryName();
  try {
    db = await openDatabase();
    if (sessionStorage.getItem("acervo-authenticated") === "true") showApp();
  } catch (error) {
    console.error("Não foi possível iniciar o banco de dados local.", error);
    document.getElementById("loginError").textContent = "Não foi possível abrir o armazenamento local. Tente usar o Chrome ou Edge.";
  }
}

start();
