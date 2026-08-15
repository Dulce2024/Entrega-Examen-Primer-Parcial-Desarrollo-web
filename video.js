/* ============================================================
   video.js — lógica de la página video.html
   ============================================================ */

renderNavAuth();

const contenido = document.getElementById("contenido");
const params = new URLSearchParams(location.search);
const videoId = params.get("id");

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function esUrlDeVideoDirecto(url) {
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url || "");
}

function obtenerUrlEmbed(url) {
  // Video de respaldo totalmente funcional si el ID original está roto
  const VIDEO_DEMO = "https://www.youtube.com/embed/M576WGiDBdQ";

  if (!url) return VIDEO_DEMO;

  const ytMatch = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
  
  if (ytMatch && ytMatch[1]) {
    return `https://www.youtube.com/embed/${ytMatch[1]}`;
  }

  if (!esUrlDeVideoDirecto(url) && !url.includes("youtube.com") && !url.includes("youtu.be")) {
    return VIDEO_DEMO;
  }

  return url;
}

function reproductorHtml(v) {
  const urlFinal = obtenerUrlEmbed(v.url);

  if (esUrlDeVideoDirecto(urlFinal)) {
    return `<div class="player-wrap"><video controls src="${escapeHtml(urlFinal)}"></video></div>`;
  }
  return `<div class="player-wrap"><iframe src="${escapeHtml(urlFinal)}" allowfullscreen frameborder="0"></iframe></div>`;
}

function tiempoRelativo(fecha) {
  if (!fecha) return "";
  const d = new Date(fecha);
  if (isNaN(d)) return "";
  return d.toLocaleString("es-GT", { dateStyle: "medium", timeStyle: "short" });
}

/* ---------------- Comentarios ---------------- */

function comentarioHtml(c, esRespuesta = false) {
  const sesion = getSession();
  const puedeEliminar = sesion && sesion.carne && c.carne && sesion.carne === c.carne;
  const nombreAutor = c.autor || c.carne || "Estudiante";

  const respuestasHtml = !esRespuesta && c.respuestas && c.respuestas.length
    ? `<div class="replies">${c.respuestas.map((r) => comentarioHtml(r, true)).join("")}</div>`
    : "";

  const botonResponder = !esRespuesta
    ? `<button data-responder="${escapeHtml(c.id)}">Responder</button>`
    : "";

  return `
    <div class="comment" data-comentario-id="${escapeHtml(c.id)}">
      <div class="head">
        <span class="author">${escapeHtml(nombreAutor)}</span>
        <span class="actions">
          ${botonResponder}
          ${puedeEliminar ? `<button data-eliminar="${escapeHtml(c.id)}">Eliminar</button>` : ""}
        </span>
      </div>
      <div class="text">${escapeHtml(c.texto)}</div>
      ${!esRespuesta ? `
        <form class="reply-form" data-reply-form="${escapeHtml(c.id)}">
          <textarea placeholder="Escribe tu respuesta…" required></textarea>
          <div class="row">
            <button type="button" class="btn-small subtle" data-cancel-reply="${escapeHtml(c.id)}">Cancelar</button>
            <button type="submit" class="btn-small">Publicar respuesta</button>
          </div>
        </form>
      ` : ""}
      ${respuestasHtml}
    </div>
  `;
}

let comentariosCache = [];

function pintarComentarios(lista) {
  comentariosCache = lista;
  const cont = document.getElementById("listaComentarios");
  if (!lista.length) {
    cont.innerHTML = `<p class="state-msg">Aún no hay comentarios. Sé el primero en comentar.</p>`;
    return;
  }
  cont.innerHTML = lista.map((c) => comentarioHtml(c, false)).join("");
  cablearAccionesComentarios();
}

function cablearAccionesComentarios() {
  const cont = document.getElementById("listaComentarios");

  cont.querySelectorAll("[data-responder]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-responder");
      const form = cont.querySelector(`[data-reply-form="${CSS.escape(id)}"]`);
      form.classList.toggle("show");
      if (form.classList.contains("show")) form.querySelector("textarea").focus();
    });
  });

  cont.querySelectorAll("[data-cancel-reply]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-cancel-reply");
      cont.querySelector(`[data-reply-form="${CSS.escape(id)}"]`).classList.remove("show");
    });
  });

  cont.querySelectorAll("[data-reply-form]").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const sesion = getSession();
      if (!sesion) return (location.href = `login.html?redirect=${encodeURIComponent(location.pathname + location.search)}`);

      const comentarioId = form.getAttribute("data-reply-form");
      const textarea = form.querySelector("textarea");
      const texto = textarea.value.trim();
      if (!texto) return;

      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true;
      try {
        await Api.responder(comentarioId, sesion.carne, texto);
        textarea.value = "";
        await cargarComentarios();
      } catch (err) {
        alert(err.status === 403
          ? "No tienes permiso para responder aquí."
          : (err.message || "No se pudo publicar la respuesta."));
      } finally {
        btn.disabled = false;
      }
    });
  });

  cont.querySelectorAll("[data-eliminar]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const sesion = getSession();
      if (!sesion) return;
      const id = btn.getAttribute("data-eliminar");
      if (!confirm("¿Eliminar este comentario? Esta acción no se puede deshacer.")) return;
      try {
        await Api.eliminarComentario(id, sesion.carne);
        await cargarComentarios();
      } catch (err) {
        alert(err.status === 403
          ? "Solo puedes eliminar tus propios comentarios (403 Forbidden)."
          : (err.message || "No se pudo eliminar el comentario."));
      }
    });
  });
}

async function cargarComentarios() {
  try {
    const video = await Api.getVideo(videoId);
    const crudo = video.comentarios || video.comments || [];
    pintarComentarios(Array.isArray(crudo) ? crudo.map(normalizeComentario) : []);
  } catch (e) {
    document.getElementById("listaComentarios").innerHTML =
      `<p class="state-msg">No se pudieron cargar los comentarios.</p>`;
  }
}

/* ---------------- Página principal ---------------- */

async function init() {
  if (!videoId) {
    contenido.innerHTML = `<p class="state-msg">No se especificó ningún video.</p>`;
    return;
  }

  let v;
  try {
    const data = await Api.getVideo(videoId);
    v = normalizeVideo(data);
  } catch (e) {
    contenido.innerHTML = `<p class="state-msg">No se pudo cargar el video. ${escapeHtml(e.message)}</p>`;
    return;
  }

  const sesion = getSession();

  contenido.innerHTML = `
    ${reproductorHtml(v)}
    <div class="video-info">
      <span class="tab-cat">${escapeHtml(v.categoria)}</span>
      <h1>${escapeHtml(v.titulo)}</h1>
      <p class="desc">${escapeHtml(v.descripcion)}</p>
      <div class="meta-row">
        <span>⏱ ${escapeHtml(v.duracion || "—")}</span>
        <span>#${escapeHtml(String(v.id))}</span>
      </div>

      <div id="zonaLike"></div>
    </div>

    <section class="comments-section">
      <h2>Comentarios</h2>
      <div id="zonaComentarForm"></div>
      <div id="listaComentarios"><p class="state-msg">Cargando comentarios…</p></div>
    </section>
  `;

  // ---- Zona de "me gusta" ----
  const zonaLike = document.getElementById("zonaLike");
  if (sesion) {
    zonaLike.innerHTML = `
      <button id="btnLike" class="like-btn ${v.likedByUser ? "liked" : ""}">
        <svg viewBox="0 0 24 24"><path d="M14 9V5a3 3 0 0 0-6 0v4H4l1.5 9.5A2 2 0 0 0 7.47 20H16a2 2 0 0 0 2-1.5L20 9h-6z"/></svg>
        <span id="likeLabel">${v.likedByUser ? "Te gusta" : "Me gusta"}</span>
        <span id="likeCount">${v.likes ?? 0}</span>
      </button>
    `;
    const btnLike = document.getElementById("btnLike");
    let liked = !!v.likedByUser;
    let count = Number(v.likes || 0);
    btnLike.addEventListener("click", async () => {
      btnLike.disabled = true;
      try {
        const resp = await Api.toggleLike(v.id, sesion.carne);
        liked = resp && resp.liked !== undefined ? !!resp.liked : !liked;
        if (resp && (resp.likes !== undefined || resp.totalLikes !== undefined)) {
          count = resp.likes ?? resp.totalLikes;
        } else {
          count += liked ? 1 : -1;
        }
        btnLike.classList.toggle("liked", liked);
        document.getElementById("likeLabel").textContent = liked ? "Te gusta" : "Me gusta";
        document.getElementById("likeCount").textContent = count;
      } catch (err) {
        alert(err.message || "No se pudo registrar el me gusta.");
      } finally {
        btnLike.disabled = false;
      }
    });
  } else {
    zonaLike.innerHTML = `
      <p class="locked-note">🔒 <a href="login.html?redirect=${encodeURIComponent(location.pathname + location.search)}">Inicia sesión</a> para dar me gusta a este video. (${v.likes ?? 0} me gusta hasta ahora)</p>
    `;
  }

  // ---- Formulario de comentario principal ----
  const zonaForm = document.getElementById("zonaComentarForm");
  if (sesion) {
    zonaForm.innerHTML = `
      <form id="formComentario" class="comment-form">
        <textarea id="textoComentario" placeholder="Comparte tu opinión sobre este video…" required></textarea>
        <div class="row">
          <button class="btn-small" type="submit">Publicar comentario</button>
        </div>
      </form>
    `;
    document.getElementById("formComentario").addEventListener("submit", async (e) => {
      e.preventDefault();
      const textarea = document.getElementById("textoComentario");
      const texto = textarea.value.trim();
      if (!texto) return;
      const btn = e.target.querySelector("button[type=submit]");
      btn.disabled = true;
      try {
        await Api.comentar(v.id, sesion.carne, texto);
        textarea.value = "";
        await cargarComentarios();
      } catch (err) {
        alert(err.message || "No se pudo publicar el comentario.");
      } finally {
        btn.disabled = false;
      }
    });
  } else {
    zonaForm.innerHTML = `
      <p class="locked-note">🔒 <a href="login.html?redirect=${encodeURIComponent(location.pathname + location.search)}">Inicia sesión</a> para dejar un comentario.</p>
    `;
  }

  await cargarComentarios();
}

init();