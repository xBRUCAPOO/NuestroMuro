/* ============================================================
   deudas/comentario/[id].js — DELETE /api/deudas/comentario/ID   [NUEVO v4.1.0]
   Qué hace: borra un comentario del historial de deudas. Solo lo puede borrar quien lo escribió.
   ============================================================ */
import { json, bd } from '../../../_lib/comun.js';

export async function onRequestDelete({ env, params, data }) {
  const db = await bd(env);
  const c = await db.prepare('SELECT autor FROM deudas_com WHERE id = ?').bind(params.id).first();
  if (!c) return json({ ok: true });
  if (c.autor !== data.quien) return json({ error: 'Solo puedes borrar tus comentarios.' }, 403);
  await db.prepare('DELETE FROM deudas_com WHERE id = ?').bind(params.id).run();
  return json({ ok: true });
}
