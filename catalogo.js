/* ============================================================
   catalogo.js — lógica de la página index.html
   ============================================================ */

renderNavAuth();

const grid = document.getElementById("grid");
const buscador = document.getElementById("buscador");
const filtroCategoria = document.getElementById("filtroCategoria");

let todosLosVideos = [];
let categoriaActiva = "";

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function tarjetaVideo(v) {
  const posterHtml = v.poster
    ? `<img class="poster" src="${escapeHtml(v.poster)}" alt="Póster de ${escapeHtml(v.titulo)}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'poster-fallback',textContent:'SIN PÓSTER'}))" />`
    : `<div class="poster-fallback">SIN PÓSTER</div>`;

  return `
    <a class="card" href="video.html?id=${encodeURIComponent(v.id)}">
      <span class="tab">${escapeHtml(v.categoria)}</span>
      ${posterHtml}
      <div class="body">
        <h3>${escapeHtml(v.titulo)}</h3>
        <p>${escapeHtml(v.descripcion)}</p>
        <div class="meta">
          <span>${escapeHtml(v.duracion || "—")}</span>
          <span>#${escapeHtml(String(v.id))}</span>
        </div>
      </div>
    </a>
  `;
}

function pintarVideos(lista) {
  if (!lista.length) {
    grid.innerHTML = `<div class="empty-state">No se encontraron videos con esos criterios.</div>`;
    return;
  }
  grid.innerHTML = lista.map(tarjetaVideo).join("");
}

function aplicarFiltrosLocal() {
  const q = buscador.value.trim().toLowerCase();
  const filtrados = todosLosVideos.filter((v) =>
    v.titulo.toLowerCase().includes(q)
  );
  pintarVideos(filtrados);
}

async function cargarCategorias() {
  try {
    const data = await Api.getCategorias();
    const categorias = Array.isArray(data) ? data : data.categorias || [];
    categorias.forEach((c) => {
      const nombre = typeof c === "string" ? c : c.nombre || c.categoria || c.name;
      if (!nombre) return;
      const opt = document.createElement("option");
      opt.value = nombre;
      opt.textContent = nombre;
      filtroCategoria.appendChild(opt);
    });
  } catch (e) {
    // Si el endpoint de categorías falla, se deriva de los videos cargados.
    console.warn("No se pudieron cargar categorías desde la API:", e.message);
  }
}

async function cargarVideos(categoria) {
  grid.innerHTML = `<div class="empty-state">Cargando catálogo…</div>`;
  try {
    const data = categoria
      ? await Api.getVideosPorCategoria(categoria)
      : await Api.getVideos();
    const lista = Array.isArray(data) ? data : data.videos || [];
    todosLosVideos = lista.map(normalizeVideo);

    // Si no había categorías desde el endpoint dedicado, las derivamos.
    if (filtroCategoria.options.length <= 1) {
      const set = new Set(todosLosVideos.map((v) => v.categoria).filter(Boolean));
      set.forEach((nombre) => {
        const opt = document.createElement("option");
        opt.value = nombre;
        opt.textContent = nombre;
        filtroCategoria.appendChild(opt);
      });
    }

    aplicarFiltrosLocal();
  } catch (e) {
    grid.innerHTML = `<div class="empty-state">No se pudo cargar el catálogo.<br>${escapeHtml(e.message)}</div>`;
  }
}

filtroCategoria.addEventListener("change", () => {
  categoriaActiva = filtroCategoria.value;
  cargarVideos(categoriaActiva);
});

buscador.addEventListener("input", aplicarFiltrosLocal);

cargarCategorias();
cargarVideos("");
