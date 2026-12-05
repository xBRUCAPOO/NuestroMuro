/* ============================================================
   posts/index.js — GET /api/posts (listar) y POST /api/posts (publicar)
   Qué hace: GET devuelve las publicaciones (más nuevas primero) sin las fotos; usa ETag para que, si nada cambió, el navegador
   reciba un 304 vacío (el muro se actualiza cada pocos segundos sin gastar datos). POST crea una publicación de cualquier tipo:
   nota, lista, encuesta, foto, link o plan (v2.3: reemplaza a "video"), a nombre de quien tiene la sesión.
   Para qué sirve: es el corazón del muro compartido.
   ============================================================ */
import { json, bd, COLUMNAS, aPost, TIPOS, limpiar, urlValida, construirDatos, vistaPrevia, idsCategoriasValidos } from '../../_lib/comun.js';
import { notificar, articuloTipo, tituloDe } from '../../_lib/notificar.js';   // v2.5: avisos
import { sincronizarPlan } from '../../_lib/fechas.js';   // v3.0: días del calendario ligados al plan
import { validarImagenes } from '../../_lib/perfiles.js';   // [v4.4.0] las imágenes de los planes se validan igual que las del perfil
import { LIMITES } from '../../_lib/config.js';
import { revisar } from '../../_lib/logros.js';   // [v3.5] logros: se revisan después de publicar

const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;   // v2.7: formato de los ids (UUID) que puede proponer el navegador

export async function onRequestGet({ request, env }) {
  const db = await bd(env);
  /* ETag = cantidad + suma y máximo de "actualizado": cambia con cualquier alta, edición, voto o borrado */
  const r = await db.prepare('SELECT COUNT(*) AS n, COALESCE(MAX(actualizado), 0) AS m, COALESCE(SUM(actualizado), 0) AS s FROM posts').first();
  const etag = `"${r.n}-${r.m}-${r.s}"`;
  const cab = { ETag: etag, 'Cache-Control': 'no-cache' };
  if (request.headers.get('If-None-Match') === etag) return new Response(null, { status: 304, headers: cab });
  const { results } = await db.prepare(`SELECT ${COLUMNAS} FROM posts ORDER BY creado DESC LIMIT ?`).bind(LIMITES.publicaciones).all();
  return json({ posts: results.map(aPost) }, 200, cab);
}

export async function onRequestPost({ request, env, data, waitUntil }) {
  let c = {};
  try { c = await request.json(); } catch (e) { return json({ error: 'Datos no válidos.' }, 400); }
  if (!c || typeof c !== 'object') return json({ error: 'Datos no válidos.' }, 400);   // [v3.2.1] un cuerpo "null", un número o un texto suelto daba error 500 (ahora responde 400)
  const tipo = c.tipo;
  if (!TIPOS.includes(tipo)) return json({ error: 'Tipo de publicación no válido.' }, 400);

  const titulo = limpiar(c.titulo, LIMITES.titulo);
  const texto = limpiar(c.texto, LIMITES.texto);
  let url = null, imagen = null;

  /* Reglas por tipo */
  if (tipo === 'nota' && !texto && !titulo) return json({ error: 'Escribe algo en la nota.' }, 400);
  if (tipo === 'encuesta' && !titulo) return json({ error: 'Escribe la pregunta de la encuesta.' }, 400);
  if (tipo === 'plan' && !titulo) return json({ error: 'Ponle un nombre al plan.' }, 400);   // v2.3: el plan necesita título (los días los valida construirDatos)
  if (tipo === 'link') {
    url = urlValida(c.url);
    if (!url) return json({ error: 'Escribe una dirección válida (que empiece con http:// o https://).' }, 400);
  }
  if (tipo === 'foto') {
    if (typeof c.imagen !== 'string' || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(c.imagen)) return json({ error: 'Falta la foto.' }, 400);
    if (c.imagen.length > LIMITES.imagen) return json({ error: 'La foto es demasiado pesada.' }, 413);
    imagen = c.imagen;
  }

  const { datos, error } = construirDatos(tipo, c.datos);
  if (error) return json({ error }, 400);
  if (tipo === 'link') datos.vista = await vistaPrevia(url);   // título, descripción e imagen del sitio (si se pueden leer)
  /* [v4.4.0] Un plan puede llevar hasta 4 imágenes (van en la tabla plan_imagenes; en datos.imgs quedan solo sus ids y medidas) */
  let imgsPlan = [];
  /* [v4.7.0] Ahora TODOS los tipos (nota, lista, encuesta, link y plan) pueden llevar hasta 4 imágenes; la publicación de tipo foto ya es una imagen y no lleva extra */
  if (tipo !== 'foto') { const v = validarImagenes(c.imagenes, 4); if (v.error) return json({ error: v.error }, 400); imgsPlan = v.imgs; }

  /* v2.7: el navegador publica al instante (sin esperar) y ya le puso un id a la publicación; se usa ese mismo id para que la tarjeta que ya se ve
     sea la definitiva (sin parpadeo al confirmarse). Si el id no tiene formato de UUID se genera uno. Si ya existía una publicación propia con ese
     id (el mismo envío repetido) se devuelve esa y no se duplica. */
  const ahora = Date.now(), db = await bd(env);
  const idPedido = typeof c.id === 'string' && ID_RE.test(c.id) ? c.id : null;
  if (idPedido) {
    const ya = await db.prepare(`SELECT ${COLUMNAS} FROM posts WHERE id = ?`).bind(idPedido).first();
    if (ya && ya.autor === data.quien) return json({ post: aPost(ya) }, 200);
  }
  const id = idPedido && !(await db.prepare('SELECT 1 AS x FROM posts WHERE id = ?').bind(idPedido).first()) ? idPedido : crypto.randomUUID();
  /* NUEVO v2.1: categorías elegidas (solo se guardan las que existen). Van dentro de "datos"; vacío = "sin categoría" */
  datos.categorias = await idsCategoriasValidos(db, c.categorias);
  if (c.compartido === true) datos.compartido = true;   // [v3.3] "los 2 pueden editar": la otra persona también puede modificar esta publicación (borrarla sigue siendo solo de quien la subió)
  /* [v4.4.0] ids de imagen únicos (si el navegador propuso uno que ya existe se genera otro) y datos.imgs con sus medidas */
  const usados = new Set();
  for (const i of imgsPlan) { if (usados.has(i.id) || await db.prepare('SELECT 1 AS x FROM plan_imagenes WHERE id = ?').bind(i.id).first()) i.id = crypto.randomUUID(); usados.add(i.id); }
  if (imgsPlan.length) datos.imgs = imgsPlan.map((i) => ({ id: i.id, w: i.w, h: i.h }));
  await db.batch([
    db.prepare('INSERT INTO posts (id, autor, tipo, titulo, texto, url, datos, imagen, creado, actualizado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, data.quien, tipo, titulo || null, texto || null, url, JSON.stringify(datos), imagen, ahora, ahora),
    ...imgsPlan.map((i, k) => db.prepare('INSERT INTO plan_imagenes (id, post_id, orden, imagen, w, h) VALUES (?, ?, ?, ?, ?, ?)').bind(i.id, id, k, i.imagen, i.w, i.h)),
  ]);
  const fila = await db.prepare(`SELECT ${COLUMNAS} FROM posts WHERE id = ?`).bind(id).first();
  /* NUEVO v2.5: aviso para la otra persona ("M publicó un link: «título»") */
  const nuevo = aPost(fila);
  if (tipo === 'plan') { try { await sincronizarPlan(db, nuevo); } catch (e) { /* el calendario no debe frenar la publicación */ } }   // v3.0: un día importante por cada fecha del plan
  await notificar({ env, request, waitUntil }, db, { de: data.quien, tipo: 'post', post_id: id, texto: `${data.quien} publicó ${articuloTipo(tipo)}${tituloDe(nuevo) ? ': ' + tituloDe(nuevo) : ''}` });
  await revisar(db, data.quien, { env, request, waitUntil });   // [v3.5] logros que se pueden ganar al publicar (Primera vez?, Publicador compulsivo, SixSeven, Trabajo en equipo…)
  return json({ post: nuevo }, 201);
}
