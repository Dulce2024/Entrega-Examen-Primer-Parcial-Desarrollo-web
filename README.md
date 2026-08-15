# Videoteca Académica — Frontend

Frontend estático (HTML + CSS + JS puro, sin build) que consume la API REST ya
desplegada en:

```
https://backvideo-hpevgdenh7hygvfm.canadacentral-01.azurewebsites.net
```

## Cómo ejecutarlo

No requiere instalación. Basta con servirlo como archivos estáticos (abrir
`index.html` directo con doble clic puede fallar por CORS/`fetch` en algunos
navegadores, así que lo más seguro es levantar un servidor simple):

```bash
cd proyecto
python3 -m http.server 5500
# luego abre http://localhost:5500 en el navegador
```

## Estructura

```
proyecto/
├── index.html      Catálogo (galería, filtro por categoría, búsqueda)
├── login.html       Inicio de sesión (carné o correo + PIN)
├── registro.html     Registro de nuevo estudiante
├── video.html       Detalle de video: reproductor, likes, comentarios en árbol
├── css/style.css    Sistema de diseño
└── js/
    ├── api.js       Wrapper de todos los endpoints de la API
    ├── auth.js      Sesión (localStorage) + validaciones (carné/correo/PIN)
    ├── catalogo.js  Lógica de index.html
    └── video.js     Lógica de video.html
```

## Reglas de negocio implementadas

- **Carné**: validado en frontend con `^\d{4}-\d{2}-\d{5}$` (ej. `1890-20-11489`).
  El campo de registro auto-formatea mientras escribes.
- **Correo**: validación estándar `usuario@dominio.com`.
- **PIN**: solo dígitos, el input filtra cualquier carácter no numérico.
- **Login**: el campo "usuario" acepta carné o correo (se valida que cumpla
  alguno de los dos formatos antes de enviarlo).
- **Acceso a interacción**: like y comentarios están bloqueados en la UI y
  redirigen a `login.html?redirect=...` si no hay sesión, cumpliendo
  "Control de Acceso Visual".
- **Like sin doble conteo**: se implementa como toggle contra
  `POST /api/interaccionvideo/{videoId}/like`.
- **Comentarios en árbol de 1 nivel**: los comentarios principales pueden
  tener respuestas, pero las respuestas no muestran botón "Responder"
  (se respeta el nivel único de anidamiento).
- **Eliminar solo comentarios propios**: el botón "Eliminar" solo se muestra
  si `carne` de sesión === `carne` del comentario. Si el backend igual
  responde `403 Forbidden`, se muestra el mensaje correspondiente.

## ⚠️ Punto importante a verificar

El documento de requerimientos especifica el **cuerpo de las peticiones
POST**, pero no los **nombres de campo que devuelve la API en las
respuestas GET** (`/api/videos`, `/api/videos/{id}`, comentarios, etc.).

No tuve acceso de red para probar la API real y confirmar esos nombres, así
que `js/api.js` incluye funciones `normalizeVideo()` y `normalizeComentario()`
que intentan varias variantes comunes automáticamente:

- Video: `id`/`videoId`, `titulo`/`title`, `descripcion`/`description`,
  `duracion`/`duration`, `poster`/`posterUrl`/`imagen`/`thumbnail`,
  `categoria`/`category`, `url`/`videoUrl`/`enlace`, `likes`/`totalLikes`,
  `likedByUser`/`meGustaUsuario`.
- Comentario: `id`/`comentarioId`, `carne`/`autorCarne`, `autor`/`estudiante`,
  `texto`/`comentario`/`contenido`, `respuestas`/`replies`/`hijos`.

**Antes de entregar**, abre la consola del navegador (F12) mientras navegas
el catálogo y un video: si algún campo aparece vacío o mal mapeado, ajusta
solo las funciones `normalizeVideo` / `normalizeComentario` en `js/api.js`
agregando el nombre real que use tu API — el resto del código no necesita
cambios porque todo consume esa forma normalizada.

También revisa la forma exacta de la respuesta de `POST /api/login` (el
código intenta leer `carne`/`carnet`, `estudiante`/`nombre`, `correo`/`email`
de la respuesta para guardar la sesión).

## Diseño

Estética de "fichero de catálogo de biblioteca": tarjetas tipo ficha con
pestaña de categoría, agujero perforado decorativo y metadatos en monoespaciada
(recordando el número de índice/carné). Fondo tinta azul marino, tarjetas en
papel crema, acento mostaza para like/acciones. Tipografías: Fraunces
(display), Inter (texto), IBM Plex Mono (datos/metadatos).
