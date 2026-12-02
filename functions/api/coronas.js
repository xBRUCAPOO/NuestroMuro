/* ============================================================
   coronas.js — GET /api/coronas  y  POST /api/coronas   [NUEVO v3.8.0]
   Qué hace:
   - GET: cierra los meses terminados (si hace falta) y devuelve { total: {M, xB}, ultima: { mes, quien } | null, aviso: "AAAA-MM" | null }.
       total  = meses ganados por cada uno (récord "Más coronas")
       ultima = el último mes terminado y quién lo ganó ('' = empate); la corona del perfil se muestra en esa persona hasta que se defina el mes siguiente
       aviso  = el mes que hay que festejar AHORA a quien pregunta (ganó ese mes y todavía no vio la animación), si no null; con "resumen" { mios, suyos } = récords de ese mes
   - POST { mes }: marca que ya vio la animación de ese mes (para que no vuelva a salir).
   Para qué sirve: la animación de "ganaste el mes" (confeti + corona) y la corona del color de cada uno en su perfil.
   ============================================================ */
import { json, bd } from '../_lib/comun.js';
import { cerrarMeses, cargarDatosRecords, recordsDeMes } from '../_lib/records.js';

export async function onRequestGet({ env, data }) {
  const db = await bd(env), yo = data.quien;
  const { total, ultima } = await cerrarMeses(db);
  const vista = await db.prepare('SELECT valor FROM meta WHERE clave = ?').bind(`corona_vista_${yo}`).first();
  const aviso = ultima && ultima.quien === yo && (!vista || vista.valor < ultima.mes) ? ultima.mes : null;
  /* Si hay que festejar, se manda también cuántos récords tuvo cada uno ese mes (para el texto de la animación) */
  let resumen = null;
  if (aviso) { const n = { M: 0, xB: 0 }; for (const f of recordsDeMes(await cargarDatosRecords(db), aviso)) if (f.q) n[f.q]++; resumen = { mios: n[yo], suyos: n[yo === 'M' ? 'xB' : 'M'] }; }
  return json({ total, ultima, aviso, resumen });
}

export async function onRequestPost({ request, env, data }) {
  let c = {};
  try { c = await request.json(); } catch (e) { return json({ error: 'Datos no válidos.' }, 400); }
  if (!c || typeof c.mes !== 'string' || !/^\d{4}-\d{2}$/.test(c.mes)) return json({ error: 'Mes no válido.' }, 400);
  const db = await bd(env);
  await db.prepare(`INSERT INTO meta (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor WHERE excluded.valor > meta.valor`).bind(`corona_vista_${data.quien}`, c.mes).run();
  return json({ ok: true });
}
