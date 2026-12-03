/* ============================================================
   deudas/[id]/comentarios.js — POST /api/deudas/ID/comentarios   [NUEVO v4.1.0]
   Qué hace: agrega un comentario a un movimiento del historial de deudas: { id?, texto }. Avisa a la otra persona.
   Para qué sirve: aclarar o conversar sobre un movimiento ("¿ya me lo pasaste?", "falta el vuelto"…).
   ============================================================ */
import { json, bd, limpiar } from '../../../_lib/comun.js';
import { notificar, recortar } from '../../../_lib/notificar.js';
import { ID_RE } from '../../../_lib/perfiles.js';
import { LIM_DEUDAS } from '../index.js';

export async function onRequestPost({ request, env, params, data, waitUntil }) {
  let c = {};
  try { c = await request.json(); } catch (e) { return json({ error: 'Datos no válidos.' }, 400); }
  const texto = limpiar(c && c.texto, LIM_DEUDAS.comentario);
  if (!texto) return json({ error: 'Escribe el comentario.' }, 400);
  const db = await bd(env);
  const mov = await db.prepare('SELECT id, titulo FROM deudas_mov WHERE id = ?').bind(params.id).first();
  if (!mov) return json({ error: 'Ese movimiento ya no existe.' }, 404);
  const { n } = await db.prepare('SELECT COUNT(*) AS n FROM deudas_com').first();
  if (n >= LIM_DEUDAS.comentarios) return json({ error: 'Ya hay demasiados comentarios guardados.' }, 400);
  let id = typeof c.id === 'string' && ID_RE.test(c.id) ? c.id : crypto.randomUUID();
  if (await db.prepare('SELECT 1 AS x FROM deudas_com WHERE id = ?').bind(id).first()) id = crypto.randomUUID();
  const creado = Date.now();
  await db.prepare('INSERT INTO deudas_com (id, mov_id, autor, texto, creado) VALUES (?, ?, ?, ?, ?)').bind(id, mov.id, data.quien, texto, creado).run();
  await notificar({ env, request, waitUntil }, db, { de: data.quien, tipo: 'deuda', texto: `${data.quien} comentó en «${mov.titulo}» (Deudas): ${recortar(texto, 100)}` });
  return json({ comentario: { id, autor: data.quien, texto, creado } }, 201);
}
