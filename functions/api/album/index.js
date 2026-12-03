/* ============================================================
   album/index.js — GET / POST /api/album   [NUEVO v4.0.0]
   Qué hace:
   - GET  → { fotos: [{ id, autor, creado, w, h, recortada }], notas: { k: { titulo, descripcion, por, t, fecha } } }: las fotos que se agregaron DESDE el álbum y el título /
            descripción (dorso) de todas las fotos del álbum (las del muro, las de los perfiles y las propias del álbum).
   - POST → agrega una foto al álbum: { id?, recorte: 'data:image/…', original?: 'data:image/…', w, h } (original solo si se recortó). Avisa a la otra persona.
   Para qué sirve: la pantalla "Álbum" (fotos antiguas con título y descripción, y alta de fotos desde el mismo álbum).
   ============================================================ */
import { json, bd } from '../../_lib/comun.js';
import { notificar } from '../../_lib/notificar.js';
import { ID_RE } from '../../_lib/perfiles.js';
import { LIMITES } from '../../_lib/config.js';

const IMG_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const entero = (n) => (Number.isInteger(n) && n > 0 && n <= 20000 ? n : null);
const MAX_FOTOS = 300;   // tope de fotos propias del álbum

export async function onRequestGet({ env }) {
  const db = await bd(env);
  const [{ results: fotos }, { results: notas }] = await Promise.all([
    db.prepare('SELECT id, autor, creado, w, h, recortada FROM album_fotos ORDER BY creado DESC').all(),
    db.prepare('SELECT k, titulo, descripcion, por, actualizado, fecha FROM album_notas').all(),   // [v4.2.0] + fecha
  ]);
  const mapa = {}; notas.forEach((n) => { mapa[n.k] = { titulo: n.titulo, descripcion: n.descripcion, por: n.por, t: n.actualizado, fecha: n.fecha || '' }; });
  return json({ fotos: fotos.map((f) => ({ id: f.id, autor: f.autor, creado: f.creado, w: f.w, h: f.h, recortada: !!f.recortada })), notas: mapa });
}

export async function onRequestPost({ request, env, data, waitUntil }) {
  let c = {};
  try { c = await request.json(); } catch (e) { return json({ error: 'Datos no válidos.' }, 400); }
  if (!c || typeof c !== 'object') return json({ error: 'Datos no válidos.' }, 400);
  const tope = (LIMITES && LIMITES.imagen) || 1400000;
  if (typeof c.recorte !== 'string' || !IMG_RE.test(c.recorte) || c.recorte.length > tope) return json({ error: 'La foto no es válida o es demasiado pesada.' }, 400);
  const hayOriginal = typeof c.original === 'string' && c.original.length > 0;
  if (hayOriginal && (!IMG_RE.test(c.original) || c.original.length > tope)) return json({ error: 'La foto original no es válida o es demasiado pesada.' }, 400);
  const db = await bd(env);
  const { n } = await db.prepare('SELECT COUNT(*) AS n FROM album_fotos').first();
  if (n >= MAX_FOTOS) return json({ error: `El álbum admite hasta ${MAX_FOTOS} fotos propias.` }, 400);
  let id = typeof c.id === 'string' && ID_RE.test(c.id) ? c.id : crypto.randomUUID();
  if (await db.prepare('SELECT 1 AS x FROM album_fotos WHERE id = ?').bind(id).first()) id = crypto.randomUUID();
  const creado = Date.now();
  await db.batch([
    db.prepare('INSERT INTO album_fotos (id, autor, creado, w, h, recortada) VALUES (?, ?, ?, ?, ?, ?)').bind(id, data.quien, creado, entero(c.w), entero(c.h), hayOriginal ? 1 : 0),
    db.prepare(`INSERT INTO album_imagenes (foto_id, tipo, imagen) VALUES (?, 'recorte', ?)`).bind(id, c.recorte),
    ...(hayOriginal ? [db.prepare(`INSERT INTO album_imagenes (foto_id, tipo, imagen) VALUES (?, 'original', ?)`).bind(id, c.original)] : []),
  ]);
  await notificar({ env, request, waitUntil }, db, { de: data.quien, tipo: 'post', texto: `${data.quien} agregó una foto al álbum` });
  return json({ foto: { id, autor: data.quien, creado, w: entero(c.w), h: entero(c.h), recortada: hayOriginal } }, 201);
}
