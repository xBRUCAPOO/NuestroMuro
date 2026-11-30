/* ============================================================
   ideas/[id].js — PATCH /api/ideas/ID (marcar hecha / pendiente, cambiar el texto) y DELETE /api/ideas/ID   [NUEVO v3.4]
   Qué hace: los dos pueden marcar cualquier idea como hecha o pendiente y borrarla; el texto solo lo cambia quien la escribió.
   ============================================================ */
import { json, bd, limpiar } from '../../_lib/comun.js';
import { aIdea, LIM_IDEAS } from './index.js';
import { otorgarSeguro } from '../../_lib/logros.js';   // [v3.5] logros

const COLS = 'id, autor, texto, hecha, hecha_por, hecha_en, creado';

export async function onRequestPatch({ request, env, data, params }) {
  let c = {};
  try { c = await request.json(); } catch (e) { return json({ error: 'Datos no válidos.' }, 400); }
  if (!c || typeof c !== 'object') return json({ error: 'Datos no válidos.' }, 400);
  const db = await bd(env);
  const fila = await db.prepare(`SELECT ${COLS} FROM ideas WHERE id = ?`).bind(params.id).first();
  if (!fila) return json({ error: 'La idea ya no existe.' }, 404);
  let { texto, hecha, hecha_por: por, hecha_en: en } = fila;
  if (c.texto !== undefined) {
    if (fila.autor !== data.quien) return json({ error: 'Solo quien escribió la idea puede cambiar su texto.' }, 403);
    texto = limpiar(c.texto, LIM_IDEAS.texto);
    if (!texto) return json({ error: 'La idea no puede quedar vacía.' }, 400);
  }
  if (c.hecha !== undefined) { hecha = c.hecha === true ? 1 : 0; por = hecha ? data.quien : null; en = hecha ? Date.now() : null; }
  await db.prepare('UPDATE ideas SET texto = ?, hecha = ?, hecha_por = ?, hecha_en = ? WHERE id = ?').bind(texto, hecha, por, en, params.id).run();
  return json({ idea: aIdea(await db.prepare(`SELECT ${COLS} FROM ideas WHERE id = ?`).bind(params.id).first()) });
}

export async function onRequestDelete({ env, params, data }) {
  const db = await bd(env);
  await db.prepare('DELETE FROM ideas WHERE id = ?').bind(params.id).run();
  await otorgarSeguro(db, data.quien, 'basura');   // [v3.5] logro Basura: borrar algo
  return json({ ok: true });
}
