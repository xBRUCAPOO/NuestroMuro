/* ============================================================
   posts/[id]/accion.js — POST /api/posts/ID/accion
   Qué hace: acciones que pueden hacer AMBOS sobre cualquier publicación (no solo sobre las propias):
   { accion: "corazon" }                      → pone/quita tu corazón
   { accion: "voto", opcion: 0 }              → vota (o quita tu voto) en una opción de la encuesta (un voto por persona)
   { accion: "item", indice: 2, hecho: true } → tilda / destilda un elemento de la lista
   { accion: "dia", fecha: "2026-11-21", estado: "seguro" } → NUEVO v2.3: cambia el estado de un día de un plan (lo pueden hacer ambos);
   v2.6: también { accion: "dia", cambios: [{ fecha, estado }, …] } para guardar varios toques seguidos de una vez
   { accion: "comentar", texto: "…" }       → NUEVO v2.2: agrega un comentario (lo puede hacer cualquiera, también en publicaciones ajenas)
   { accion: "comentar", texto: "…", resp: "ID" } → NUEVO v2.9: responde a otro comentario (hilos anidados, como Reddit)
   { accion: "borrar_comentario", id: "…" }   → NUEVO v2.2: borra un comentario, pero solo quien lo escribió
   { accion: "fijar" }                        → NUEVO v3.4: fija / desfija la publicación (queda arriba del muro para los dos; máximo 3 fijadas; "datos.fijado" = cuándo se fijó)
   Para qué sirve: interactuar con el muro sin cambiar quién es el autor de la publicación.
   Los comentarios se guardan dentro de "datos.comentarios" de la publicación: [{ id, autor, texto, creado }].
   ============================================================ */
import { json, bd, COLUMNAS, aPost, limpiar, ponerEstadoDia, hoyAR } from '../../../_lib/comun.js';
import { sincronizarPlan } from '../../../_lib/fechas.js';   // v3.0: el estado de un día del plan se refleja en el calendario
import { notificar, otraPersona, refPost, recortar, etiquetaDia } from '../../../_lib/notificar.js';   // v2.5: avisos a la otra persona
import { revisar, otorgarSeguro } from '../../../_lib/logros.js';   // [v3.5] logros

/* Límites de los comentarios (aquí y no en config.js para no pisar las contraseñas que ya pusiste allí) */
const LIM_COMENTARIOS = { texto: 500, porPost: 200 };
const LIM_FIJADAS = 3;   // [v3.4] máximo de publicaciones fijadas a la vez (el navegador usa el mismo número)

/* NUEVO v2.9: respuestas a comentarios. Un comentario puede llevar "resp" = id del comentario al que responde (así se arma el hilo).
   Borrar un comentario que ya tiene respuestas no se lleva las respuestas de la otra persona: queda un "Comentario eliminado" (borrado: true, sin texto)
   que mantiene el hilo; si no tiene respuestas se quita del todo. Después se limpian los "eliminados" que se quedaron sin respuestas.
   (script.js tiene la misma regla: quitarComentario) */
function quitarComentario(lista, id) {
  let r = lista.some((c) => c.resp === id)
    ? lista.map((c) => (c.id === id ? { id: c.id, autor: c.autor, texto: '', creado: c.creado, ...(c.resp ? { resp: c.resp } : {}), borrado: true } : c))
    : lista.filter((c) => c.id !== id);
  for (;;) {   // poda de "eliminados" sin respuestas (puede encadenarse hacia arriba)
    const huerfanos = r.filter((c) => c.borrado && !r.some((x) => x.resp === c.id)).map((c) => c.id);
    if (!huerfanos.length) return r;
    r = r.filter((c) => !huerfanos.includes(c.id));
  }
}

export async function onRequestPost({ request, env, data, params, waitUntil }) {
  let c = {};
  try { c = await request.json(); } catch (e) { return json({ error: 'Datos no válidos.' }, 400); }
  if (!c || typeof c !== 'object') return json({ error: 'Datos no válidos.' }, 400);   // [v3.2.1] un cuerpo "null", un número o un texto suelto daba error 500 (ahora responde 400)
  const db = await bd(env);
  const fila = await db.prepare(`SELECT ${COLUMNAS} FROM posts WHERE id = ?`).bind(params.id).first();
  if (!fila) return json({ error: 'La publicación ya no existe.' }, 404);
  const p = aPost(fila), d = p.datos, yo = data.quien;
  /* NUEVO v2.5: cada acción arma "aviso" (texto + datos para no repetir) y al final se le manda a la otra persona.
     "ref" es cómo se nombra la publicación desde su punto de vista: "tu lista «Súper»" o "su lista «Súper»" */
  const ref = refPost(p, otraPersona(yo));
  let aviso = null;

  if (c.accion === 'corazon') {
    const l = Array.isArray(d.corazones) ? d.corazones : [];
    d.corazones = l.includes(yo) ? l.filter((q) => q !== yo) : [...l, yo];
    /* Solo avisa al DAR corazón (no al quitarlo) y no más de una vez cada 10 min por publicación, para que dar y quitar no llene de avisos */
    if (!l.includes(yo)) aviso = { tipo: 'corazon', texto: `A ${yo} le gustó ${ref}`, clave: `corazon:${p.id}:${yo}`, ventana: 600000 };
  } else if (c.accion === 'voto' && p.tipo === 'encuesta' && Array.isArray(d.opciones)) {
    const i = Number(c.opcion);
    if (!Number.isInteger(i) || !d.opciones[i]) return json({ error: 'Opción no válida.' }, 400);
    if (d.limite && d.limite < hoyAR()) return json({ error: 'Esta encuesta ya venció: no se puede votar.' }, 400);   // v3.0: encuesta con fecha límite pasada
    const yaVotaba = d.opciones[i].votos.includes(yo);
    const antes = d.opciones.findIndex((o) => o.votos.includes(yo));   // opción que tenía votada (para decir "cambió su voto")
    d.opciones.forEach((o) => { o.votos = o.votos.filter((q) => q !== yo); });   // un solo voto por persona
    if (!yaVotaba) d.opciones[i].votos.push(yo);                                  // tocar tu opción otra vez quita el voto
    const op = `«${recortar(d.opciones[i].t, 50)}»`;
    aviso = { tipo: 'voto', texto: yaVotaba ? `${yo} quitó su voto de ${op} en ${ref}` : antes >= 0 ? `${yo} cambió su voto de «${recortar(d.opciones[antes].t, 50)}» a ${op} en ${ref}` : `${yo} votó ${op} en ${ref}` };
  } else if (c.accion === 'item' && p.tipo === 'lista' && Array.isArray(d.items)) {
    const i = Number(c.indice);
    if (!Number.isInteger(i) || !d.items[i]) return json({ error: 'Elemento no válido.' }, 400);
    const antesHecho = !!d.items[i].hecho, hechosAntes = d.items.filter((x) => x.hecho).length;   // [v4.0.0] para mostrar el progreso antes / después en la notificación
    d.items[i].hecho = !!c.hecho;
    if (d.items[i].hecho) d.items[i].por = yo; else delete d.items[i].por;   // v3.0: se guarda QUIÉN la completó (su color rellena la casilla)
    if (antesHecho !== d.items[i].hecho) aviso = { tipo: 'tarea', texto: `${yo} ${d.items[i].hecho ? 'marcó' : 'volvió a dejar pendiente'} «${recortar(d.items[i].t, 50)}»${d.items[i].hecho ? ' como completada' : ''} en ${ref}`,
      extra: { prog: { antes: hechosAntes, despues: d.items.filter((x) => x.hecho).length, total: d.items.length } } };   // [v4.0.0] la notificación dibuja la barra: blanco = lo que había, verde = lo que avanzó, rojo = lo que retrocedió
  } else if (c.accion === 'dia' && p.tipo === 'plan' && Array.isArray(d.dias)) {
    /* NUEVO v2.3: cualquiera de los dos cambia el estado de un día del plan (posible/ideal/descartado/seguro).
       La regla "solo un día seguro" (los demás se descartan) vive en ponerEstadoDia. */
    /* v2.6: la app puede mandar varios toques seguidos en una sola vez: { cambios: [{ fecha, estado }, …] } (se aplican en orden, igual que
       en la pantalla de quien tocó). Sigue valiendo el formato de un solo cambio { fecha, estado }. Si alguno no es válido no se guarda nada. */
    const cambios = Array.isArray(c.cambios) ? c.cambios.slice(0, 60) : [{ fecha: c.fecha, estado: c.estado }];
    if (!cambios.length) return json({ error: 'No hay cambios para guardar.' }, 400);
    const antes = Object.fromEntries(d.dias.map((x) => [x.f, x.e]));
    for (const k of cambios) {
      const err = ponerEstadoDia(d, k && k.fecha, k && k.estado);
      if (err) return json({ error: err }, 400);
    }
    /* Un solo aviso con el resultado final: confirmar / mover / quitar el día seguro, o los días que pasaron de un estado a otro */
    const viejoSeguro = Object.keys(antes).find((f) => antes[f] === 'seguro'), nuevoSeguro = (d.dias.find((x) => x.e === 'seguro') || {}).f;
    const difs = d.dias.filter((x) => antes[x.f] !== x.e);
    if (nuevoSeguro && nuevoSeguro !== viejoSeguro) aviso = { tipo: 'dia', texto: viejoSeguro ? `${yo} cambió el día seguro de ${ref} de ${etiquetaDia(viejoSeguro)} a ${etiquetaDia(nuevoSeguro)}` : `${yo} confirmó ${ref} para el ${etiquetaDia(nuevoSeguro)}` };
    else if (viejoSeguro && !nuevoSeguro) aviso = { tipo: 'dia', texto: `${yo} quitó el día seguro (${etiquetaDia(viejoSeguro)}) de ${ref}` };
    else if (difs.length) aviso = { tipo: 'dia', texto: `${yo} pasó ${difs.slice(0, 3).map((x) => `el ${etiquetaDia(x.f)} de ${antes[x.f]} a ${x.e}`).join(', ')}${difs.length > 3 ? ` y ${difs.length - 3} más` : ''} en ${ref}` };
  } else if (c.accion === 'comentar') {
    /* NUEVO v2.2: comentario nuevo al final. "limpiar" recorta espacios y largo; un comentario vacío se rechaza */
    const texto = limpiar(c.texto, LIM_COMENTARIOS.texto);
    if (!texto) return json({ error: 'Escribe algo para comentar.' }, 400);
    const l = Array.isArray(d.comentarios) ? d.comentarios : [];
    if (l.length >= LIM_COMENTARIOS.porPost) return json({ error: 'Esta publicación ya tiene demasiados comentarios.' }, 400);
    /* v2.9: si es una respuesta, el comentario al que responde tiene que existir y no estar eliminado */
    const padre = typeof c.resp === 'string' && c.resp ? l.find((x) => x.id === c.resp) : null;
    if (typeof c.resp === 'string' && c.resp && !padre) return json({ error: 'El comentario al que respondes ya no existe.' }, 404);
    if (padre && padre.borrado) return json({ error: 'No se puede responder a un comentario eliminado.' }, 400);
    /* v2.7: el comentario ya se ve en pantalla con un id que puso el navegador; se usa ese mismo (si tiene formato UUID) para que no cambie al
       confirmarse. Si ya existía un comentario con ese id (envío repetido) no se duplica y no se avisa de nuevo. */
    const idCom = typeof c.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c.id) && !l.some((x) => x.id === c.id) ? c.id : crypto.randomUUID();
    if (typeof c.id === 'string' && l.some((x) => x.id === c.id)) return json({ post: p });
    d.comentarios = [...l, { id: idCom, autor: yo, texto, creado: Date.now(), ...(padre ? { resp: padre.id } : {}) }];
    /* v2.9: el aviso dice si es una respuesta (y si es a un comentario de la otra persona: "a tu comentario") */
    aviso = { tipo: 'comentario', texto: padre ? `${yo} respondió ${padre.autor === yo ? '' : 'a tu comentario '}en ${ref}: «${recortar(texto, 80)}»` : `${yo} comentó en ${ref}: «${recortar(texto, 80)}»` };
  } else if (c.accion === 'fijar') {
    /* [v3.4] Qué hace: fija o desfija la publicación (la pueden fijar los dos, aunque no sea suya). Para qué sirve: dejar arriba lo importante.
       Hay un máximo de 3 fijadas a la vez para que el muro no quede lleno de fijados. No avisa a la otra persona (se ve sola arriba del muro). */
    if (d.fijado) delete d.fijado;
    else {
      const { results } = await db.prepare('SELECT datos FROM posts').all();
      const fijadas = results.filter((r) => { try { return !!JSON.parse(r.datos || '{}').fijado; } catch (e) { return false; } }).length;
      if (fijadas >= LIM_FIJADAS) return json({ error: `Ya hay ${LIM_FIJADAS} publicaciones fijadas: quita una para fijar otra.` }, 400);
      d.fijado = Date.now();
    }
  } else if (c.accion === 'borrar_comentario') {
    /* NUEVO v2.2: solo se puede borrar un comentario propio */
    const l = Array.isArray(d.comentarios) ? d.comentarios : [];
    const com = l.find((x) => x.id === c.id);
    if (!com) return json({ error: 'El comentario ya no existe.' }, 404);
    if (com.autor !== yo) return json({ error: 'Solo quien lo escribió puede borrar el comentario.' }, 403);
    if (com.borrado) return json({ error: 'El comentario ya no existe.' }, 404);
    d.comentarios = quitarComentario(l, c.id);   // v2.9: si tiene respuestas queda como "Comentario eliminado"; si no, se quita
    aviso = { tipo: 'comentario', texto: `${yo} borró un comentario en ${ref}` };
  } else {
    return json({ error: 'Acción no válida.' }, 400);
  }

  await db.prepare('UPDATE posts SET datos = ?, actualizado = ? WHERE id = ?').bind(JSON.stringify(d), Date.now(), params.id).run();
  /* [v3.5] logros que dependen de esta acción: Egocéntrico (corazón a tu propio post), Soy más importante (fijar), Basura (borrar un comentario) y los que se
     calculan con lo guardado (Esquizofrenia, Quítese, cantidades de corazones y comentarios…) */
  if (c.accion === 'corazon' && p.autor === yo && (d.corazones || []).includes(yo)) await otorgarSeguro(db, yo, 'ego');
  if (c.accion === 'fijar' && d.fijado) await otorgarSeguro(db, yo, 'importante');
  if (c.accion === 'borrar_comentario') await otorgarSeguro(db, yo, 'basura');
  /* [v3.6.0] Cualquier acción sobre una publicación de la OTRA persona (corazón, comentario, casilla, voto, fijar…) cuenta como interacción: logro "Visto" de su autor (solo se guarda la primera) */
  if (p.autor !== yo) await db.prepare('INSERT OR IGNORE INTO post_toques (post_id, quien, t) VALUES (?, ?, ?)').bind(p.id, yo, Date.now()).run();
  await revisar(db, yo, { env, request, waitUntil });
  if (aviso) await notificar({ env, request, waitUntil }, db, { de: yo, post_id: p.id, ...aviso });   // v2.5: avisa a la otra persona
  const nueva = await db.prepare(`SELECT ${COLUMNAS} FROM posts WHERE id = ?`).bind(params.id).first();
  if (c.accion === 'dia' && p.tipo === 'plan') { try { await sincronizarPlan(db, aPost(nueva)); } catch (e) { /* el calendario no debe frenar el cambio */ } }   // v3.0
  return json({ post: aPost(nueva) });
}
