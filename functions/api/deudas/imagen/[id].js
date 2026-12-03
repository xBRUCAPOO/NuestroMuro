/* ============================================================
   deudas/imagen/[id].js — GET /api/deudas/imagen/ID   [NUEVO v4.1.0]
   Qué hace: entrega la foto adjunta de un movimiento de deudas como imagen real (decodifica el base64 de D1). Esta foto NO forma parte del Álbum.
   ============================================================ */
import { json, bd } from '../../../_lib/comun.js';

export async function onRequestGet({ env, params }) {
  const db = await bd(env);
  const fila = await db.prepare('SELECT imagen FROM deudas_img WHERE mov_id = ?').bind(params.id).first();
  const m = fila && fila.imagen.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!m) return json({ error: 'Imagen no encontrada.' }, 404);
  const bin = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
  return new Response(bin, { headers: { 'Content-Type': m[1], 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
}
