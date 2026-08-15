/* ============================================================
   api.js — capa de acceso a la API REST del backend
   Base URL provista en el documento de requerimientos.
   ============================================================ */

const API_BASE = "https://backvideo-hpevgdenh7hygvfm.canadacentral-01.azurewebsites.net";

/**
 * Helper genérico de fetch. Lanza un Error con .status y .data
 * cuando la respuesta no es ok, para poder distinguir 400/401/403/404/500.
 */
async function apiFetch(path, { method = "GET", body, query } = {}) {
  let url = API_BASE + path;
  if (query) {
    const qs = new URLSearchParams(query).toString();
    url += (url.includes("?") ? "&" : "?") + qs;
  }

  let res;
  try {
    res = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (networkErr) {
    const err = new Error(
      "No se pudo contactar al servidor. Verifica tu conexión o que la API esté disponible."
    );
    err.status = 0;
    throw err;
  }

  let data = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    const msg =
      (data && (data.mensaje || data.message || data.error)) ||
      `Error ${res.status} al comunicarse con el servidor.`;
    const err = new Error(msg);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

const Api = {
  // ---------- SERIE I: Autenticación ----------
  registrar({ carne, estudiante, correo, password }) {
    return apiFetch("/api/estudiantes/registrar", {
      method: "POST",
      body: { carne, estudiante, correo, password },
    });
  },

  login({ usuario, password }) {
    return apiFetch("/api/login", {
      method: "POST",
      body: { usuario, password },
    });
  },

  // ---------- SERIE II: Catálogo ----------
  getVideos() {
    return apiFetch("/api/videos");
  },
  getVideo(id) {
    return apiFetch(`/api/videos/${encodeURIComponent(id)}`);
  },
  getCategorias() {
    return apiFetch("/api/videos/categorias");
  },
  getVideosPorCategoria(nombreCategoria) {
    return apiFetch(`/api/videos/categoria/${encodeURIComponent(nombreCategoria)}`);
  },

  // ---------- SERIE III: Interacción ----------
  toggleLike(videoId, carne) {
    return apiFetch(`/api/interaccionvideo/${encodeURIComponent(videoId)}/like`, {
      method: "POST",
      body: { carne },
    });
  },
  comentar(videoId, carne, texto) {
    return apiFetch(`/api/interaccionvideo/${encodeURIComponent(videoId)}/comentario`, {
      method: "POST",
      body: { carne, texto },
    });
  },
  responder(comentarioId, carne, texto) {
    return apiFetch(
      `/api/interaccionvideo/comentario/${encodeURIComponent(comentarioId)}/responder`,
      { method: "POST", body: { carne, texto } }
    );
  },
  eliminarComentario(comentarioId, carne) {
    return apiFetch(`/api/interaccionvideo/comentario/${encodeURIComponent(comentarioId)}`, {
      method: "DELETE",
      query: { carne },
    });
  },
};

/* ============================================================
   Normalización de respuestas
   El documento de requerimientos no especifica los nombres de
   campo exactos que devuelve el backend en las respuestas GET,
   así que estas funciones aceptan varias variantes comunes
   (español/inglés) y las mapean a una forma estable para la UI.
   Si el backend usa otros nombres, ajusta solo estas funciones.
   ============================================================ */

function pick(obj, keys, fallback = undefined) {
  for (const k of keys) {
    if (obj && obj[k] !== undefined && obj[k] !== null && obj[k] !== "") return obj[k];
  }
  return fallback;
}

function normalizeVideo(v) {
  return {
    id: pick(v, ["id", "videoId", "_id"]),
    titulo: pick(v, ["titulo", "title", "nombre"], "Sin título"),
    descripcion: pick(v, ["descripcion", "description", "detalle"], ""),
    duracion: pick(v, ["duracion", "duration", "tiempo"], ""),
    poster: pick(v, ["poster", "posterUrl", "imagen", "thumbnail", "portada"], ""),
    categoria: pick(v, ["categoria", "category", "categoriaNombre"], "General"),
    url: pick(v, ["url", "videoUrl", "enlace", "src", "link"], ""),
    likes: pick(v, ["likes", "totalLikes", "cantidadLikes", "meGusta"], 0),
    likedByUser: pick(v, ["likedByUser", "meGustaUsuario", "liked", "yaLike"], false),
  };
}

function normalizeComentario(c) {
  const respuestasRaw = pick(c, ["respuestas", "replies", "hijos", "comentarios"], []);
  return {
    id: pick(c, ["id", "comentarioId", "_id"]),
    carne: pick(c, ["carne", "autorCarne", "carnetAutor"], ""),
    autor: pick(c, ["autor", "estudiante", "nombreAutor", "usuario"], null),
    texto: pick(c, ["texto", "comentario", "contenido", "mensaje"], ""),
    fecha: pick(c, ["fecha", "createdAt", "fechaCreacion"], ""),
    respuestas: Array.isArray(respuestasRaw) ? respuestasRaw.map(normalizeComentario) : [],
  };
}
