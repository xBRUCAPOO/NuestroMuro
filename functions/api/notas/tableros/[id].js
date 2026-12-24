/* ============================================================
   notas/tableros/[id].js — PUT (renombrar / ordenar) y DELETE (borrar) /api/notas/tableros/ID   [NUEVO v4.9.0]
   Qué hace: solo el dueño. Borrar un tablero borra TAMBIÉN sus columnas, tarjetas, imágenes y los días que esas tarjetas dejaron en el calendario.
   Para qué sirve: administrar los tableros privados. Un tablero de la otra persona responde "no existe" (404), igual que uno inexistente.
   ============================================================ */
import { json, bd } from '../../../_lib/comun.js';
import { nombreLimpio, ordenValido, borrarTarjetasDe } from '../../../_lib/notas.js';

export async function onRequestPut({ request, env, data, params }) {
  const db = await bd(env);
  const fila = await db.prepare('SELECT id FROM notas_tableros WHERE id = ? AND dueno = ?').bind(params.id, data.quien).first();
  if (!fila) return json({ error: 'El tablero ya no existe.' }, 404);
  let c = {};
  try { c = await request.json(); } catch (e) { return json({ error: 'Datos no válidos.' }, 400); }
  if (!c || typeof c !== 'object') return json({ error: 'Datos no válidos.' }, 400);
  const sets = [], vals = [];
  if (c.nombre !== undefined) { const n = nombreLimpio(c.nombre); if (!n) return json({ error: 'Ponle un nombre al tablero.' }, 400); sets.push('nombre = ?'); vals.push(n); }
  if (c.orden !== undefined) { if (!ordenValido(c.orden)) return json({ error: 'El orden no es válido.' }, 400); sets.push('orden = ?'); vals.push(c.orden); }
  if (!sets.length) return json({ ok: true });
  await db.prepare(`UPDATE notas_tableros SET ${sets.join(', ')}, actualizado = ? WHERE id = ? AND dueno = ?`).bind(...vals, Date.now(), params.id, data.quien).run();
  return json({ ok: true });
}

export async function onRequestDelete({ env, data, params }) {
  const db = await bd(env);
  const fila = await db.prepare('SELECT id FROM notas_tableros WHERE id = ? AND dueno = ?').bind(params.id, data.quien).first();
  if (!fila) return json({ ok: true });
  await borrarTarjetasDe(db, data.quien, 'tablero', params.id);
  await db.batch([db.prepare('DELETE FROM notas_columnas WHERE tablero = ? AND dueno = ?').bind(params.id, data.quien), db.prepare('DELETE FROM notas_tableros WHERE id = ? AND dueno = ?').bind(params.id, data.quien)]);
  return json({ ok: true });
}
