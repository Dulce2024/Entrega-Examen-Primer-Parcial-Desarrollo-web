/* ============================================================
   auth.js — sesión de usuario y reglas de validación de negocio
   ============================================================ */

const SESSION_KEY = "videoteca_sesion";

const RX_CARNE = /^\d{4}-\d{2}-\d{5}$/;           // 0000-00-00000
const RX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;    // usuario@dominio.com
const RX_PIN = /^\d{4,}$/;                          // solo dígitos, min 4

function esCarneValido(v) {
  return RX_CARNE.test(String(v || "").trim());
}
function esCorreoValido(v) {
  return RX_CORREO.test(String(v || "").trim());
}
function esPinValido(v) {
  return RX_PIN.test(String(v || "").trim());
}
function esUsuarioLoginValido(v) {
  const val = String(v || "").trim();
  return esCarneValido(val) || esCorreoValido(val);
}

function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function setSession(data) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(data));
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

function isLoggedIn() {
  return !!getSession();
}

/**
 * Redirige a login.html si no hay sesión, guardando la página
 * actual para volver luego del login.
 */
function requireAuthRedirect() {
  if (!isLoggedIn()) {
    const back = encodeURIComponent(location.pathname + location.search);
    location.href = `login.html?redirect=${back}`;
    return true;
  }
  return false;
}

/**
 * Pinta el estado de la barra de navegación (invitado vs. autenticado)
 * en cualquier página que incluya un contenedor #navAuth.
 */
function renderNavAuth() {
  const el = document.getElementById("navAuth");
  if (!el) return;
  const sesion = getSession();
  if (sesion) {
    el.innerHTML = `
      <span class="user-chip">${sesion.estudiante || sesion.carne}</span>
      <button id="btnLogout" class="pill ghost">Cerrar sesión</button>
    `;
    document.getElementById("btnLogout").addEventListener("click", () => {
      clearSession();
      location.href = "index.html";
    });
  } else {
    el.innerHTML = `
      <a class="pill ghost" href="login.html">Iniciar sesión</a>
      <a class="pill" href="registro.html">Registrarme</a>
    `;
  }
}

/* ---------------- Normalización de datos para la API ---------------- */

function normalizeVideo(v) {
  if (!v) return {};
  return {
    id: v.id || v.id_video || v.videoId,
    titulo: v.titulo || v.title || "Sin título",
    descripcion: v.descripcion || v.description || "",
    categoria: v.categoria || v.category || "General",
    duracion: v.duracion || v.duration || "",
    url: v.url || v.url_video || v.link || v.embed || "",
    likes: v.likes ?? v.totalLikes ?? 0,
    likedByUser: !!(v.likedByUser || v.liked)
  };
}

function normalizeComentario(c) {
  if (!c) return {};
  const respuestas = c.respuestas || c.replies || [];
  return {
    id: c.id || c.id_comentario || c.commentId,
    carne: c.carne || c.carnet || c.autor_carne || "",
    autor: c.autor || c.estudiante || c.nombre || c.carne || "Estudiante",
    texto: c.texto || c.comment || c.contenido || "",
    fecha: c.fecha || c.createdAt || "",
    respuestas: Array.isArray(respuestas) ? respuestas.map(normalizeComentario) : []
  };
}