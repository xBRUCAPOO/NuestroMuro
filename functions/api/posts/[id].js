/* ============================================================
   posts/[id].js — PATCH /api/posts/ID (editar) y DELETE /api/posts/ID (borrar)
   Qué hace: permite a quien subió una publicación cambiar su texto/título/link/elementos de lista o borrarla.
   Para qué sirve: cada uno administra lo suyo; no se puede editar ni borrar lo que subió la otra persona.
   (Las encuestas solo permiten cambiar la pregunta; las opciones y los votos no se tocan.)
   ============================================================ */
import { json, bd, COLUMNAS, aPost, limpiar, urlValida, construirDatos, vistaPrevia, idsCategoriasValidos } from '../../_lib/comun.js';
import { notificar, refPost, otraPersona } from '../../_lib/notificar.js';   // v2.5: avisos
import { sincronizarPlan, borrarDiasDePlan } from '../../_lib/fechas.js';   // v3.0: días del calendario ligados al plan
import { validarImagenes } from '../../_lib/perfiles.js';   // [v4.4.0] imágenes de los planes
import { LIMITES } from '../../_lib/config.js';
import { revisar, otorgarSeguro } from '../../_lib/logros.js';   // [v3.5] logros

/* Busca la publicación y comprueba que sea del usuario con sesión. Devuelve { fila } o { respuesta } (error ya armado)
   [v3.3] Si la publicación es COMPARTIDA ("los 2 pueden editar") la otra persona también puede editarla (compartida = true); borrarla sigue siendo solo de quien la subió. */
async function propia(env, id, quien, compartida = false) {
  const db = await bd(env);
  const fila = await db.prepare(`SELECT ${COLUMNAS} FROM posts WHERE id = ?`).bind(id).first();
  if (!fila) return { respuesta: json({ error: 'La publicación ya no existe.' }, 404) };
  if (fila.autor !== quien && !(compartida && aPost(fila).datos.compartido)) return { respuesta: json({ error: 'Solo quien la subió puede modificarla.' }, 403) };
  return { fila, db };
}

export async function onRequestPatch({ request, env, data, params, waitUntil }) {
  const { fila, db, respuesta } = await propia(env, params.id, data.quien, true);   // [v3.3] true = también puede editar la otra persona si es compartida
  if (respuesta) return respuesta;
  let c = {};
  try { c = await request.json(); } catch (e) { return json({ error: 'Datos no válidos.' }, 400); }
  if (!c || typeof c !== 'object') return json({ error: 'Datos no válidos.' }, 400);   // [v3.2.1] un cuerpo "null", un número o un texto suelto daba error 500 (ahora responde 400)

  const previo = aPost(fila);
  const titulo = c.titulo !== undefined ? limpiar(c.titulo, LIMITES.titulo) : previo.titulo;
  const texto = c.texto !== undefined ? limpiar(c.texto, LIMITES.texto) : previo.texto;
  let url = previo.url, datosPrevios = previo.datos;

  if (previo.tipo === 'nota' && !texto && !titulo) return json({ error: 'La nota no puede quedar vacía.' }, 400);
  if (previo.tipo === 'encuesta' && !titulo) return json({ error: 'La encuesta necesita su pregunta.' }, 400);
  if (previo.tipo === 'plan' && !titulo) return json({ error: 'El plan necesita su nombre.' }, 400);   // v2.3
  if (previo.tipo === 'link' && c.url !== undefined) {
    url = urlValida(c.url);
    if (!url) return json({ error: 'Escribe una dirección válida (que empiece con http:// o https://).' }, 400);
    if (url !== previo.url) datosPrevios = { ...datosPrevios, vista: undefined };   // cambió el link: la vista previa vieja ya no sirve
  }
  /* Lista: se envía completa con el estado "hecho" de cada elemento; el resto de tipos conserva sus datos */
  /* v2.3: el plan también se reconstruye al editar (días, hora y lugar); los estados de los días que se mantienen se conservan */
  const reconstruir = previo.tipo === 'lista' || ((previo.tipo === 'plan' || previo.tipo === 'encuesta') && c.datos !== undefined);   // v3.0: la encuesta también (fecha límite)
  const r = reconstruir ? construirDatos(previo.tipo, c.datos, datosPrevios) : { datos: datosPrevios };
  if (r.error) return json({ error: r.error }, 400);
  if (previo.tipo === 'link' && !r.datos.vista) r.datos.vista = await vistaPrevia(url);

  /* NUEVO v2.1: categorías. Si el navegador las envía se validan; si no, se conservan las que ya tenía (sin las borradas) */
  const catsPrevias = await idsCategoriasValidos(db, previo.datos.categorias);
  r.datos.categorias = c.categorias !== undefined ? await idsCategoriasValidos(db, c.categorias) : catsPrevias;

  /* [v3.3] "Los 2 pueden editar": solo quien subió la publicación puede activar o desactivar la opción; si no la manda (o la manda otra persona) se conserva */
  const compartida = fila.autor === data.quien && c.compartido !== undefined ? c.compartido === true : !!previo.datos.compartido;
  if (compartida) r.datos.compartido = true; else delete r.datos.compartido;

  /* NUEVO v2.2: los comentarios nunca se pierden al editar (las listas se reconstruyen desde cero, así que se copian aparte) */
  if (previo.datos.comentarios) r.datos.comentarios = previo.datos.comentarios;
  /* [v4.4.0] Imágenes del plan: c.imagenes = { quitar: [ids], nuevas: [{ id, imagen, w, h }] } (como mucho 4 en total). Si no se manda, se conservan las que ya tenía */
  let imgsQuitar = [], imgsNuevas = [], imgsFinal = Array.isArray(previo.datos.imgs) ? previo.datos.imgs : [];
  /* [v4.7.0] vale para todos los tipos salvo 'foto' (antes solo planes) */
  if (previo.tipo !== 'foto' && c.imagenes && typeof c.imagenes === 'object') {
    imgsQuitar = (Array.isArray(c.imagenes.quitar) ? c.imagenes.quitar : []).filter((x) => imgsFinal.some((i) => i.id === x));
    const quedan = imgsFinal.filter((i) => !imgsQuitar.includes(i.id));
    const v = validarImagenes(c.imagenes.nuevas, Math.max(0, 4 - quedan.length));
    if (v.error) return json({ error: v.error }, 400);
    imgsNuevas = v.imgs; const usados = new Set(quedan.map((i) => i.id));
    for (const i of imgsNuevas) { if (usados.has(i.id) || await db.prepare('SELECT 1 AS x FROM plan_imagenes WHERE id = ?').bind(i.id).first()) i.id = crypto.randomUUID(); usados.add(i.id); }
    imgsFinal = [...quedan, ...imgsNuevas.map((i) => ({ id: i.id, w: i.w, h: i.h }))];
  }
  if (previo.tipo !== 'foto') { if (imgsFinal.length) r.datos.imgs = imgsFinal; else delete r.datos.imgs; }   // [v4.7.0] todos los tipos menos foto
  if (previo.datos.fijado) r.datos.fijado = previo.datos.fijado;                            // [v3.4] editar no desfija la publicación (las listas se reconstruyen desde cero)

  /* NUEVO v2.1: "editado". Solo se marca si de verdad cambió algo del contenido (título, texto, link, elementos de la lista o
     categorías); guardar sin tocar nada, o dar corazón/votar, no cuenta como edición. */
  const ahora = Date.now();
  const mismoItems = JSON.stringify(previo.datos.items || null) === JSON.stringify(r.datos.items || null);
  const mismasCats = JSON.stringify(catsPrevias) === JSON.stringify(r.datos.categorias);
  /* v2.3: en un plan también cuenta como edición cambiar las fechas, la hora o el lugar (cambiar el estado de un día NO cuenta) */
  const planDe = (d) => JSON.stringify([(d.dias || []).map((x) => x.f), d.hora || '', d.lugar || '']);
  const mismoPlan = previo.tipo !== 'plan' || planDe(previo.datos) === planDe(r.datos);
  const cambio = imgsQuitar.length > 0 || imgsNuevas.length > 0 || titulo !== previo.titulo || texto !== previo.texto || url !== previo.url || !mismoItems || !mismasCats || !mismoPlan;
  r.datos.editado = cambio ? ahora : (previo.datos.editado || 0);
  /* [v3.4] "editores": cuántas veces editó cada persona esta publicación (cambios reales de contenido). Para qué sirve: la estadística "Ediciones" (solo cuenta desde esta versión) */
  const editores = { ...(previo.datos.editores || {}) };
  if (cambio) editores[data.quien] = (Number(editores[data.quien]) || 0) + 1;
  if (Object.keys(editores).length) r.datos.editores = editores;

  await db.batch([
    db.prepare('UPDATE posts SET titulo = ?, texto = ?, url = ?, datos = ?, actualizado = ? WHERE id = ?').bind(titulo || null, texto || null, url, JSON.stringify(r.datos), ahora, params.id),
    ...imgsQuitar.map((x) => db.prepare('DELETE FROM plan_imagenes WHERE id = ? AND post_id = ?').bind(x, params.id)),
    ...imgsNuevas.map((i) => db.prepare('INSERT INTO plan_imagenes (id, post_id, orden, imagen, w, h) VALUES (?, ?, ?, ?, ?, ?)').bind(i.id, params.id, imgsFinal.findIndex((x) => x.id === i.id), i.imagen, i.w, i.h)),
  ]);
  const nueva = await db.prepare(`SELECT ${COLUMNAS} FROM posts WHERE id = ?`).bind(params.id).first();
  if (previo.tipo === 'plan') { try { await sincronizarPlan(db, aPost(nueva)); } catch (e) { /* el calendario no debe frenar la edición */ } }   // v3.0: fechas/título/estado cambiados → se actualizan sus días
  /* NUEVO v2.5: aviso "M editó su link «título»" (solo si de verdad cambió el contenido, igual que la marca "editado") */
  if (cambio) await notificar({ env, request, waitUntil }, db, { de: data.quien, tipo: 'editar', post_id: params.id, texto: `${data.quien} editó ${refPost(aPost(nueva), otraPersona(data.quien))}` });
  /* [v3.6.0] Si lo edita la OTRA persona (post compartido) cuenta como interacción con la publicación: logro "Visto" de quien la subió (se guarda solo la primera vez) */
  if (fila.autor !== data.quien) await db.prepare('INSERT OR IGNORE INTO post_toques (post_id, quien, t) VALUES (?, ?, ?)').bind(params.id, data.quien, Date.now()).run();
  await revisar(db, data.quien, { env, request, waitUntil });   // [v3.5] editar puede dar logros (Trabajo en equipo al activar el interruptor, SixSeven si se agrega un 67…)
  return json({ post: aPost(nueva) });
}

export async function onRequestDelete({ request, env, data, params, waitUntil }) {
  const { fila, db, respuesta } = await propia(env, params.id, data.quien);
  if (respuesta) return respuesta;
  await db.batch([db.prepare('DELETE FROM posts WHERE id = ?').bind(params.id), db.prepare('DELETE FROM plan_imagenes WHERE post_id = ?').bind(params.id)]);   // [v4.4.0] + imágenes del plan
  /* [v3.5] logros: "Basura" por borrar algo y "Arrepentimiento" si la publicación tenía menos de 1 hora (solo la puede borrar quien la subió) */
  await otorgarSeguro(db, data.quien, 'basura');
  if (Date.now() - fila.creado < 3600000) await otorgarSeguro(db, data.quien, 'arrepentimiento');
  try { await borrarDiasDePlan(db, params.id); } catch (e) { /* ya no importa */ }   // v3.0: los días ligados al plan desaparecen con él
  /* NUEVO v2.5: aviso "M eliminó su nota «título»" (sin enlace: la publicación ya no existe) */
  await notificar({ env, request, waitUntil }, db, { de: data.quien, tipo: 'borrar', texto: `${data.quien} eliminó ${refPost(aPost(fila), otraPersona(data.quien))}` });
  return json({ ok: true });
}
