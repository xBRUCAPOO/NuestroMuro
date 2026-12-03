/* ============================================================
   deudas/[id].js — DELETE /api/deudas/ID   [NUEVO v4.1.0]
   Qué hace: borra un movimiento (con su foto y sus comentarios). Como el saldo se calcula sumando los movimientos, borrar uno revierte su efecto solo.
   Cualquiera de los dos puede borrar; la otra persona recibe un aviso con lo que se borró y cómo quedó el saldo. Para qué sirve: corregir un movimiento mal anotado.
   ============================================================ */
import { json, bd } from '../../_lib/comun.js';
import { notificar } from '../../_lib/notificar.js';
import { leerTodo, dinero, textoSaldo } from './index.js';

export async function onRequestDelete({ request, env, params, data, waitUntil }) {
  const db = await bd(env);
  const f = await db.prepare('SELECT id, tipo, de, centavos, titulo FROM deudas_mov WHERE id = ?').bind(params.id).first();
  if (!f) return json({ error: 'Ese movimiento ya no existe.' }, 404);
  await db.batch([
    db.prepare('DELETE FROM deudas_com WHERE mov_id = ?').bind(f.id),
    db.prepare('DELETE FROM deudas_img WHERE mov_id = ?').bind(f.id),
    db.prepare('DELETE FROM deudas_mov WHERE id = ?').bind(f.id),
  ]);
  const todo = await leerTodo(db);
  await notificar({ env, request, waitUntil }, db, { de: data.quien, tipo: 'deuda', texto: `${data.quien} borró ${f.tipo === 'deuda' ? 'la deuda' : 'el pago'} de ${f.de} (${dinero(f.centavos)}) «${f.titulo}». Ahora ${textoSaldo(todo.saldo)}` });
  return json({ ok: true, saldo: todo.saldo, totales: todo.totales });
}
