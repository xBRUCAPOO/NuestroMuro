/* ============================================================
   notas/columnas/index.js — POST /api/notas/columnas (crear una columna)   [NUEVO v4.9.0]
   Qué hace: agrega una columna al FINAL de un tablero propio. El tablero se comprueba contra el dueño de la sesión.
   Para qué sirve: armar las columnas (Pendiente, En curso, Hecho…) de un tablero.
   ============================================================ */
import { json, bd } from '../../../_lib/comun.js';
import { LIM_NOTAS, ID_RE, nombreLimpio, ordenValido } from '../../../_lib/notas.js';

export async function onRequestPost({ request, env, data }) {
  let c = {};
  try { c = await request.json(); } catch (e) { return json({ error: 'Datos no válidos.' }, 400); }
  if (!c || typeof c !== 'object') return json({ error: 'Datos no válidos.' }, 400);
  const nombre = nombreLimpio(c.nombre);
  if (!nombre) return json({ error: 'Ponle un nombre a la columna.' }, 400);
  const db = await bd(env);
  const tab = typeof c.tablero === 'string' ? await db.prepare('SELECT id FROM notas_tableros WHERE id = ? AND dueno = ?').bind(c.tablero, data.quien).first() : null;
  if (!tab) return json({ error: 'El tablero ya no existe.' }, 404);
  const n = await db.prepare('SELECT COUNT(*) AS n, COALESCE(MAX(orden), 0) AS m FROM notas_columnas WHERE dueno = ? AND tablero = ?').bind(data.quien, tab.id).first();
  if (n.n >= LIM_NOTAS.columnas) return json({ error: `Un tablero puede tener hasta ${LIM_NOTAS.columnas} columnas.` }, 400);
  let id = typeof c.id === 'string' && ID_RE.test(c.id) ? c.id : crypto.randomUUID();
  const ya = await db.prepare('SELECT id, dueno, tablero, nombre, orden, creado, actualizado FROM notas_columnas WHERE id = ?').bind(id).first();
  if (ya) { if (ya.dueno === data.quien) return json({ columna: { id: ya.id, tablero: ya.tablero, nombre: ya.nombre, orden: ya.orden, creado: ya.creado, actualizado: ya.actualizado } }, 200); id = crypto.randomUUID(); }
  const ahora = Date.now(), orden = ordenValido(c.orden) ? c.orden : n.m + 1024;
  await db.prepare('INSERT INTO notas_columnas (id, dueno, tablero, nombre, orden, creado, actualizado) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, data.quien, tab.id, nombre, orden, ahora, ahora).run();
  return json({ columna: { id, tablero: tab.id, nombre, orden, creado: ahora, actualizado: ahora } }, 201);
}
