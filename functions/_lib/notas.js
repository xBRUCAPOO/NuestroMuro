/* ============================================================
   notas.js — Notas: tablero PRIVADO estilo Trello (lógica del servidor)   [NUEVO v4.9.0]
   Qué hace:
   - Define los límites y las ayudas que usan los endpoints de /api/notas/*.
   - Lee TODO el tablero de UNA persona (tableros, columnas y tarjetas) con la forma que recibe el navegador.
   - Mantiene los días del Calendario compartido que salen de una tarjeta (los días de un plan y la fecha límite) como días PRIVADOS: llevan
     el dueño en la columna "privado" de dias_importantes, así que solo él los ve y solo a él le llegan los avisos.
   Para qué sirve: que cada persona tenga un tablero propio que la otra no puede ver ni por la pantalla ni pidiéndolo a la API:
   TODAS las consultas filtran por "dueno" con la sesión (nunca con un dato que mande el navegador).
   Las tarjetas se guardan APARTE del muro (tablas notas_*): no cuentan para logros, récords ni estadísticas y no generan avisos para la otra persona.
   ============================================================ */
import { fechaValida } from './comun.js';

/* Límites (aquí y no en config.js para no pisar las contraseñas que ya pusiste allí) */
export const LIM_NOTAS = { tableros: 20, columnas: 20, tarjetas: 300, nombre: 60, imagenes: 4, etiquetas: 8 };
export const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* Cada etiqueta de color (1…8) usa un color ya existente del calendario (--dia-color-N): así el día privado de la fecha límite tiene el mismo color que la etiqueta */
const COLOR_ETIQUETA = { 1: 1, 2: 2, 3: 4, 4: 6, 5: 9, 6: 11, 7: 13, 8: 16 };
const COLOR_PLAN = { M: 11, xB: 1 };                                     // igual que los planes del muro: azul para M, rojo para xB
const ESTADO_TXT = { posible: 'Posible', ideal: 'Ideal', descartado: 'Descartado', seguro: 'Seguro' };

/* Columnas que se piden de una tarjeta (la foto NO se trae: se sirve aparte por /api/notas/foto/ID) */
export const COLS_TARJETA = 'id, dueno, tablero, columna, orden, tipo, titulo, texto, url, datos, (imagen IS NOT NULL) AS tiene_img, creado, actualizado';

/* Fila de la base → tarjeta que recibe el navegador. Tiene la misma forma que una publicación del muro (así se dibuja con el mismo código) + tablero, columna y orden */
export function aTarjeta(r) {
  let datos = {};
  try { datos = r.datos ? JSON.parse(r.datos) : {}; } catch (e) { /* datos dañados: se ignoran */ }
  return {
    id: r.id, autor: r.dueno, tablero: r.tablero, columna: r.columna, orden: r.orden, tipo: r.tipo, titulo: r.titulo || '', texto: r.texto || '', url: r.url || '', datos,
    imagen: !!r.tiene_img, etiqueta: Number(datos.etiqueta) || 0, vence: datos.vence || '', creado: r.creado, actualizado: r.actualizado,
  };
}

/* ¿Es un orden válido? (los órdenes son números: el navegador calcula uno entre sus vecinos al arrastrar) */
export const ordenValido = (n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 1e12;

/* Todo lo de UNA persona: { tableros, columnas, tarjetas } */
export async function leerTodo(db, dueno) {
  const [t, c, k] = await db.batch([
    db.prepare('SELECT id, nombre, orden, creado, actualizado FROM notas_tableros WHERE dueno = ? ORDER BY orden, creado').bind(dueno),
    db.prepare('SELECT id, tablero, nombre, orden, creado, actualizado FROM notas_columnas WHERE dueno = ? ORDER BY orden, creado').bind(dueno),
    db.prepare(`SELECT ${COLS_TARJETA} FROM notas_tarjetas WHERE dueno = ? ORDER BY orden, creado`).bind(dueno),
  ]);
  return { tableros: t.results, columnas: c.results, tarjetas: k.results.map(aTarjeta) };
}

/* Firma del estado de lo de una persona (cantidad + máximo + suma de "actualizado" de las tres tablas): sirve de ETag, cambia con cualquier alta, edición, movimiento o borrado */
export async function firmaNotas(db, dueno) {
  const f = (tabla) => db.prepare(`SELECT COUNT(*) AS n, COALESCE(MAX(actualizado), 0) AS m, COALESCE(SUM(actualizado), 0) AS s FROM ${tabla} WHERE dueno = ?`).bind(dueno);
  const [a, b, c] = await db.batch([f('notas_tableros'), f('notas_columnas'), f('notas_tarjetas')]);
  const x = (r) => `${r.results[0].n}-${r.results[0].m}-${r.results[0].s}`;
  return `"n${dueno}-${x(a)}-${x(b)}-${x(c)}"`;
}

/* Texto de un nombre (tablero / columna) limpio y con el largo máximo */
export const nombreLimpio = (t) => (typeof t === 'string' ? t.replace(/\s+/g, ' ').trim().slice(0, LIM_NOTAS.nombre) : '');

/* ---------- Calendario: días privados que salen de una tarjeta ---------- */
/* Deja en el calendario los días de ESTA tarjeta: un día por cada fecha del plan (grupo = id de la tarjeta) y otro por la fecha límite (grupo = "lim:" + id).
   Todos con privado = dueño. Se borran los anteriores y se crean los nuevos en un solo paso (batch), así nunca quedan días de más o de menos.
   Los ids son siempre los mismos ("nota:ID:fecha") para que un aviso ya mandado no se repita al editar la tarjeta. */
export async function sincronizarDiasTarjeta(db, t) {
  const d = t.datos || {}, dueno = t.autor, ahora = Date.now(), ops = [];
  const insertar = (id, f, nombre, descripcion, color, categoria, recordar, grupo, estado) => {
    const [a, m, dd] = f.split('-').map(Number);
    ops.push(db.prepare(`INSERT INTO dias_importantes (id, dia, mes, anio, nombre, descripcion, color, categoria, recordar, fin_dia, fin_mes, grupo, estado, autor, privado, creado, actualizado)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?, ?)`).bind(id, dd, m, a, nombre.slice(0, 80), descripcion.slice(0, 1500), color, categoria, recordar, grupo, estado, dueno, dueno, ahora, ahora));
  };
  const titulo = t.titulo || (t.tipo === 'plan' ? 'Plan' : 'Tarjeta');
  if (t.tipo === 'plan') {
    const detalle = [d.hora ? `Hora: ${d.hora}` : '', d.lugar ? `Lugar: ${d.lugar}` : ''].filter(Boolean).join(' · ');
    (Array.isArray(d.dias) ? d.dias : []).filter((x) => fechaValida(x.f)).forEach((x) => {
      /* igual que los planes del muro: el día seguro avisa (por defecto 1 día antes; datos.aviso null = sin aviso) y los demás no avisan */
      insertar(`nota:${t.id}:${x.f}`, x.f, titulo, `Plan privado «${titulo}» · ${ESTADO_TXT[x.e] || 'Posible'}` + (detalle ? `\n${detalle}` : ''),
        COLOR_PLAN[dueno] || 1, 'plan', x.e === 'seguro' ? (d.aviso === undefined ? 1 : d.aviso) : null, t.id, x.e || 'posible');
    });
  }
  if (fechaValida(d.vence)) {
    /* la fecha límite avisa desde 1 día antes hasta el día mismo (solo a su dueño) */
    insertar(`nota:${t.id}:lim`, d.vence, `Vence: ${titulo}`, `Fecha límite de una tarjeta privada de Notas.`, COLOR_ETIQUETA[Number(d.etiqueta)] || COLOR_PLAN[dueno] || 1, 'otro', 1, `lim:${t.id}`, null);
  }
  await db.batch([db.prepare('DELETE FROM dias_importantes WHERE privado = ? AND (grupo = ? OR grupo = ?)').bind(dueno, t.id, `lim:${t.id}`), ...ops]);
}
/* Borra los días del calendario de una o varias tarjetas (ids) de ese dueño */
export async function borrarDiasTarjetas(db, dueno, ids) {
  if (!ids.length) return;
  const grupos = ids.flatMap((i) => [i, `lim:${i}`]);
  for (let k = 0; k < grupos.length; k += 80) {   // en tandas: D1 admite pocos parámetros por consulta
    const lote = grupos.slice(k, k + 80);
    await db.prepare(`DELETE FROM dias_importantes WHERE privado = ? AND grupo IN (${lote.map(() => '?').join(',')})`).bind(dueno, ...lote).run();
  }
}
/* Borra tarjetas de una columna / un tablero con TODO lo suyo (imágenes y días del calendario). campo = 'columna' | 'tablero' */
export async function borrarTarjetasDe(db, dueno, campo, id) {
  const { results } = await db.prepare(`SELECT id FROM notas_tarjetas WHERE dueno = ? AND ${campo === 'tablero' ? 'tablero' : 'columna'} = ?`).bind(dueno, id).all();
  const ids = results.map((r) => r.id);
  await borrarDiasTarjetas(db, dueno, ids);
  for (let k = 0; k < ids.length; k += 80) {
    const lote = ids.slice(k, k + 80), qs = lote.map(() => '?').join(',');
    await db.batch([
      db.prepare(`DELETE FROM notas_imagenes WHERE dueno = ? AND tarjeta IN (${qs})`).bind(dueno, ...lote),
      db.prepare(`DELETE FROM notas_tarjetas WHERE dueno = ? AND id IN (${qs})`).bind(dueno, ...lote),
    ]);
  }
}
