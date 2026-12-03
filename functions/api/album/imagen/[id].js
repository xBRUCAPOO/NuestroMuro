/* ============================================================
   album/imagen/[id].js — GET /api/album/imagen/ID?v=recorte|original   [NUEVO v4.0.0]
   Qué hace: entrega una foto del álbum como imagen real (decodifica el base64 guardado en D1). v=original da la foto completa sin recortar
   (si la foto no se recortó, devuelve la misma imagen). Para qué sirve: <img src="/api/album/imagen/ID">; el navegador la guarda en su caché (nunca cambia).
   ============================================================ */
import { json, bd } from '../../../_lib/comun.js';

export async function onRequestGet({ request, env, params }) {
  const db = await bd(env), quiere = new URL(request.url).searchParams.get('v') === 'original' ? 'original' : 'recorte';
  const fila = (await db.prepare('SELECT imagen FROM album_imagenes WHERE foto_id = ? AND tipo = ?').bind(params.id, quiere).first())
    || (await db.prepare(`SELECT imagen FROM album_imagenes WHERE foto_id = ? AND tipo = 'recorte'`).bind(params.id).first());
  const m = fila && fila.imagen.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!m) return json({ error: 'Imagen no encontrada.' }, 404);
  const bin = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
  return new Response(bin, { headers: { 'Content-Type': m[1], 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
}
