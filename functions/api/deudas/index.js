/* ============================================================
   deudas/index.js — GET / POST /api/deudas   [NUEVO v4.1.0]
   Qué hace:
   - GET  → { saldo, movs, coms, totales }. saldo = lo que se debe hoy en centavos (positivo: M le debe a xB · negativo: xB le debe a M · 0: están a mano).
            movs = historial (el más nuevo primero) con el saldo ANTES y DESPUÉS de cada movimiento; coms = comentarios por movimiento; totales = lo que debió y pagó cada uno.
   - POST → anota un movimiento: { id?, tipo: 'deuda'|'pago', de: 'M'|'xB', monto, titulo, descripcion?, imagen?, w?, h? }. Cualquiera de los dos puede anotar por los dos.
            Avisa a la otra persona.
   Para qué sirve: la pantalla "Deudas" (como MeDebe pero para dos: un único saldo compartido).
   ============================================================ */
import { json, bd, limpiar } from '../../_lib/comun.js';
import { notificar } from '../../_lib/notificar.js';
import { ID_RE } from '../../_lib/perfiles.js';
import { IDENTIDADES, LIMITES } from '../../_lib/config.js';

export const LIM_DEUDAS = { titulo: 80, descripcion: 1500, comentario: 500, movimientos: 2000, comentarios: 3000, centavos: 99999999999 };
const IMG_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const entero = (n) => (Number.isInteger(n) && n > 0 && n <= 20000 ? n : null);

/* Efecto de un movimiento en el saldo: la deuda de M o el pago de xB SUBEN el saldo (M le debe más a xB); el pago de M o la deuda de xB lo BAJAN */
export const deltaDe = (tipo, de, centavos) => (de === 'M' ? 1 : -1) * (tipo === 'deuda' ? 1 : -1) * centavos;
/* "$ 1.234,50" para los avisos */
export const dinero = (c) => { const n = Math.abs(c) / 100; return '$' + n.toLocaleString('es-AR', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }); };
/* "M le debe $500 a xB" / "xB le debe $500 a M" / "están a mano" */
export const textoSaldo = (saldo) => (saldo === 0 ? 'están a mano' : saldo > 0 ? `M le debe ${dinero(saldo)} a xB` : `xB le debe ${dinero(saldo)} a M`);

const COLS = 'id, tipo, de, centavos, delta, titulo, descripcion, registro, creado, w, h';
/* Arma el historial: recorre del más viejo al más nuevo acumulando el saldo para saber cuánto había antes y después de cada movimiento */
export function armarHistorial(filas, imgs) {
  let acum = 0; const asc = [...filas].sort((a, b) => a.creado - b.creado || (a.id < b.id ? -1 : 1));
  const movs = asc.map((f) => {
    const antes = acum; acum += f.delta;
    return { id: f.id, tipo: f.tipo, de: f.de, centavos: f.centavos, titulo: f.titulo, descripcion: f.descripcion, registro: f.registro, creado: f.creado, imagen: imgs.has(f.id), w: f.w, h: f.h, antes, despues: acum };
  });
  return { saldo: acum, movs: movs.reverse() };
}
export async function leerTodo(db) {
  const [{ results: filas }, { results: im }, { results: cs }] = await Promise.all([
    db.prepare(`SELECT ${COLS} FROM deudas_mov`).all(),
    db.prepare('SELECT mov_id FROM deudas_img').all(),
    db.prepare('SELECT id, mov_id, autor, texto, creado FROM deudas_com ORDER BY creado ASC').all(),
  ]);
  const { saldo, movs } = armarHistorial(filas, new Set(im.map((x) => x.mov_id)));
  const coms = {}; cs.forEach((c) => { (coms[c.mov_id] = coms[c.mov_id] || []).push({ id: c.id, autor: c.autor, texto: c.texto, creado: c.creado }); });
  const totales = { M: { debio: 0, pago: 0 }, xB: { debio: 0, pago: 0 } };
  filas.forEach((f) => { if (totales[f.de]) totales[f.de][f.tipo === 'deuda' ? 'debio' : 'pago'] += f.centavos; });
  return { saldo, movs, coms, totales };
}

export async function onRequestGet({ env }) {
  const db = await bd(env);
  return json(await leerTodo(db));
}

export async function onRequestPost({ request, env, data, waitUntil }) {
  let c = {};
  try { c = await request.json(); } catch (e) { return json({ error: 'Datos no válidos.' }, 400); }
  if (!c || typeof c !== 'object') return json({ error: 'Datos no válidos.' }, 400);
  if (c.tipo !== 'deuda' && c.tipo !== 'pago') return json({ error: 'Elige si es una deuda o un pago.' }, 400);
  if (!IDENTIDADES.includes(c.de)) return json({ error: 'Elige quién es.' }, 400);
  const monto = Number(c.monto), centavos = Math.round(monto * 100);
  if (!Number.isFinite(monto) || centavos <= 0 || centavos > LIM_DEUDAS.centavos) return json({ error: 'Escribe un monto mayor a cero.' }, 400);
  const titulo = limpiar(c.titulo, LIM_DEUDAS.titulo);
  if (!titulo) return json({ error: 'Escribe el título.' }, 400);
  const descripcion = limpiar(c.descripcion, LIM_DEUDAS.descripcion);
  const tope = (LIMITES && LIMITES.imagen) || 1400000, hayImg = typeof c.imagen === 'string' && c.imagen.length > 0;
  if (hayImg && (!IMG_RE.test(c.imagen) || c.imagen.length > tope)) return json({ error: 'La imagen no es válida o es demasiado pesada.' }, 400);
  const db = await bd(env);
  const { n } = await db.prepare('SELECT COUNT(*) AS n FROM deudas_mov').first();
  if (n >= LIM_DEUDAS.movimientos) return json({ error: 'Ya hay demasiados movimientos guardados.' }, 400);
  let id = typeof c.id === 'string' && ID_RE.test(c.id) ? c.id : crypto.randomUUID();
  if (await db.prepare('SELECT 1 AS x FROM deudas_mov WHERE id = ?').bind(id).first()) id = crypto.randomUUID();
  const creado = Date.now(), delta = deltaDe(c.tipo, c.de, centavos);
  await db.batch([
    db.prepare('INSERT INTO deudas_mov (id, tipo, de, centavos, delta, titulo, descripcion, registro, creado, w, h) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, c.tipo, c.de, centavos, delta, titulo, descripcion, data.quien, creado, hayImg ? entero(c.w) : null, hayImg ? entero(c.h) : null),
    ...(hayImg ? [db.prepare('INSERT INTO deudas_img (mov_id, imagen) VALUES (?, ?)').bind(id, c.imagen)] : []),
  ]);
  const todo = await leerTodo(db);
  const quien = c.tipo === 'deuda' ? `${c.de} debe ${dinero(centavos)}` : `${c.de} pagó ${dinero(centavos)}`;
  await notificar({ env, request, waitUntil }, db, { de: data.quien, tipo: 'deuda', texto: `${data.quien} anotó: ${quien} «${titulo}». Ahora ${textoSaldo(todo.saldo)}` });
  return json({ mov: todo.movs.find((m) => m.id === id), saldo: todo.saldo, totales: todo.totales }, 201);
}
