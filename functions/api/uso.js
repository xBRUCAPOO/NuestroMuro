/* ============================================================
   uso.js — POST /api/uso   [NUEVO v3.4]
   Qué hace: el navegador avisa (cada ~30 s y al ocultar la app) cuánto tiempo estuvo la app a la vista y si empezó una "entrada" nueva
   (una entrada nueva = volver después de 30 minutos sin usarla). Se suma a la fila de HOY (fecha de Argentina) de esa persona en la tabla uso_dia.
   Cuerpo: { segundos: 0…300, entrada: true | false }
   Para qué sirve: la sección "Uso" de Estadísticas (veces que entró por día, promedio y quién pasa más tiempo en la app).
   ============================================================ */
import { json, bd, hoyAR } from '../_lib/comun.js';

export async function onRequestPost({ request, env, data }) {
  let c = {};
  try { c = await request.json(); } catch (e) { return json({ error: 'Datos no válidos.' }, 400); }
  if (!c || typeof c !== 'object') return json({ error: 'Datos no válidos.' }, 400);
  /* los segundos se limitan (un aviso nunca puede sumar más de 5 minutos) para que un dato roto no arruine el promedio */
  const segundos = Number.isFinite(c.segundos) ? Math.max(0, Math.min(300, Math.round(c.segundos))) : 0;
  const entrada = c.entrada === true ? 1 : 0;
  if (!segundos && !entrada) return json({ ok: true });
  const db = await bd(env);
  await db.prepare(`INSERT INTO uso_dia (quien, fecha, entradas, segundos) VALUES (?, ?, ?, ?)
    ON CONFLICT(quien, fecha) DO UPDATE SET entradas = entradas + excluded.entradas, segundos = segundos + excluded.segundos`).bind(data.quien, hoyAR(), entrada, segundos).run();
  return json({ ok: true });
}
