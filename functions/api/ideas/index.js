/* ============================================================
   ideas/index.js — GET /api/ideas (listar) y POST /api/ideas (agregar)   [NUEVO v3.4]
   Qué hace: la lista compartida de ideas de "¿Qué hacemos hoy?". Las pueden agregar y marcar como hechas los dos.
   Para qué sirve: tener a mano cosas para hacer juntos y sortear una cuando no se sabe qué hacer.
   ============================================================ */
import { json, bd, limpiar } from '../../_lib/comun.js';

export const LIM_IDEAS = { texto: 120, total: 300 };
export const aIdea = (r) => ({ id: r.id, autor: r.autor, texto: r.texto, hecha: !!r.hecha, hechaPor: r.hecha_por || '', hechaEn: r.hecha_en || 0, creado: r.creado });

export async function onRequestGet({ env }) {
  const db = await bd(env);
  const { results } = await db.prepare('SELECT id, autor, texto, hecha, hecha_por, hecha_en, creado FROM ideas ORDER BY creado DESC').all();
  return json({ ideas: results.map(aIdea) });
}

export async function onRequestPost({ request, env, data }) {
  let c = {};
  try { c = await request.json(); } catch (e) { return json({ error: 'Datos no válidos.' }, 400); }
  if (!c || typeof c !== 'object') return json({ error: 'Datos no válidos.' }, 400);
  const texto = limpiar(c.texto, LIM_IDEAS.texto);
  if (!texto) return json({ error: 'Escribe la idea.' }, 400);
  const db = await bd(env);
  const n = await db.prepare('SELECT COUNT(*) AS n FROM ideas').first();
  if (n.n >= LIM_IDEAS.total) return json({ error: 'Ya hay demasiadas ideas guardadas: borra alguna.' }, 400);
  /* el navegador manda su propio id (UUID) para ver la idea al instante; si ya existía no se duplica */
  const id = typeof c.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c.id) ? c.id : crypto.randomUUID();
  await db.prepare('INSERT INTO ideas (id, autor, texto, hecha, creado) VALUES (?, ?, ?, 0, ?) ON CONFLICT(id) DO NOTHING').bind(id, data.quien, texto, Date.now()).run();
  const fila = await db.prepare('SELECT id, autor, texto, hecha, hecha_por, hecha_en, creado FROM ideas WHERE id = ?').bind(id).first();
  return json({ idea: aIdea(fila) }, 201);
}
