/* ============================================================
   notas/tarjetas/[id].js — PUT (editar / mover / acciones) y DELETE /api/notas/tarjetas/ID   [NUEVO v4.9.0]
   Qué hace (todo SOLO sobre tarjetas del dueño de la sesión; una ajena responde 404 como si no existiera):
   - PUT con { columna, orden }: mueve la tarjeta (a otra columna, también de otro tablero propio) o la reordena.
   - PUT con { accion: 'item' | 'voto' | 'dia', … }: tildar un elemento de la lista, votar en una encuesta, cambiar el estado de un día de un plan.
   - PUT con { titulo, texto, url, datos, imagenes: { quitar, nuevas }, etiqueta, vence }: editar el contenido.
   - DELETE: borra la tarjeta con sus imágenes y los días que dejó en el calendario.
   Para qué sirve: todo lo que se hace con una tarjeta del tablero privado.
   ============================================================ */
import { json, bd, limpiar, urlValida, construirDatos, vistaPrevia, fechaValida, ponerEstadoDia, hoyAR } from '../../../_lib/comun.js';
import { validarImagenes } from '../../../_lib/perfiles.js';
import { LIMITES } from '../../../_lib/config.js';
import { LIM_NOTAS, COLS_TARJETA, aTarjeta, ordenValido, sincronizarDiasTarjeta, borrarDiasTarjetas } from '../../../_lib/notas.js';

export async function onRequestPut({ request, env, data, params }) {
  const db = await bd(env);
  const fila = await db.prepare(`SELECT ${COLS_TARJETA} FROM notas_tarjetas WHERE id = ? AND dueno = ?`).bind(params.id, data.quien).first();
  if (!fila) return json({ error: 'La tarjeta ya no existe.' }, 404);
  let c = {};
  try { c = await request.json(); } catch (e) { return json({ error: 'Datos no válidos.' }, 400); }
  if (!c || typeof c !== 'object') return json({ error: 'Datos no válidos.' }, 400);
  const previo = aTarjeta(fila), ahora = Date.now();

  /* ---------- Acciones sobre el contenido (tildar, votar, cambiar un día) ---------- */
  if (c.accion !== undefined) {
    const d = JSON.parse(JSON.stringify(previo.datos));
    if (c.accion === 'item') {
      if (previo.tipo !== 'lista' || !Array.isArray(d.items) || !d.items[c.indice]) return json({ error: 'Ese elemento ya no existe.' }, 400);
      const it = d.items[c.indice]; it.hecho = c.hecho === true;
      if (it.hecho) it.por = data.quien; else delete it.por;
    } else if (c.accion === 'voto') {
      if (previo.tipo !== 'encuesta' || !Array.isArray(d.opciones) || !d.opciones[c.opcion]) return json({ error: 'Esa opción ya no existe.' }, 400);
      if (d.limite && d.limite < hoyAR()) return json({ error: 'La encuesta ya venció.' }, 400);
      const yaVotaba = d.opciones[c.opcion].votos.includes(data.quien);
      d.opciones.forEach((o) => { o.votos = o.votos.filter((x) => x !== data.quien); });
      if (!yaVotaba) d.opciones[c.opcion].votos.push(data.quien);
    } else if (c.accion === 'dia') {
      if (previo.tipo !== 'plan' || !Array.isArray(d.dias)) return json({ error: 'Esta tarjeta no es un plan.' }, 400);
      const cambios = Array.isArray(c.cambios) ? c.cambios.slice(0, 200) : [];
      for (const x of cambios) { const e = ponerEstadoDia(d, x && x.fecha, x && x.estado); if (e) return json({ error: e }, 400); }
    } else return json({ error: 'Acción no válida.' }, 400);
    await db.prepare('UPDATE notas_tarjetas SET datos = ?, actualizado = ? WHERE id = ? AND dueno = ?').bind(JSON.stringify(d), ahora, params.id, data.quien).run();
    const nueva = aTarjeta(await db.prepare(`SELECT ${COLS_TARJETA} FROM notas_tarjetas WHERE id = ?`).bind(params.id).first());
    if (c.accion === 'dia') { try { await sincronizarDiasTarjeta(db, nueva); } catch (e) { /* el calendario no debe frenar la acción */ } }
    return json({ tarjeta: nueva });
  }

  /* ---------- Mover / reordenar ---------- */
  let columna = fila.columna, tablero = fila.tablero, orden = fila.orden;
  if (c.columna !== undefined) {
    const col = typeof c.columna === 'string' ? await db.prepare('SELECT id, tablero FROM notas_columnas WHERE id = ? AND dueno = ?').bind(c.columna, data.quien).first() : null;
    if (!col) return json({ error: 'La columna ya no existe.' }, 404);
    columna = col.id; tablero = col.tablero;
  }
  if (c.orden !== undefined) { if (!ordenValido(c.orden)) return json({ error: 'El orden no es válido.' }, 400); orden = c.orden; }

  /* ---------- Editar el contenido ---------- */
  const editaContenido = ['titulo', 'texto', 'url', 'datos', 'imagenes', 'etiqueta', 'vence'].some((k) => c[k] !== undefined);
  if (!editaContenido) {
    await db.prepare('UPDATE notas_tarjetas SET columna = ?, tablero = ?, orden = ?, actualizado = ? WHERE id = ? AND dueno = ?').bind(columna, tablero, orden, ahora, params.id, data.quien).run();
    return json({ tarjeta: aTarjeta(await db.prepare(`SELECT ${COLS_TARJETA} FROM notas_tarjetas WHERE id = ?`).bind(params.id).first()) });
  }
  const titulo = c.titulo !== undefined ? limpiar(c.titulo, LIMITES.titulo) : previo.titulo;
  const texto = c.texto !== undefined ? limpiar(c.texto, LIMITES.texto) : previo.texto;
  let url = previo.url;
  if (previo.tipo === 'nota' && !texto && !titulo) return json({ error: 'La nota no puede quedar vacía.' }, 400);
  if (previo.tipo === 'encuesta' && !titulo) return json({ error: 'La encuesta necesita su pregunta.' }, 400);
  if (previo.tipo === 'plan' && !titulo) return json({ error: 'El plan necesita su nombre.' }, 400);
  let datosBase = previo.datos;
  if (previo.tipo === 'link' && c.url !== undefined) {
    url = urlValida(c.url);
    if (!url) return json({ error: 'Escribe una dirección válida (que empiece con http:// o https://).' }, 400);
    if (url !== previo.url) datosBase = { ...datosBase, vista: undefined };   // cambió el link: la vista previa vieja ya no sirve
  }
  /* Lista, plan y encuesta se reconstruyen cuando llegan sus datos (los estados de los días y las opciones se conservan igual que en el muro) */
  const reconstruir = c.datos !== undefined && ['lista', 'plan', 'encuesta'].includes(previo.tipo);
  const r = reconstruir ? construirDatos(previo.tipo, c.datos, datosBase) : { datos: JSON.parse(JSON.stringify(datosBase)) };
  if (r.error) return json({ error: r.error }, 400);
  const datos = r.datos; delete datos.corazones;
  if (previo.tipo === 'link' && !datos.vista) datos.vista = await vistaPrevia(url);

  /* etiqueta y fecha límite: si no llegan se conservan (las listas se reconstruyen desde cero, así que se vuelven a poner) */
  const etq = c.etiqueta !== undefined ? (Number.isInteger(c.etiqueta) && c.etiqueta >= 1 && c.etiqueta <= LIM_NOTAS.etiquetas ? c.etiqueta : 0) : previo.etiqueta;
  const vence = c.vence !== undefined ? (fechaValida(c.vence) ? c.vence : '') : previo.vence;
  if (etq) datos.etiqueta = etq; else delete datos.etiqueta;
  if (vence) datos.vence = vence; else delete datos.vence;
  if (previo.tipo === 'lista' || previo.tipo === 'encuesta') { if (vence) datos.limite = vence; else delete datos.limite; }

  /* Imágenes: c.imagenes = { quitar: [ids], nuevas: [{ id, imagen, w, h }] } (como mucho 4 en total); si no llega se conservan las que ya tenía */
  let quitar = [], nuevas = [], imgsFinal = Array.isArray(previo.datos.imgs) ? previo.datos.imgs : [];
  if (previo.tipo !== 'foto' && c.imagenes && typeof c.imagenes === 'object') {
    quitar = (Array.isArray(c.imagenes.quitar) ? c.imagenes.quitar : []).filter((x) => imgsFinal.some((i) => i.id === x));
    const quedan = imgsFinal.filter((i) => !quitar.includes(i.id));
    const v = validarImagenes(c.imagenes.nuevas, Math.max(0, LIM_NOTAS.imagenes - quedan.length));
    if (v.error) return json({ error: v.error }, 400);
    nuevas = v.imgs; const usados = new Set(quedan.map((i) => i.id));
    for (const i of nuevas) { if (usados.has(i.id) || await db.prepare('SELECT 1 AS x FROM notas_imagenes WHERE id = ?').bind(i.id).first()) i.id = crypto.randomUUID(); usados.add(i.id); }
    imgsFinal = [...quedan, ...nuevas.map((i) => ({ id: i.id, w: i.w, h: i.h }))];
  }
  if (previo.tipo !== 'foto') { if (imgsFinal.length) datos.imgs = imgsFinal; else delete datos.imgs; }

  await db.batch([
    db.prepare('UPDATE notas_tarjetas SET titulo = ?, texto = ?, url = ?, datos = ?, columna = ?, tablero = ?, orden = ?, actualizado = ? WHERE id = ? AND dueno = ?')
      .bind(titulo || null, texto || null, url, JSON.stringify(datos), columna, tablero, orden, ahora, params.id, data.quien),
    ...quitar.map((x) => db.prepare('DELETE FROM notas_imagenes WHERE id = ? AND tarjeta = ? AND dueno = ?').bind(x, params.id, data.quien)),
    ...nuevas.map((i) => db.prepare('INSERT INTO notas_imagenes (id, tarjeta, dueno, orden, imagen, w, h) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(i.id, params.id, data.quien, imgsFinal.findIndex((x) => x.id === i.id), i.imagen, i.w, i.h)),
  ]);
  const nueva = aTarjeta(await db.prepare(`SELECT ${COLS_TARJETA} FROM notas_tarjetas WHERE id = ?`).bind(params.id).first());
  try { await sincronizarDiasTarjeta(db, nueva); } catch (e) { /* el calendario no debe frenar la edición */ }   // fechas / título / fecha límite cambiados → se actualizan sus días
  return json({ tarjeta: nueva });
}

export async function onRequestDelete({ env, data, params }) {
  const db = await bd(env);
  const fila = await db.prepare('SELECT id FROM notas_tarjetas WHERE id = ? AND dueno = ?').bind(params.id, data.quien).first();
  if (!fila) return json({ ok: true });
  await db.batch([db.prepare('DELETE FROM notas_imagenes WHERE tarjeta = ? AND dueno = ?').bind(params.id, data.quien), db.prepare('DELETE FROM notas_tarjetas WHERE id = ? AND dueno = ?').bind(params.id, data.quien)]);
  try { await borrarDiasTarjetas(db, data.quien, [params.id]); } catch (e) { /* ya no importa */ }   // los días del calendario desaparecen con la tarjeta
  return json({ ok: true });
}
