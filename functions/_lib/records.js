/* ============================================================
   records.js — Récords DEL MES y coronas de NuestroMuro   [v3.7.0 · reescrito en v3.8.0]
   Qué hace:
   - calcularRecords(datos, hoy): los 9 récords del mes (fechas de Argentina) y QUIÉN ganó cada uno. Como se calculan con lo que pasó en el mes, el día 1
     de cada mes arrancan todos vacíos y hay que volver a hacerlos (no se guarda nada aparte).
       Más publicaciones · Más planes hechos (planes creados) · Más días agregados al calendario · Más fotos publicadas · Más likes dados ·
       Más tiempo en la app · Más entradas · Más comentarios hechos · Más días de Racha (la racha más larga dentro del mes)
     Cada fila devuelve { id, M, xB, q, empate }: M / xB = lo que hizo cada uno, q = 'M' | 'xB' (quien hizo más) o null si hay empate.
   - Coronas: al terminar un mes gana quien tuvo MÁS récords de esos 9 (si empatan, nadie). El resultado se guarda en la tabla "coronas" (una fila por mes
     ya cerrado) para que no cambie aunque después se borren cosas. "Más coronas" (récord aparte, histórico) cuenta los meses ganados en total.
   Quién lo usa: api/estadisticas.js (sección "Récords"), api/coronas.js (animación y corona del perfil) y _lib/logros.js (logro "ez").
   ============================================================ */
import { hoyAR } from './comun.js';

const DIA = 86400000, QS = ['M', 'xB'];

/* Racha más larga (y la actual) de días seguidos de un conjunto de fechas "AAAA-MM-DD" */
export function rachas(set, hoy) {
  const fechas = [...set].sort(); let mejor = 0, corrida = 0, prev = null;
  for (const f of fechas) {
    corrida = prev && Date.parse(f + 'T00:00:00Z') - Date.parse(prev + 'T00:00:00Z') === DIA ? corrida + 1 : 1;
    if (corrida > mejor) mejor = corrida; prev = f;
  }
  /* la racha actual sigue viva si el último día fue hoy o ayer */
  let actual = 0, f = set.has(hoy) ? hoy : hoyAR(Date.parse(hoy + 'T12:00:00Z') - DIA + 3 * 3600000);
  while (set.has(f)) { actual++; f = new Date(Date.parse(f + 'T00:00:00Z') - DIA).toISOString().slice(0, 10); }
  return { mejor, actual };
}

/* Mes anterior / siguiente de un "AAAA-MM" */
const mesMas = (mes, n) => { const [a, m] = mes.split('-').map(Number), t = a * 12 + (m - 1) + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; };

/* Lee de la base todo lo que hace falta para los récords: publicaciones (con su fecha "f"), uso diario y días del calendario agregados por cada uno */
export async function cargarDatosRecords(db) {
  const [{ results: filas }, { results: usos }, { results: dias }] = await Promise.all([
    db.prepare('SELECT id, autor, tipo, titulo, datos, creado FROM posts').all(),
    db.prepare('SELECT quien, fecha, entradas, segundos FROM uso_dia').all(),
    db.prepare('SELECT autor, creado FROM dias_importantes WHERE grupo IS NULL AND autor IS NOT NULL').all(),
  ]);
  const posts = filas.map((r) => { let d = {}; try { d = r.datos ? JSON.parse(r.datos) : {}; } catch (e) { /* datos dañados */ } return { id: r.id, autor: r.autor, tipo: r.tipo, titulo: r.titulo || '', datos: d, creado: r.creado, f: hoyAR(r.creado) }; });
  return { posts, usos, dias };
}

/* Los 9 récords de un mes ("AAAA-MM"). datos = { posts, usos, dias } (ver cargarDatosRecords). Devuelve [{ id, M, xB, q, empate }] (solo los que alguien hizo) */
export function recordsDeMes(datos, mes) {
  const pm = datos.posts.filter((p) => p.f.startsWith(mes)), um = datos.usos.filter((u) => u.fecha.startsWith(mes));
  const cuenta = (fn) => { const n = { M: 0, xB: 0 }; for (const q of QS) n[q] = fn(q); return n; };
  const comsDe = (q) => datos.posts.reduce((t, p) => t + (p.datos.comentarios || []).filter((c) => c && c.autor === q && !c.borrado && hoyAR(c.creado).startsWith(mes)).length, 0);
  const rachaDe = (q) => rachas(new Set(um.filter((u) => u.quien === q && u.entradas > 0).map((u) => u.fecha)), mes + '-28').mejor;   // "hoy" ficticio (una fecha válida): solo importa la mejor
  const filas = [
    ['pubs', cuenta((q) => pm.filter((p) => p.autor === q).length)],
    ['planes', cuenta((q) => pm.filter((p) => p.autor === q && p.tipo === 'plan').length)],
    ['dias', cuenta((q) => datos.dias.filter((d) => d.autor === q && hoyAR(d.creado).startsWith(mes)).length)],
    ['fotos', cuenta((q) => pm.filter((p) => p.autor === q && p.tipo === 'foto').length)],
    ['likes', cuenta((q) => pm.filter((p) => (p.datos.corazones || []).includes(q)).length)],   // los corazones no guardan fecha: cuentan por la fecha de la publicación
    ['tiempo', cuenta((q) => um.filter((u) => u.quien === q).reduce((t, u) => t + u.segundos, 0))],
    ['entradas', cuenta((q) => um.filter((u) => u.quien === q).reduce((t, u) => t + u.entradas, 0))],
    ['coms', cuenta(comsDe)],
    ['racha', cuenta(rachaDe)],
  ];
  return filas.filter(([, n]) => n.M > 0 || n.xB > 0).map(([id, n]) => ({ id, M: n.M, xB: n.xB, q: n.M === n.xB ? null : n.M > n.xB ? 'M' : 'xB', empate: n.M === n.xB }));
}

/* Récords del mes actual (el que se muestra en Estadísticas) */
export function calcularRecords(datos, hoy = hoyAR()) {
  const mes = hoy.slice(0, 7);
  return { mes, filas: recordsDeMes(datos, mes) };
}

/* Cuántos récords del mes tiene cada persona (los empates no cuentan para nadie) */
export function recordsPorPersona(datos, hoy) {
  const n = { M: 0, xB: 0 };
  for (const f of calcularRecords(datos, hoy).filas) if (f.q) n[f.q]++;
  return n;
}

/* ---------- Coronas ---------- */
/* Cierra los meses que ya terminaron: para cada uno sin fila en "coronas" calcula quién tuvo más récords y lo guarda ('' = nadie / empate).
   La marca "coronas_hasta" evita repetir el cálculo (que lee todas las publicaciones) mientras no cambie el mes. datosPrevios (opcional) evita volver a leer la base. */
export async function cerrarMeses(db, hoy = hoyAR(), datosPrevios = null) {
  const prev = mesMas(hoy.slice(0, 7), -1);
  const marca = await db.prepare(`SELECT valor FROM meta WHERE clave = 'coronas_hasta'`).first();
  if (!marca || marca.valor !== prev) {
    const datos = datosPrevios || await cargarDatosRecords(db);
    const fechas = [...datos.posts.map((p) => p.f), ...datos.usos.map((u) => u.fecha), ...datos.dias.map((d) => hoyAR(d.creado)),
      ...datos.posts.flatMap((p) => (p.datos.comentarios || []).map((c) => hoyAR(c.creado)))].filter(Boolean).map((f) => f.slice(0, 7)).sort();
    if (fechas.length) {
      const { results: ya } = await db.prepare('SELECT mes FROM coronas').all(), hechos = new Set(ya.map((r) => r.mes)), nuevas = [];
      for (let m = fechas[0]; m <= prev; m = mesMas(m, 1)) {
        if (hechos.has(m)) continue;
        const n = { M: 0, xB: 0 }; for (const f of recordsDeMes(datos, m)) if (f.q) n[f.q]++;
        nuevas.push(db.prepare('INSERT OR IGNORE INTO coronas (mes, quien) VALUES (?, ?)').bind(m, n.M === n.xB ? '' : n.M > n.xB ? 'M' : 'xB'));
      }
      if (nuevas.length) await db.batch(nuevas);
    }
    await db.prepare(`INSERT INTO meta (clave, valor) VALUES ('coronas_hasta', ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor`).bind(prev).run();
  }
  const { results } = await db.prepare('SELECT mes, quien FROM coronas ORDER BY mes ASC').all();
  const total = { M: 0, xB: 0 }; results.forEach((r) => { if (total[r.quien] !== undefined) total[r.quien]++; });
  const ultima = results.length ? results[results.length - 1] : null;   // el último mes cerrado (si nadie ganó, quien = '')
  return { total, ultima: ultima && ultima.mes === prev ? { mes: ultima.mes, quien: ultima.quien } : null };
}
