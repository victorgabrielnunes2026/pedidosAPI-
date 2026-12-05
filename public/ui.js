export const escapeHTML = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function icon(name, size = 20) {
  const paths = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    ticket:
      '<path d="M4 4h16v6a2 2 0 0 0 0 4v6H4v-6a2 2 0 0 0 0-4V4Z"/><path d="M14 7v2m0 3v2m0 3v1"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    reset: '<path d="M3 10a9 9 0 1 1 1 7M3 4v6h6"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    back: '<path d="m14 5-7 7 7 7"/>',
    upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/>',
    file: '<path d="M14 3H5v18h14V8Zm0 0v5h5M8 12h8m-8 4h6"/>',
    chart: '<path d="M4 3v17h17M8 16v-4m5 4V8m5 8V5"/>',
    box: '<path d="m12 3 9 5v9l-9 5-9-5V8Zm0 0L3 8l9 5 9-5m-9 5v9M8 5l9 5"/>',
    trophy:
      '<path d="M8 3h8v6a4 4 0 0 1-8 0V3ZM8 5H4v3a4 4 0 0 0 5 4m7-7h4v3a4 4 0 0 1-5 4m-3 1v6m-4 2h8"/>',
    money:
      '<rect x="2" y="5" width="20" height="14" rx="3"/><circle cx="12" cy="12" r="3"/><path d="M5 12h.01M19 12h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
    shield: '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Zm-4 9 3 3 5-6"/>',
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.grid}</svg>`;
}
export function shell({ name, section, subtitle, content, kind }) {
  return `<a class="skip" href="#main">Pular para o conteúdo</a>
  <aside class="sidebar"><a class="brand" href="./" aria-label="${name}, início"><span class="brand-mark">v<span>.</span></span><span>VICTOR NUNES<small>PORTFÓLIO / DESENVOLVIMENTO</small></span></a>
    <div class="sidebar-label">PROJETO EM DESTAQUE</div><div class="nav-active">${icon(kind)}<span>${section}</span></div>
    <div class="sidebar-note"><span class="mini-icon">${icon(kind, 24)}</span><h2>${name}</h2><p>${subtitle}</p><div class="stack"><span>HTML</span><span>CSS</span><span>JavaScript</span></div><div class="sidebar-divider"></div><small>INTERATIVO. SEM LOGIN.</small></div>
    <div class="sidebar-person"><span class="avatar">VN</span><div>Victor Gabriel Nunes<small>Desenvolvedor júnior</small></div></div>
  </aside><div class="workspace"><header class="topbar"><span>Portfólio <span class="crumb">/</span> <strong>${section}</strong></span><span class="demo-tag">Demonstração interativa</span></header>
  <main id="main">${content}</main><footer><span>Desenvolvido por <strong>Victor Gabriel Nunes</strong></span><a href="mailto:victorgabrielnunes2021@outlook.com">${icon("mail", 16)}victorgabrielnunes2021@outlook.com</a></footer></div><div id="toast" class="toast" role="status" aria-live="polite" hidden></div>`;
}
let toastTimer;
export function toast(message) {
  const node = document.querySelector("#toast");
  node.textContent = message;
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    node.hidden = true;
  }, 5000);
}
