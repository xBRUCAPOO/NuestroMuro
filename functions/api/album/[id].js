/* ============================================================
   album/[id].js — DELETE /api/album/ID   [NUEVO v4.0.0]
   Qué hace: borra una foto que se agregó DESDE el álbum (solo quien la agregó), con sus imágenes y su título / descripción.
   Para qué sirve: quitar una foto del álbum. Las fotos del muro y de los perfiles se borran desde su publicación / entrada.
   ============================================================ */
import { json, bd } from '../../_lib/comun.js';

export async function onRequestDelete({ env, data, params }) {
  const db = await bd(env), f = await db.prepare('SELECT autor FROM album_fotos WHERE id = ?').bind(params.id).first();
  if (!f) return json({ error: 'Foto no encontrada.' }, 404);
  if (f.autor !== data.quien) return json({ error: 'Solo quien agregó la foto puede borrarla.' }, 403);
  await db.batch([
    db.prepare('DELETE FROM album_imagenes WHERE foto_id = ?').bind(params.id),
    db.prepare('DELETE FROM album_notas WHERE k = ?').bind('a' + params.id),
    db.prepare('DELETE FROM album_fotos WHERE id = ?').bind(params.id),
  ]);
  return json({ ok: true });
}
