/* ============================================================
   notas/index.js — GET /api/notas   [NUEVO v4.9.0]
   Qué hace: devuelve TODO el tablero privado de quien tiene la sesión: { tableros, columnas, tarjetas } (sin imágenes: se piden aparte).
   Usa ETag: si nada cambió, responde 304 vacío (la pantalla se refresca cada pocos segundos sin gastar datos).
   Para qué sirve: pantalla "Notas". SOLO devuelve lo del dueño de la sesión (data.quien): nunca hay forma de pedir lo de la otra persona.
   ============================================================ */
import { json, bd } from '../../_lib/comun.js';
import { leerTodo, firmaNotas } from '../../_lib/notas.js';

export async function onRequestGet({ request, env, data }) {
  const db = await bd(env);
  const etag = await firmaNotas(db, data.quien), cab = { ETag: etag, 'Cache-Control': 'private, no-cache' };
  if (request.headers.get('If-None-Match') === etag) return new Response(null, { status: 304, headers: cab });
  return json(await leerTodo(db, data.quien), 200, cab);
}
