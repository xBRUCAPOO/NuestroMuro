/* ============================================================
   album/nota.js — POST /api/album/nota   [NUEVO v4.0.0]
   Qué hace: guarda el TÍTULO (parte blanca de abajo de la foto), la DESCRIPCIÓN (dorso) y la FECHA ('AAAA-MM-DD', [v4.2.0]; '' = el día en que se subió) de una foto del álbum: { k, titulo?, descripcion?, fecha? }.
   k = 'a' + id (foto del álbum) · 'p' + id (foto del muro) · 'f' + id (foto de un perfil). Los dos pueden escribir en cualquier foto. Si se manda solo uno de los
   dos campos, el otro se conserva. Para qué sirve: poner título y descripción a las fotos del álbum.
   ============================================================ */
import { json, bd, limpiar } from '../../_lib/comun.js';

const K_RE = /^[apf][0-9A-Za-z-]{1,64}$/;
export const LIM_ALBUM = { titulo: 60, descripcion: 1200 };

/* [v4.2.0] "AAAA-MM-DD" que existe de verdad (entre 1900 y 2100); '' = volver al día en que se subió la foto */
const fechaValida = (f) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return false; const d = new Date(f + 'T00:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === f && d.getUTCFullYear() >= 1900 && d.getUTCFullYear() <= 2100; };

export async function onRequestPost({ request, env, data }) {
  let c = {};
  try { c = await request.json(); } catch (e) { return json({ error: 'Datos no válidos.' }, 400); }
  if (!c || typeof c !== 'object' || typeof c.k !== 'string' || !K_RE.test(c.k)) return json({ error: 'Foto no válida.' }, 400);
  if (typeof c.fecha === 'string' && c.fecha !== '' && !fechaValida(c.fecha)) return json({ error: 'La fecha no es válida.' }, 400);
  const db = await bd(env), previo = await db.prepare('SELECT titulo, descripcion, por, actualizado, fecha FROM album_notas WHERE k = ?').bind(c.k).first() || { titulo: '', descripcion: '', por: null, actualizado: 0, fecha: null };
  const titulo = typeof c.titulo === 'string' ? limpiar(c.titulo.replace(/\s+/g, ' '), LIM_ALBUM.titulo) : previo.titulo;
  const descripcion = typeof c.descripcion === 'string' ? limpiar(c.descripcion, LIM_ALBUM.descripcion) : previo.descripcion;
  const fecha = typeof c.fecha === 'string' ? (c.fecha || null) : previo.fecha;   // [v4.2.0] el día de la foto (null = el día en que se subió)
  /* "por" y "t" son de quien escribió el título / la descripción: cambiar solo la fecha no los toca */
  const textoCambio = typeof c.titulo === 'string' || typeof c.descripcion === 'string', ahora = Date.now(), por = textoCambio ? data.quien : previo.por, t = textoCambio ? ahora : previo.actualizado;
  if (!titulo && !descripcion && !fecha) await db.prepare('DELETE FROM album_notas WHERE k = ?').bind(c.k).run();
  else await db.prepare('INSERT INTO album_notas (k, titulo, descripcion, por, actualizado, fecha) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(k) DO UPDATE SET titulo = excluded.titulo, descripcion = excluded.descripcion, por = excluded.por, actualizado = excluded.actualizado, fecha = excluded.fecha')
    .bind(c.k, titulo, descripcion, por, t, fecha).run();
  return json({ nota: { titulo, descripcion, por, t, fecha: fecha || '' } });
}
