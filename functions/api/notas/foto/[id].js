/* ============================================================
   notas/foto/[id].js — GET /api/notas/foto/ID   [NUEVO v4.9.0]
   Qué hace: entrega la foto de una tarjeta de tipo "foto" de Notas (ID = id de la tarjeta). Solo a su DUEÑO (si no, 404).
   ============================================================ */
import { json, bd } from '../../../_lib/comun.js';

export async function onRequestGet({ env, data, params }) {
  const db = await bd(env);
  const fila = await db.prepare('SELECT imagen FROM notas_tarjetas WHERE id = ? AND dueno = ?').bind(params.id, data.quien).first();
  const m = fila && fila.imagen && fila.imagen.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!m) return json({ error: 'Imagen no encontrada.' }, 404);
  const bin = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
  return new Response(bin, { headers: { 'Content-Type': m[1], 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
}
