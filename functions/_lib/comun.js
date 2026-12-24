/* ============================================================
   comun.js — Utilidades compartidas por todas las Functions
   Qué hace: respuestas JSON, sesión firmada por cookie (HMAC), comparación segura de contraseñas,
   preparación de la base D1 (crea las tablas y carga las publicaciones iniciales la primera vez),
   validación de contenido y vista previa de links.
   Para qué sirve: no repetir lo mismo en cada endpoint y mantener la seguridad en un solo lugar.
   ============================================================ */
import { IDENTIDADES, CLAVES, SECRETO_SESION, LIMITES } from './config.js';
import { SEMILLA } from './semilla.js';

/* ---------- Respuestas ---------- */
/* Respuesta JSON. Por defecto no se guarda en caché (los datos cambian); extra permite añadir cabeceras (ETag, Set-Cookie…) */
export const json = (datos, status = 200, extra = {}) =>
  new Response(JSON.stringify(datos), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra } });

/* ---------- Sesión y contraseñas ---------- */
const enc = new TextEncoder();

/* HMAC-SHA256 en hexadecimal: sirve para firmar la sesión y para comparar contraseñas sin filtrar su largo */
async function hmac(secreto, mensaje) {
  const llave = await crypto.subtle.importKey('raw', enc.encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const firma = await crypto.subtle.sign('HMAC', llave, enc.encode(mensaje));
  return [...new Uint8Array(firma)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
/* Comparación en tiempo constante (evita adivinar la contraseña por tiempos de respuesta) */
function iguales(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
/* Contraseña vigente de una identidad: la variable secreta de Cloudflare manda sobre config.js */
const claveDe = (env, quien) => (quien === 'M' ? env.CLAVE_M : env.CLAVE_XB) || CLAVES[quien];
const secretoDe = (env) => env.MURO_SECRETO || SECRETO_SESION;

/* ¿La contraseña escrita es la de esa identidad? */
export async function claveCorrecta(env, quien, escrita) {
  if (!IDENTIDADES.includes(quien) || typeof escrita !== 'string') return false;
  return iguales(await hmac('comparar', escrita), await hmac('comparar', claveDe(env, quien)));
}
/* Valor de la cookie de sesión: "M.<firma>". Si cambia la contraseña o el secreto, la firma deja de valer */
export async function crearSesion(env, quien) {
  return `${quien}.${await hmac(secretoDe(env), `${quien}:${claveDe(env, quien)}`)}`;
}
/* Lee la cookie y devuelve "M" / "xB" si la firma es válida; si no, null */
export async function leerSesion(request, env) {
  const m = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)muro_sesion=([^;]+)/);
  if (!m) return null;
  const valor = decodeURIComponent(m[1]);
  const quien = valor.split('.')[0];
  if (!IDENTIDADES.includes(quien)) return null;
  return iguales(valor, await crearSesion(env, quien)) ? quien : null;
}
/* Cabecera Set-Cookie (HttpOnly: el JavaScript de la página no la puede leer; 1 año de duración; vacía = cerrar sesión) */
export const cookieSesion = (valor, segundos = 31536000) =>
  `muro_sesion=${encodeURIComponent(valor)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${segundos}`;

/* ---------- Base de datos D1 ---------- */
const TABLAS = [
  `CREATE TABLE IF NOT EXISTS posts (
     id TEXT PRIMARY KEY, autor TEXT NOT NULL, tipo TEXT NOT NULL,
     titulo TEXT, texto TEXT, url TEXT, datos TEXT, imagen TEXT,
     creado INTEGER NOT NULL, actualizado INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_posts_creado ON posts(creado DESC)`,
  `CREATE TABLE IF NOT EXISTS meta (clave TEXT PRIMARY KEY, valor TEXT)`,
  /* NUEVO (v2.1): categorías compartidas por M y xB (como las listas de "guardar en…" de YouTube).
     Qué hace: guarda el nombre, el icono (nombre de Material Symbols) y quién la creó.
     Para qué sirve: clasificar publicaciones y filtrar el muro. Es CREATE IF NOT EXISTS: en una base ya desplegada solo agrega la tabla nueva. */
  `CREATE TABLE IF NOT EXISTS categorias (
     id TEXT PRIMARY KEY, nombre TEXT NOT NULL, icono TEXT NOT NULL, autor TEXT NOT NULL, creado INTEGER NOT NULL)`,
  /* NUEVO v2.5: notificaciones. Cada interacción de una persona genera un aviso para la otra.
     para = quién lo recibe, de = quién lo causó, tipo = clase de evento, post_id = publicación (si sigue existiendo),
     leida = ya lo vio en la campanita, empujada = ya se entregó (o se descartó) como aviso del celular, clave = para evitar repetidos. */
  `CREATE TABLE IF NOT EXISTS notificaciones (
     id TEXT PRIMARY KEY, para TEXT NOT NULL, de TEXT NOT NULL, tipo TEXT NOT NULL, post_id TEXT, texto TEXT NOT NULL,
     creado INTEGER NOT NULL, leida INTEGER NOT NULL DEFAULT 0, empujada INTEGER NOT NULL DEFAULT 0, clave TEXT)`,
  `CREATE INDEX IF NOT EXISTS idx_notif_para ON notificaciones(para, creado DESC)`,
  /* NUEVO v2.5: dispositivos que activaron los avisos del celular (Web Push). endpoint = dirección que da el navegador; quien = identidad con sesión en ese dispositivo */
  `CREATE TABLE IF NOT EXISTS suscripciones (endpoint TEXT PRIMARY KEY, quien TEXT NOT NULL, creado INTEGER NOT NULL)`,
  /* NUEVO v2.8: perfiles. Cada persona (M / xB) tiene un perfil con una frase corta ("bio") que solo edita su dueño y una lista de entradas
     (ícono + título + texto con formato + imágenes) que PUEDEN añadir, editar y borrar los dos.
     - perfiles: una fila por dueño con su frase.
     - perfil_entradas: las entradas; "perfil" = de quién es el perfil donde está, "autor" = quién la escribió.
     - perfil_imagenes: las imágenes de cada entrada (una fila por imagen, así ninguna fila de D1 se pasa del tamaño máximo). Se sirven por /api/perfiles/imagen/ID.
     Todo es CREATE IF NOT EXISTS: en una base ya desplegada solo se agregan las tablas nuevas, no se toca nada de lo anterior. */
  `CREATE TABLE IF NOT EXISTS perfiles (quien TEXT PRIMARY KEY, frase TEXT, actualizado INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS perfil_entradas (
     id TEXT PRIMARY KEY, perfil TEXT NOT NULL, icono TEXT NOT NULL, titulo TEXT NOT NULL, texto TEXT,
     autor TEXT NOT NULL, creado INTEGER NOT NULL, actualizado INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_pentradas_perfil ON perfil_entradas(perfil, creado DESC)`,
  `CREATE TABLE IF NOT EXISTS perfil_imagenes (id TEXT PRIMARY KEY, entrada TEXT NOT NULL, orden INTEGER NOT NULL, imagen TEXT NOT NULL, w INTEGER, h INTEGER)`,
  `CREATE INDEX IF NOT EXISTS idx_pimagenes_entrada ON perfil_imagenes(entrada, orden)`,
  /* NUEVO v3.0: calendario de fechas importantes (del proyecto "Calendario de Amor").
     anio NULL = se repite todos los años (recurrente); anio con valor = fecha de una sola vez. fin_dia/fin_mes = último día de un rango.
     recordar = avisar desde N días antes. grupo = id de la publicación de tipo plan que generó este día (días "ligados" a un plan: se crean, cambian y borran solos);
     estado = estado del día dentro del plan (posible, ideal, descartado, seguro). color = 1…50 (--dia-color-N en el CSS). */
  `CREATE TABLE IF NOT EXISTS dias_importantes (
     id TEXT PRIMARY KEY, dia INTEGER NOT NULL, mes INTEGER NOT NULL, anio INTEGER, nombre TEXT NOT NULL, descripcion TEXT,
     color INTEGER NOT NULL DEFAULT 1, categoria TEXT NOT NULL DEFAULT 'otro', recordar INTEGER, fin_dia INTEGER, fin_mes INTEGER,
     grupo TEXT, estado TEXT, autor TEXT, creado INTEGER NOT NULL, actualizado INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_dias_grupo ON dias_importantes(grupo)`,
  /* NUEVO v3.4: uso de la app (para las Estadísticas). Una fila por persona y por día (fecha de Argentina "AAAA-MM-DD"):
     entradas = cuántas veces entró (una "entrada" nueva empieza tras 30 minutos sin usar la app), segundos = tiempo con la app a la vista.
     Para qué sirve: gráficos de "veces que entró por día", promedio y "quién pasa más tiempo". Solo cuenta desde esta versión en adelante. */
  `CREATE TABLE IF NOT EXISTS uso_dia (quien TEXT NOT NULL, fecha TEXT NOT NULL, entradas INTEGER NOT NULL DEFAULT 0, segundos INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (quien, fecha))`,
  /* NUEVO v3.4: ideas de "¿Qué hacemos hoy?": lista compartida de cosas para hacer (se pueden sortear). hecha = ya se hizo (hecha_por / hecha_en = quién y cuándo). */
  `CREATE TABLE IF NOT EXISTS ideas (id TEXT PRIMARY KEY, autor TEXT NOT NULL, texto TEXT NOT NULL, hecha INTEGER NOT NULL DEFAULT 0, hecha_por TEXT, hecha_en INTEGER, creado INTEGER NOT NULL)`,
  /* NUEVO v3.5: logros de cada persona. Una fila por persona, logro y AÑO (anio): al empezar un año nuevo no hay filas de ese año, así que todos los logros
     vuelven a 0 solos (las filas viejas quedan guardadas pero no cuentan). avisado = 0 hasta que la app le muestre el aviso de "logro desbloqueado". */
  `CREATE TABLE IF NOT EXISTS logros (quien TEXT NOT NULL, id TEXT NOT NULL, anio INTEGER NOT NULL, creado INTEGER NOT NULL, avisado INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (quien, id, anio))`,
  /* [v3.6.0] post_toques: la PRIMERA vez que la otra persona interactuó con una publicación (corazón, comentario, tildar, votar, editar…). Una fila por
     publicación y persona (no se pisa). Para qué sirve: el logro "Visto" (un post tuyo estuvo más de 1 semana sin que tu pareja interactúe con él). */
  `CREATE TABLE IF NOT EXISTS post_toques (post_id TEXT NOT NULL, quien TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (post_id, quien))`,
  /* [v3.8.0] coronas: quién ganó cada MES ya terminado (gana quien tuvo más récords del mes; quien = '' si empataron o nadie hizo nada). Una fila por mes ("AAAA-MM");
     se llena sola al cerrar el mes (ver records.js › cerrarMeses). Para qué sirve: la animación de felicitación, la corona del perfil y el récord "Más coronas". */
  `CREATE TABLE IF NOT EXISTS coronas (mes TEXT PRIMARY KEY, quien TEXT NOT NULL DEFAULT '')`,
  /* [v4.0.0] Álbum de fotos antiguas. album_fotos = fotos que se agregan DESDE el álbum (no son publicaciones del muro); album_imagenes = sus imágenes (una fila por versión:
     'recorte' = lo que se ve en el álbum, 'original' = la foto completa sin recortar; así ninguna fila de D1 se pasa del tamaño máximo); album_notas = título y descripción
     (el dorso de la foto) de CUALQUIER foto del álbum: k = 'a' + id (foto del álbum) · 'p' + id (foto del muro) · 'f' + id (foto de un perfil). */
  `CREATE TABLE IF NOT EXISTS album_fotos (id TEXT PRIMARY KEY, autor TEXT NOT NULL, creado INTEGER NOT NULL, w INTEGER, h INTEGER, recortada INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS album_imagenes (foto_id TEXT NOT NULL, tipo TEXT NOT NULL, imagen TEXT NOT NULL, PRIMARY KEY (foto_id, tipo))`,
  `CREATE TABLE IF NOT EXISTS album_notas (k TEXT PRIMARY KEY, titulo TEXT NOT NULL DEFAULT '', descripcion TEXT NOT NULL DEFAULT '', por TEXT, actualizado INTEGER NOT NULL DEFAULT 0, fecha TEXT)`,   // [v4.2.0] + fecha (día que se le puso a la foto; NULL = el día en que se subió)
  /* [v4.1.0] DEUDAS entre M y xB. Hay UN solo saldo compartido, que se calcula sumando los movimientos (así nunca queda desfasado si se borra alguno).
     deudas_mov: tipo = 'deuda' (suma lo que se debe) | 'pago' (lo resta); de = a quién se refiere (quien debe o quien paga); centavos = monto (siempre positivo, en centavos para
     no tener errores de decimales); delta = efecto firmado en el saldo, en centavos (positivo = M le debe a xB · negativo = xB le debe a M); registro = quién lo anotó
     (cualquiera de los dos puede anotar por los dos). deudas_img: la foto opcional de un movimiento (aparte del álbum: NO aparece en el Álbum). deudas_com: comentarios del historial. */
  `CREATE TABLE IF NOT EXISTS deudas_mov (id TEXT PRIMARY KEY, tipo TEXT NOT NULL, de TEXT NOT NULL, centavos INTEGER NOT NULL, delta INTEGER NOT NULL, titulo TEXT NOT NULL, descripcion TEXT NOT NULL DEFAULT '', registro TEXT NOT NULL, creado INTEGER NOT NULL, w INTEGER, h INTEGER)`,
  `CREATE TABLE IF NOT EXISTS deudas_img (mov_id TEXT PRIMARY KEY, imagen TEXT NOT NULL)`,
  /* [v4.4.0] Imágenes de los planes (hasta 4 por plan). Una fila por imagen (así ninguna fila de D1 se pasa del tamaño máximo); se sirven por /api/planes/imagen/ID.
     Los datos del plan (datos.imgs) guardan solo { id, w, h } de cada una. */
  `CREATE TABLE IF NOT EXISTS plan_imagenes (id TEXT PRIMARY KEY, post_id TEXT NOT NULL, orden INTEGER NOT NULL, imagen TEXT NOT NULL, w INTEGER, h INTEGER)`,
  `CREATE INDEX IF NOT EXISTS idx_planimg_post ON plan_imagenes(post_id, orden)`,
  `CREATE TABLE IF NOT EXISTS deudas_com (id TEXT PRIMARY KEY, mov_id TEXT NOT NULL, autor TEXT NOT NULL, texto TEXT NOT NULL, creado INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_deudas_com_mov ON deudas_com (mov_id)`,
  /* [v4.9.0] NOTAS: tablero PRIVADO estilo Trello. Cada fila lleva su dueño ("dueno" = M | xB) y TODAS las consultas filtran por él: la otra persona nunca las ve.
     notas_tableros = varios tableros por persona · notas_columnas = columnas de un tablero (se deslizan en horizontal) · notas_tarjetas = las tarjetas (mismos tipos que el muro: la forma
     de "datos" es la misma que la de una publicación; la etiqueta de color y la fecha límite van dentro de datos) · notas_imagenes = hasta 4 imágenes por tarjeta (una fila por imagen,
     así ninguna fila de D1 se pasa del tamaño máximo; la foto de una tarjeta tipo foto va en notas_tarjetas.imagen). "orden" es un número: al arrastrar se calcula uno entre sus vecinos. */
  `CREATE TABLE IF NOT EXISTS notas_tableros (id TEXT PRIMARY KEY, dueno TEXT NOT NULL, nombre TEXT NOT NULL, orden REAL NOT NULL DEFAULT 0, creado INTEGER NOT NULL, actualizado INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_ntab_dueno ON notas_tableros (dueno, orden)`,
  `CREATE TABLE IF NOT EXISTS notas_columnas (id TEXT PRIMARY KEY, dueno TEXT NOT NULL, tablero TEXT NOT NULL, nombre TEXT NOT NULL, orden REAL NOT NULL DEFAULT 0, creado INTEGER NOT NULL, actualizado INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_ncol_tablero ON notas_columnas (dueno, tablero, orden)`,
  `CREATE TABLE IF NOT EXISTS notas_tarjetas (id TEXT PRIMARY KEY, dueno TEXT NOT NULL, tablero TEXT NOT NULL, columna TEXT NOT NULL, orden REAL NOT NULL DEFAULT 0, tipo TEXT NOT NULL,
     titulo TEXT, texto TEXT, url TEXT, datos TEXT, imagen TEXT, creado INTEGER NOT NULL, actualizado INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_ntar_columna ON notas_tarjetas (dueno, columna, orden)`,
  `CREATE TABLE IF NOT EXISTS notas_imagenes (id TEXT PRIMARY KEY, tarjeta TEXT NOT NULL, dueno TEXT NOT NULL, orden INTEGER NOT NULL, imagen TEXT NOT NULL, w INTEGER, h INTEGER)`,
  `CREATE INDEX IF NOT EXISTS idx_nimg_tarjeta ON notas_imagenes (tarjeta, orden)`,
];
let preparada = null;   // promesa: la preparación corre una sola vez por instancia del servidor

async function preparar(env) {
  await env.DB.batch(TABLAS.map((s) => env.DB.prepare(s)));
  /* v3.0: columna "orden" de las entradas de perfil (orden elegido arrastrando; NULL = sin orden propio). Se agrega una sola vez a las bases ya existentes. */
  const tieneOrden = await env.DB.prepare(`SELECT 1 AS x FROM pragma_table_info('perfil_entradas') WHERE name = 'orden'`).first();
  if (!tieneOrden) await env.DB.prepare('ALTER TABLE perfil_entradas ADD COLUMN orden REAL').run();
  /* [v4.2.0] columna "fecha" de las notas del álbum (el día de la foto, que se puede cambiar). Se agrega una sola vez a las bases que ya tenían la tabla. */
  const tieneFecha = await env.DB.prepare(`SELECT 1 AS x FROM pragma_table_info('album_notas') WHERE name = 'fecha'`).first();
  if (!tieneFecha) await env.DB.prepare('ALTER TABLE album_notas ADD COLUMN fecha TEXT').run();
  /* [v4.9.0] columna "privado" de los días del calendario: NULL = día compartido (lo ven los dos) · "M" / "xB" = día privado que salió de una tarjeta de Notas (solo lo ve y solo le avisa a ese dueño).
     Se agrega una sola vez a las bases que ya tenían la tabla. */
  const tienePrivado = await env.DB.prepare(`SELECT 1 AS x FROM pragma_table_info('dias_importantes') WHERE name = 'privado'`).first();
  if (!tienePrivado) await env.DB.prepare('ALTER TABLE dias_importantes ADD COLUMN privado TEXT').run();
  /* [v4.0.0] columna "extra" de las notificaciones (JSON con datos para dibujarlas; por ahora el progreso de una lista al marcar / desmarcar). Se agrega una sola vez a las bases ya existentes. */
  const tieneExtra = await env.DB.prepare(`SELECT 1 AS x FROM pragma_table_info('notificaciones') WHERE name = 'extra'`).first();
  if (!tieneExtra) await env.DB.prepare('ALTER TABLE notificaciones ADD COLUMN extra TEXT').run();
  /* [v4.7.1] Limpieza única de avisos repetidos: los recordatorios de días ("HOY es el gran día…", "Faltan N días…") y los de novedades llevan una clave única por día / versión,
     así que si quedó más de un aviso con la misma clave para la misma persona fue por el error de los avisos duplicados. Se deja solo el primero. Se hace UNA vez
     (marca "notif_sin_repetidos" en meta: el INSERT solo cambia una fila la primera vez). */
  const limpiada = await env.DB.prepare(`INSERT INTO meta (clave, valor) VALUES ('notif_sin_repetidos', '1') ON CONFLICT(clave) DO NOTHING`).run();
  if (limpiada.meta && limpiada.meta.changes === 1) {
    await env.DB.prepare(`DELETE FROM notificaciones WHERE (clave LIKE 'dia:%' OR clave LIKE 'novedad:%') AND rowid NOT IN (SELECT MIN(rowid) FROM notificaciones WHERE clave LIKE 'dia:%' OR clave LIKE 'novedad:%' GROUP BY para, clave)`).run();
  }
  /* [v3.5.1] Reinicio único de los logros: la primera vez que arranca esta versión se borran todos los logros desbloqueados (todos vuelven a 0) y se guarda el
     momento en la marca "logros_reinicio": desde ahí lo que se haga cuenta para los logros (lo hecho antes ya no). Se hace UNA sola vez en la vida de la base
     (mismo truco de la semilla). Para volver a reiniciar: borrar esa marca (DELETE FROM meta WHERE clave = 'logros_reinicio'). */
  const rl = await env.DB.prepare(`INSERT INTO meta (clave, valor) VALUES ('logros_reinicio', ?) ON CONFLICT(clave) DO NOTHING`).bind(String(Date.now())).run();
  if (rl.meta && rl.meta.changes === 1) {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM logros'),
      env.DB.prepare(`INSERT OR REPLACE INTO meta (clave, valor) VALUES ('logros_base_M', '1')`),    // sin "primera evaluación silenciosa": desde ahora todo logro nuevo avisa
      env.DB.prepare(`INSERT OR REPLACE INTO meta (clave, valor) VALUES ('logros_base_xB', '1')`),
    ]);
  }
  /* Carga inicial: el INSERT de la marca "semilla" solo cambia 1 fila la primera vez en la vida de la base, así que
     aunque dos instancias arranquen a la vez, las publicaciones iniciales se cargan una sola vez. */
  const r = await env.DB.prepare(`INSERT INTO meta (clave, valor) VALUES ('semilla', '1') ON CONFLICT(clave) DO NOTHING`).run();
  if (r.meta && r.meta.changes === 1) {
    const ahora = Date.now();
    await env.DB.batch(SEMILLA.map((p, i) =>
      env.DB.prepare(`INSERT INTO posts (id, autor, tipo, titulo, texto, url, datos, imagen, creado, actualizado) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`)
        .bind(crypto.randomUUID(), p.autor, p.tipo, p.titulo || null, p.texto || null, p.url || null, JSON.stringify(p.datos || {}), ahora - i * 1000, ahora - i * 1000)));
  }
}
/* Devuelve la base lista para usar (crea tablas y carga la semilla si hace falta) */
export async function bd(env) {
  if (!env.DB) throw new Error('Falta el binding de D1 llamado DB (Cloudflare Pages > Settings > Bindings).');
  if (!preparada) preparada = preparar(env).catch((e) => { preparada = null; throw e; });
  await preparada;
  return env.DB;
}

/* Columnas que se piden siempre (la foto NO se trae: se sirve aparte por /api/imagen/ID) */
export const COLUMNAS = `id, autor, tipo, titulo, texto, url, datos, (imagen IS NOT NULL) AS tiene_img, creado, actualizado`;
/* Fila de la base → objeto que recibe el navegador */
export function aPost(r) {
  let datos = {};
  try { datos = r.datos ? JSON.parse(r.datos) : {}; } catch (e) { /* datos dañados: se ignoran */ }
  return { id: r.id, autor: r.autor, tipo: r.tipo, titulo: r.titulo || '', texto: r.texto || '', url: r.url || '', datos, imagen: !!r.tiene_img, creado: r.creado, actualizado: r.actualizado };
}

/* ---------- Validación ---------- */
/* v2.3: se quita "video" (nunca se subió ninguno) y se agrega "plan" */
export const TIPOS = ['nota', 'lista', 'encuesta', 'foto', 'link', 'plan'];
/* Texto recortado y con el largo máximo permitido */
export const limpiar = (t, max) => (typeof t === 'string' ? t.trim().slice(0, max) : '');
/* Solo se aceptan direcciones http(s); devuelve la URL normalizada o null */
export function urlValida(u) {
  try { const x = new URL(String(u).trim()); return x.protocol === 'http:' || x.protocol === 'https:' ? x.href : null; } catch (e) { return null; }
}
const entero = (n) => (Number.isInteger(n) && n > 0 && n <= 20000 ? n : null);

/* Arma el campo "datos" (JSON) de una publicación según su tipo. Devuelve { datos } o { error }.
   previo = datos que ya tenía (al editar), para conservar corazones, votos y vista previa. */
export function construirDatos(tipo, entrada, previo = {}) {
  const e = entrada || {};
  const datos = { corazones: Array.isArray(previo.corazones) ? previo.corazones : [] };
  if (tipo === 'lista') {
    if (!Array.isArray(e.items) || !e.items.length) return { error: 'La lista necesita al menos un elemento.' };
    /* v3.0: cada elemento puede tener un RESPONSABLE ("para": M o xB; no cambia nunca salvo editando la lista) y guarda QUIÉN lo completó ("por") */
    datos.items = e.items.slice(0, LIMITES.maxItems)
      .map((i) => ({ t: limpiar(i && i.t, LIMITES.item), hecho: !!(i && i.hecho),
        ...(i && IDENTIDADES.includes(i.para) ? { para: i.para } : {}), ...(i && i.hecho && IDENTIDADES.includes(i.por) ? { por: i.por } : {}) })).filter((i) => i.t);
    if (fechaValida(e.limite)) datos.limite = e.limite;                // v3.0: fecha límite opcional (pasada esa fecha la lista se ve "Expirado")
    if (!datos.items.length) return { error: 'La lista necesita al menos un elemento.' };
  } else if (tipo === 'encuesta') {
    if (fechaValida(e.limite)) datos.limite = e.limite;                // v3.0: fecha límite opcional: pasada esa fecha ya no se puede votar y se ve "Expirado"
    if (previo.opciones) datos.opciones = previo.opciones;   // las opciones y votos no se editan
    else {
      const ops = (Array.isArray(e.opciones) ? e.opciones : []).map((o) => limpiar(typeof o === 'string' ? o : o && o.t, LIMITES.item)).filter(Boolean).slice(0, LIMITES.maxOpciones);
      if (ops.length < 2) return { error: 'La encuesta necesita al menos 2 opciones.' };
      datos.opciones = ops.map((t) => ({ t, votos: [] }));
    }
  } else if (tipo === 'foto') {
    datos.w = entero(e.w) || previo.w || null; datos.h = entero(e.h) || previo.h || null;
  } else if (tipo === 'link') {
    if (previo.vista) datos.vista = previo.vista;
  } else if (tipo === 'plan') {
    /* NUEVO v2.3: plan. Entrada: { dias, hora: 'HH:MM' | '', lugar: '' } (hora y lugar son opcionales).
       v2.6: "dias" puede ser una lista de fechas ['2026-11-21', …] (los días que ya existían conservan su estado y los nuevos entran como
       "posible") o una lista con estados [{ f: '2026-11-21', e: 'ideal' }, …] (+ "antes", cómo estaban los demás antes de confirmar un día),
       que es lo que manda el formulario cuando se eligieron los tipos de día al crear o editar el plan. */
    const crudo = Array.isArray(e.dias) ? e.dias : [];
    const conEstados = crudo.some((x) => x && typeof x === 'object');
    const mapa = new Map();
    crudo.forEach((x) => { const f = typeof x === 'string' ? x : x && x.f; if (fechaValida(f)) mapa.set(f, conEstados && x && ESTADOS_DIA.includes(x.e) ? x.e : 'posible'); });
    const fechas = [...mapa.keys()].sort();
    if (!fechas.length) return { error: 'Elige al menos un día para el plan.' };
    if (fechas.length > LIM_PLAN.dias) return { error: `Un plan puede tener hasta ${LIM_PLAN.dias} días.` };
    const hora = typeof e.hora === 'string' ? e.hora.trim() : '';
    if (hora && !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return { error: 'La hora no es válida.' };
    if (!conEstados) Object.assign(datos, fusionarDias(previo, fechas));   // conserva el estado de los días que ya existían
    else {
      const seguros = fechas.filter((f) => mapa.get(f) === 'seguro');
      if (seguros.length > 1) return { error: 'Un plan solo puede tener un día seguro.' };
      const antesIn = e.antes && typeof e.antes === 'object' ? e.antes : {};
      datos.antes = {};
      /* Con un día seguro los demás quedan descartados (y se recuerda cómo estaban para poder deshacerlo); sin día seguro no hay nada que recordar */
      datos.dias = fechas.map((f) => {
        if (!seguros.length || f === seguros[0]) return { f, e: mapa.get(f) };
        datos.antes[f] = ESTADOS_DIA.includes(antesIn[f]) && antesIn[f] !== 'seguro' ? antesIn[f] : 'posible';
        return { f, e: 'descartado' };
      });
    }
    datos.hora = hora;
    datos.lugar = limpiar(e.lugar, LIM_PLAN.lugar);
    /* [v4.0.0] aviso: null = sin aviso, N = avisa a los dos desde N días antes del día seguro hasta ese día (0 a 60). Si no viene, se conserva el que tenía (los planes viejos avisaban 1 día antes) */
    if (e.aviso === undefined) datos.aviso = previo.aviso === undefined ? 1 : previo.aviso;
    else if (e.aviso === null || e.aviso === '') datos.aviso = null;
    else { const n = Number(e.aviso); if (!Number.isInteger(n) || n < 0 || n > 60) return { error: 'Los días de aviso no son válidos.' }; datos.aviso = n; }
  }
  return { datos };
}

/* v3.0: fecha de HOY en Argentina ("AAAA-MM-DD", UTC-3): sirve para saber si algo con fecha límite ya expiró y para los recordatorios del calendario */
export const hoyAR = (ahora = Date.now()) => new Date(ahora - 3 * 3600 * 1000).toISOString().slice(0, 10);

/* ---------- Planes (NUEVO v2.3) ---------- */
/* Estados de un día, en el orden en que se recorren al tocarlos: posible → ideal → descartado → seguro */
export const ESTADOS_DIA = ['posible', 'ideal', 'descartado', 'seguro'];
export const LIM_PLAN = { dias: 31, lugar: 120 };
/* Fecha "AAAA-MM-DD" que existe de verdad (rechaza 2026-02-31, etc.) */
export function fechaValida(f) {
  if (typeof f !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(f) || f < '2000-01-01' || f > '2100-12-31') return false;
  const d = new Date(f + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === f;
}
/* Devuelve los días al estado que tenían antes de confirmar un día seguro (guardado en "antes") */
function restaurarDias(d) {
  d.dias.forEach((x) => { if (x.e === 'descartado' && d.antes && d.antes[x.f]) x.e = d.antes[x.f] === 'seguro' ? 'posible' : d.antes[x.f]; });
  d.antes = {};
}
/* Une la lista de fechas nueva con los días anteriores: las fechas que ya estaban conservan su estado, las nuevas entran como
   "posible" (o "descartado" si el plan ya está confirmado) y si se quita el día seguro el plan vuelve a estar sin confirmar.
   Devuelve { dias: [{f, e}], antes: {f: e} } */
export function fusionarDias(previo, fechas) {
  const viejos = new Map((Array.isArray(previo.dias) ? previo.dias : []).map((x) => [x.f, x.e]));
  const confirmado = [...viejos.values()].includes('seguro');
  const r = { dias: fechas.map((f) => ({ f, e: viejos.has(f) ? viejos.get(f) : confirmado ? 'descartado' : 'posible' })), antes: { ...(previo.antes || {}) } };
  Object.keys(r.antes).forEach((f) => { if (!fechas.includes(f)) delete r.antes[f]; });
  if (confirmado) {
    fechas.forEach((f) => { if (!viejos.has(f)) r.antes[f] = 'posible'; });
    if (!r.dias.some((x) => x.e === 'seguro')) restaurarDias(r);   // el día seguro se quitó del plan
  }
  return r;
}
/* Cambia el estado de UN día respetando la regla "solo un día seguro":
   - marcar un día como seguro descarta todos los demás (se recuerda cómo estaban para poder deshacerlo);
   - quitarle "seguro" a ese día devuelve los demás a como estaban.
   Devuelve un texto de error o null si todo salió bien. */
export function ponerEstadoDia(d, fecha, estado) {
  if (!ESTADOS_DIA.includes(estado)) return 'Estado de día no válido.';
  const dia = (d.dias || []).find((x) => x.f === fecha);
  if (!dia) return 'Ese día no está en el plan.';
  const hayS = d.dias.some((x) => x.e === 'seguro');
  if (estado === 'seguro') {
    if (!hayS) d.antes = Object.fromEntries(d.dias.map((x) => [x.f, x.e]));   // foto del estado previo, solo la primera vez
    d.dias.forEach((x) => { x.e = x.f === fecha ? 'seguro' : 'descartado'; });
  } else if (dia.e === 'seguro') {
    restaurarDias(d); dia.e = estado;                                          // se desconfirma el plan
  } else if (hayS) {
    return 'El plan ya está confirmado: primero quita el día seguro.';          // los demás días quedan descartados mientras tanto
  } else {
    dia.e = estado;
  }
  return null;
}

/* ---------- Categorías (NUEVO v2.1) ---------- */
/* Límites de las categorías (aquí y no en config.js para no pisar las contraseñas que ya pusiste allí) */
export const LIM_CAT = { total: 60, nombre: 30, porPost: 12 };
/* Un icono de Material Symbols es solo minúsculas, números y guion bajo (ej.: "favorite", "ad_units"); así no se cuela texto raro */
export const ICONO_RE = /^[a-z][a-z0-9_]{0,59}$/;
/* Recibe la lista de ids que mandó el navegador y devuelve solo los que existen de verdad (sin repetidos, máx. LIM_CAT.porPost).
   Para qué sirve: una publicación nunca guarda categorías borradas ni inventadas. */
export async function idsCategoriasValidos(db, ids) {
  if (!Array.isArray(ids) || !ids.length) return [];
  const pedidos = [...new Set(ids.filter((x) => typeof x === 'string' && x.length <= 64))].slice(0, LIM_CAT.porPost);
  if (!pedidos.length) return [];
  const { results } = await db.prepare(`SELECT id FROM categorias WHERE id IN (${pedidos.map(() => '?').join(',')})`).bind(...pedidos).all();
  const existen = new Set(results.map((r) => r.id));
  return pedidos.filter((x) => existen.has(x));
}

/* ---------- Vista previa de links ---------- */
const entidades = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
/* Lee las etiquetas og:* (título, descripción, imagen, sitio) del HTML de una página */
function extraerVista(html, base) {
  const meta = {};
  for (const m of html.matchAll(/<meta\s+[^>]*>/gi)) {
    const clave = (m[0].match(/(?:property|name)\s*=\s*["']([^"']+)["']/i) || [])[1];
    const valor = (m[0].match(/content\s*=\s*["']([^"']*)["']/i) || [])[1];
    if (clave && valor !== undefined && !(clave.toLowerCase() in meta)) meta[clave.toLowerCase()] = entidades(valor);
  }
  const titulo = meta['og:title'] || meta['twitter:title'] || entidades(((html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || '').trim());
  let imagen = meta['og:image'] || meta['twitter:image'] || '';
  try { imagen = imagen ? urlValida(new URL(imagen, base).href) || '' : ''; } catch (e) { imagen = ''; }
  return { titulo: titulo.slice(0, 160), descripcion: (meta['og:description'] || meta['description'] || '').slice(0, 300), imagen: imagen.slice(0, 500), sitio: (meta['og:site_name'] || '').slice(0, 80) };
}
/* Descarga (máx. 4 s y 150 KB) la cabecera de la página y devuelve su vista previa; si algo falla devuelve {} (el link se guarda igual) */
export async function vistaPrevia(url) {
  const ctrl = new AbortController();
  const corte = setTimeout(() => ctrl.abort(), 4000);
  try {
    const r = await fetch(url, { signal: ctrl.signal, redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NuestroMuro/2.0)', Accept: 'text/html' } });
    if (!r.ok || !(r.headers.get('content-type') || '').includes('text/html')) return {};
    const lector = r.body.getReader(), dec = new TextDecoder();
    let html = '', n = 0;
    while (n < 150000) {
      const { done, value } = await lector.read();
      if (done) break;
      n += value.length; html += dec.decode(value, { stream: true });
      if (/<\/head>/i.test(html)) break;
    }
    lector.cancel().catch(() => {});
    return extraerVista(html, url);
  } catch (e) { return {}; } finally { clearTimeout(corte); }
}
