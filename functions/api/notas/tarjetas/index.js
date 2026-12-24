/* ============================================================
   notas/tarjetas/index.js — POST /api/notas/tarjetas (crear una tarjeta)   [NUEVO v4.9.0]
   Qué hace: crea una tarjeta PRIVADA al final de una columna propia. Admite los mismos tipos que el muro (nota, lista, encuesta, foto, link y plan),
   con las mismas reglas, hasta 4 imágenes, una etiqueta de color (1…8, 0 = sin etiqueta) y una fecha límite opcional ("vence").
   Si la tarjeta es un plan o tiene fecha límite, sus días aparecen en el Calendario compartido pero PRIVADOS (solo su dueño los ve y recibe los avisos).
   Para qué sirve: publicar en Notas como se publica en el muro, pero solo para uno mismo. No genera avisos para la otra persona ni cuenta para logros.
   ============================================================ */
import { json, bd, TIPOS, limpiar, urlValida, construirDatos, vistaPrevia, fechaValida } from '../../../_lib/comun.js';
import { validarImagenes } from '../../../_lib/perfiles.js';
import { LIMITES } from '../../../_lib/config.js';
import { LIM_NOTAS, ID_RE, COLS_TARJETA, aTarjeta, ordenValido, sincronizarDiasTarjeta } from '../../../_lib/notas.js';

export async function onRequestPost({ request, env, data }) {
  let c = {};
  try { c = await request.json(); } catch (e) { return json({ error: 'Datos no válidos.' }, 400); }
  if (!c || typeof c !== 'object') return json({ error: 'Datos no válidos.' }, 400);
  const tipo = c.tipo;
  if (!TIPOS.includes(tipo)) return json({ error: 'Tipo de tarjeta no válido.' }, 400);
  const titulo = limpiar(c.titulo, LIMITES.titulo), texto = limpiar(c.texto, LIMITES.texto);
  let url = null, imagen = null;

  /* Reglas por tipo (las mismas que en el muro) */
  if (tipo === 'nota' && !texto && !titulo) return json({ error: 'Escribe algo en la nota.' }, 400);
  if (tipo === 'encuesta' && !titulo) return json({ error: 'Escribe la pregunta de la encuesta.' }, 400);
  if (tipo === 'plan' && !titulo) return json({ error: 'Ponle un nombre al plan.' }, 400);
  if (tipo === 'link') { url = urlValida(c.url); if (!url) return json({ error: 'Escribe una dirección válida (que empiece con http:// o https://).' }, 400); }
  if (tipo === 'foto') {
    if (typeof c.imagen !== 'string' || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(c.imagen)) return json({ error: 'Falta la foto.' }, 400);
    if (c.imagen.length > LIMITES.imagen) return json({ error: 'La foto es demasiado pesada.' }, 413);
    imagen = c.imagen;
  }
  const { datos, error } = construirDatos(tipo, c.datos);
  if (error) return json({ error }, 400);
  delete datos.corazones;                                          // en Notas no hay corazones ni comentarios: es solo para uno
  let imgs = [];
  if (tipo !== 'foto') { const v = validarImagenes(c.imagenes, LIM_NOTAS.imagenes); if (v.error) return json({ error: v.error }, 400); imgs = v.imgs; }
  const etq = Number.isInteger(c.etiqueta) && c.etiqueta >= 1 && c.etiqueta <= LIM_NOTAS.etiquetas ? c.etiqueta : 0;
  const vence = fechaValida(c.vence) ? c.vence : '';
  if (etq) datos.etiqueta = etq;
  if (vence) datos.vence = vence;
  if (tipo === 'lista' || tipo === 'encuesta') { if (vence) datos.limite = vence; else delete datos.limite; }   // en listas y encuestas la fecha límite es la misma que ya conocen ("Expirado")

  const db = await bd(env);
  /* la columna tiene que ser MÍA: de ahí sale el tablero (el navegador no elige el tablero) */
  const col = typeof c.columna === 'string' ? await db.prepare('SELECT id, tablero FROM notas_columnas WHERE id = ? AND dueno = ?').bind(c.columna, data.quien).first() : null;
  if (!col) return json({ error: 'La columna ya no existe.' }, 404);
  const cuenta = await db.prepare('SELECT COUNT(*) AS n, COALESCE(MAX(orden), 0) AS m FROM notas_tarjetas WHERE dueno = ? AND columna = ?').bind(data.quien, col.id).first();
  const total = await db.prepare('SELECT COUNT(*) AS n FROM notas_tarjetas WHERE dueno = ? AND tablero = ?').bind(data.quien, col.tablero).first();
  if (total.n >= LIM_NOTAS.tarjetas) return json({ error: `Un tablero puede tener hasta ${LIM_NOTAS.tarjetas} tarjetas.` }, 400);

  /* id propuesto por el navegador (así la tarjeta que ya se ve es la definitiva): solo UUID y que no exista; si ya existía y es mía es el mismo envío repetido */
  let id = typeof c.id === 'string' && ID_RE.test(c.id) ? c.id : crypto.randomUUID();
  const ya = await db.prepare(`SELECT ${COLS_TARJETA} FROM notas_tarjetas WHERE id = ?`).bind(id).first();
  if (ya) { if (ya.dueno === data.quien) return json({ tarjeta: aTarjeta(ya) }, 200); id = crypto.randomUUID(); }
  const usados = new Set();
  for (const i of imgs) { if (usados.has(i.id) || await db.prepare('SELECT 1 AS x FROM notas_imagenes WHERE id = ?').bind(i.id).first()) i.id = crypto.randomUUID(); usados.add(i.id); }
  if (imgs.length) datos.imgs = imgs.map((i) => ({ id: i.id, w: i.w, h: i.h }));

  const ahora = Date.now(), orden = ordenValido(c.orden) ? c.orden : cuenta.m + 1024;
  await db.batch([
    db.prepare('INSERT INTO notas_tarjetas (id, dueno, tablero, columna, orden, tipo, titulo, texto, url, datos, imagen, creado, actualizado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, data.quien, col.tablero, col.id, orden, tipo, titulo || null, texto || null, url, JSON.stringify(datos), imagen, ahora, ahora),
    ...imgs.map((i, k) => db.prepare('INSERT INTO notas_imagenes (id, tarjeta, dueno, orden, imagen, w, h) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(i.id, id, data.quien, k, i.imagen, i.w, i.h)),
  ]);
  if (tipo === 'link') {                                           // vista previa del sitio (si se puede leer); se guarda aparte para no demorar la respuesta de más
    datos.vista = await vistaPrevia(url);
    await db.prepare('UPDATE notas_tarjetas SET datos = ? WHERE id = ? AND dueno = ?').bind(JSON.stringify(datos), id, data.quien).run();
  }
  const fila = await db.prepare(`SELECT ${COLS_TARJETA} FROM notas_tarjetas WHERE id = ?`).bind(id).first();
  const t = aTarjeta(fila);
  if (tipo === 'plan' || vence) { try { await sincronizarDiasTarjeta(db, t); } catch (e) { /* el calendario no debe frenar la tarjeta */ } }
  return json({ tarjeta: t }, 201);
}
