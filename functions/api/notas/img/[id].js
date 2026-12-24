/* ============================================================
   notas/img/[id].js — GET /api/notas/img/ID   [NUEVO v4.9.0]
   Qué hace: entrega una imagen de una tarjeta de Notas como imagen real (decodifica el base64 guardado en D1).
   Solo la entrega a su DUEÑO: para la otra persona (o sin sesión) responde 404 como si no existiera.
   Cache-Control: private (nunca en cachés compartidas); una imagen nunca cambia, así que el navegador la guarda un año.
   ============================================================ */
import { json, bd } from '../../../_lib/comun.js';

export async function onRequestGet({ env, data, params }) {
  const db = await bd(env);
  const fila = await db.prepare('SELECT imagen FROM notas_imagenes WHERE id = ? AND dueno = ?').bind(params.id, data.quien).first();
  const m = fila && fila.imagen.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!m) return json({ error: 'Imagen no encontrada.' }, 404);
  const bin = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
  return new Response(bin, { headers: { 'Content-Type': m[1], 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
}
