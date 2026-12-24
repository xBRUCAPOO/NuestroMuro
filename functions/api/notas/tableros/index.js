/* ============================================================
   notas/tableros/index.js — POST /api/notas/tableros (crear un tablero)   [NUEVO v4.9.0]
   Qué hace: crea un tablero VACÍO (sin columnas) a nombre de quien tiene la sesión. El navegador puede proponer el id (para verlo al instante).
   Para qué sirve: tener varios tableros privados (Ideas, Personal, Regalos…).
   ============================================================ */
import { json, bd } from '../../../_lib/comun.js';
import { LIM_NOTAS, ID_RE, nombreLimpio, ordenValido } from '../../../_lib/notas.js';

export async function onRequestPost({ request, env, data }) {
  let c = {};
  try { c = await request.json(); } catch (e) { return json({ error: 'Datos no válidos.' }, 400); }
  if (!c || typeof c !== 'object') return json({ error: 'Datos no válidos.' }, 400);
  const nombre = nombreLimpio(c.nombre);
  if (!nombre) return json({ error: 'Ponle un nombre al tablero.' }, 400);
  const db = await bd(env);
  const n = await db.prepare('SELECT COUNT(*) AS n, COALESCE(MAX(orden), 0) AS m FROM notas_tableros WHERE dueno = ?').bind(data.quien).first();
  if (n.n >= LIM_NOTAS.tableros) return json({ error: `Puedes tener hasta ${LIM_NOTAS.tableros} tableros.` }, 400);
  /* id propuesto por el navegador: solo se acepta si tiene formato UUID y todavía no existe (si ya existía y es mío es el mismo envío repetido: se devuelve ese) */
  let id = typeof c.id === 'string' && ID_RE.test(c.id) ? c.id : crypto.randomUUID();
  const ya = await db.prepare('SELECT id, nombre, orden, creado, actualizado, dueno FROM notas_tableros WHERE id = ?').bind(id).first();
  if (ya) { if (ya.dueno === data.quien) return json({ tablero: { id: ya.id, nombre: ya.nombre, orden: ya.orden, creado: ya.creado, actualizado: ya.actualizado } }, 200); id = crypto.randomUUID(); }
  const ahora = Date.now(), orden = ordenValido(c.orden) ? c.orden : n.m + 1024;
  await db.prepare('INSERT INTO notas_tableros (id, dueno, nombre, orden, creado, actualizado) VALUES (?, ?, ?, ?, ?, ?)').bind(id, data.quien, nombre, orden, ahora, ahora).run();
  return json({ tablero: { id, nombre, orden, creado: ahora, actualizado: ahora } }, 201);
}
