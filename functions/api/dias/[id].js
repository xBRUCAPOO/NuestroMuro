/* ============================================================
   dias/[id].js — PUT /api/dias/ID (editar) y DELETE /api/dias/ID (borrar)   [NUEVO v3.0]
   Qué hace: cualquiera de los dos puede editar o borrar una fecha del calendario (es de las dos personas).
   Los días ligados a un plan (grupo) NO se tocan acá: cambian o desaparecen cuando se edita o borra el plan (devuelve 409).
   [v4.9.0] Los días privados (de Notas) de la otra persona responden como si no existieran.
   ============================================================ */
import { json, bd } from '../../_lib/comun.js';
import { aDia, COLS_DIA, validarDia } from '../../_lib/fechas.js';
import { notificar, recortar } from '../../_lib/notificar.js';
import { otorgarSeguro } from '../../_lib/logros.js';   // [v3.5] logros

async function buscar(env, id) {
  const db = await bd(env);
  const fila = await db.prepare(`SELECT ${COLS_DIA} FROM dias_importantes WHERE id = ?`).bind(id).first();
  return { db, fila };
}
const LIGADO = 'Este día pertenece a un plan: se cambia editando el plan.';

export async function onRequestPut({ request, env, data, params, waitUntil }) {
  const { db, fila } = await buscar(env, params.id);
  if (!fila || (fila.privado && fila.privado !== data.quien)) return json({ error: 'La fecha ya no existe.' }, 404);   // [v4.9.0] un día privado de la otra persona se comporta como si no existiera
  if (fila.grupo) return json({ error: LIGADO }, 409);
  let c = {};
  try { c = await request.json(); } catch (e) { return json({ error: 'Datos no válidos.' }, 400); }
  if (!c || typeof c !== 'object') return json({ error: 'Datos no válidos.' }, 400);   // [v3.2.1] un cuerpo "null", un número o un texto suelto daba error 500 (ahora responde 400)
  const v = validarDia(c);
  if (v.error) return json({ error: v.error }, 400);
  const f = v.campos;
  await db.prepare(`UPDATE dias_importantes SET dia = ?, mes = ?, anio = ?, nombre = ?, descripcion = ?, color = ?, categoria = ?, recordar = ?, fin_dia = ?, fin_mes = ?, actualizado = ? WHERE id = ?`)
    .bind(f.dia, f.mes, f.anio, f.nombre, f.descripcion, f.color, f.categoria, f.recordar, f.finDia, f.finMes, Date.now(), params.id).run();
  const nueva = await db.prepare(`SELECT ${COLS_DIA} FROM dias_importantes WHERE id = ?`).bind(params.id).first();
  await notificar({ env, request, waitUntil }, db, { de: data.quien, tipo: 'fecha', texto: `${data.quien} editó la fecha «${recortar(f.nombre, 50)}» del calendario` });
  return json({ dia: aDia(nueva) });
}

export async function onRequestDelete({ request, env, data, params, waitUntil }) {
  const { db, fila } = await buscar(env, params.id);
  if (!fila || (fila.privado && fila.privado !== data.quien)) return json({ ok: true });   // [v4.9.0] ídem: no se revela ni se toca un día privado ajeno
  if (fila.grupo) return json({ error: LIGADO }, 409);
  await db.prepare('DELETE FROM dias_importantes WHERE id = ?').bind(params.id).run();
  await otorgarSeguro(db, data.quien, 'basura');   // [v3.5] logro Basura: borrar algo
  await notificar({ env, request, waitUntil }, db, { de: data.quien, tipo: 'fecha', texto: `${data.quien} borró la fecha «${recortar(fila.nombre, 50)}» del calendario` });
  return json({ ok: true });
}
