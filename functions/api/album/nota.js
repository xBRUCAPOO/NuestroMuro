/* ============================================================
   album/nota.js — POST /api/album/nota   [NUEVO v4.0.0]
   Qué hace: guarda el TÍTULO (parte blanca de abajo de la foto) y la DESCRIPCIÓN (dorso) de una foto del álbum: { k, titulo, descripcion }.
   k = 'a' + id (foto del álbum) · 'p' + id (foto del muro) · 'f' + id (foto de un perfil). Los dos pueden escribir en cualquier foto. Si se manda solo uno de los
   dos campos, el otro se conserva. Para qué sirve: poner título y descripción a las fotos del álbum.
   ============================================================ */
import { json, bd, limpiar } from '../../_lib/comun.js';

const K_RE = /^[apf][0-9A-Za-z-]{1,64}$/;
export const LIM_ALBUM = { titulo: 60, descripcion: 1200 };

export async function onRequestPost({ request, env, data }) {
  let c = {};
  try { c = await request.json(); } catch (e) { return json({ error: 'Datos no válidos.' }, 400); }
  if (!c || typeof c !== 'object' || typeof c.k !== 'string' || !K_RE.test(c.k)) return json({ error: 'Foto no válida.' }, 400);
  const db = await bd(env), previo = await db.prepare('SELECT titulo, descripcion FROM album_notas WHERE k = ?').bind(c.k).first() || { titulo: '', descripcion: '' };
  const titulo = typeof c.titulo === 'string' ? limpiar(c.titulo.replace(/\s+/g, ' '), LIM_ALBUM.titulo) : previo.titulo;
  const descripcion = typeof c.descripcion === 'string' ? limpiar(c.descripcion, LIM_ALBUM.descripcion) : previo.descripcion;
  const ahora = Date.now();
  if (!titulo && !descripcion) await db.prepare('DELETE FROM album_notas WHERE k = ?').bind(c.k).run();
  else await db.prepare('INSERT INTO album_notas (k, titulo, descripcion, por, actualizado) VALUES (?, ?, ?, ?, ?) ON CONFLICT(k) DO UPDATE SET titulo = excluded.titulo, descripcion = excluded.descripcion, por = excluded.por, actualizado = excluded.actualizado')
    .bind(c.k, titulo, descripcion, data.quien, ahora).run();
  return json({ nota: { titulo, descripcion, por: data.quien, t: ahora } });
}
