/* ============================================================
   records.js — Récords DEL MES de NuestroMuro   [NUEVO v3.7.0]
   Qué hace: calcula los récords usando SOLO el mes actual (fechas de Argentina) y dice QUIÉN ganó cada uno.
   Como se calculan con lo que pasó en el mes, el día 1 de cada mes arrancan todos vacíos y hay que volver a hacerlos (no se guarda nada aparte).
   Cada récord devuelve { q, empate, ... }: q = 'M' | 'xB' (quien hizo más) o null si hay empate; sin datos devuelve null.
   Quién lo usa: api/estadisticas.js (la sección "Récords") y _lib/logros.js (el logro "ez" cuenta cuántos récords del mes tiene cada uno).
   ============================================================ */
import { hoyAR } from './comun.js';

const DIA = 86400000, QS = ['M', 'xB'];

/* Racha más larga (y la actual) de días seguidos de un conjunto de fechas "AAAA-MM-DD" (movida acá desde estadisticas.js) */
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

/* Duelo entre los dos: mejor = { M: {...}|null, xB: {...}|null }, k = campo con el número a comparar. Devuelve la fila ganadora (o de empate) con su dato */
function duelo(mejor, k) {
  const a = mejor.M, b = mejor.xB;
  if (!a && !b) return null;
  if (a && !b) return { q: 'M', empate: false, ...a };
  if (b && !a) return { q: 'xB', empate: false, ...b };
  if (a[k] === b[k]) return { q: null, empate: true, ...a };   // empate: se muestra sin color de nadie
  return a[k] > b[k] ? { q: 'M', empate: false, ...a } : { q: 'xB', empate: false, ...b };
}

/* posts: [{ autor, tipo, titulo, datos, creado, f }]  ·  usos: [{ quien, fecha, entradas, segundos }]  ·  hoy: "AAAA-MM-DD" */
export function calcularRecords(posts, usos, hoy = hoyAR()) {
  const mes = hoy.slice(0, 7);
  const pm = posts.filter((p) => p.f.startsWith(mes)), um = usos.filter((u) => u.fecha.startsWith(mes));
  const dia = { pubs: { M: null, xB: null }, tiempo: { M: null, xB: null }, entradas: { M: null, xB: null } };
  for (const q of QS) {
    const porF = {}; pm.filter((p) => p.autor === q).forEach((p) => { porF[p.f] = (porF[p.f] || 0) + 1; });
    const m = Object.entries(porF).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1))[0]; if (m) dia.pubs[q] = { f: m[0], n: m[1] };
    const mt = um.filter((u) => u.quien === q).sort((a, b) => b.segundos - a.segundos)[0]; if (mt && mt.segundos > 0) dia.tiempo[q] = { f: mt.fecha, seg: mt.segundos };
    const me = um.filter((u) => u.quien === q).sort((a, b) => b.entradas - a.entradas)[0]; if (me && me.entradas > 0) dia.entradas[q] = { f: me.fecha, n: me.entradas };
  }
  const nComs = (p) => (p.datos.comentarios || []).filter((c) => !c.borrado).length;
  const nLikes = (p) => (p.datos.corazones || []).length;
  const resumen = (p, n) => ({ id: p.id, titulo: p.titulo, tipo: p.tipo, autor: p.autor, q: p.autor, n });
  const topL = [...pm].sort((a, b) => nLikes(b) - nLikes(a))[0], topC = [...pm].sort((a, b) => nComs(b) - nComs(a))[0];
  const dM = new Set(um.filter((u) => u.quien === 'M' && u.entradas > 0).map((u) => u.fecha));
  const juntos = new Set(um.filter((u) => u.quien === 'xB' && u.entradas > 0 && dM.has(u.fecha)).map((u) => u.fecha));
  return {
    mes,
    diaMasPubs: duelo(dia.pubs, 'n'),
    postMasLikes: topL && nLikes(topL) ? resumen(topL, nLikes(topL)) : null,
    postMasComentado: topC && nComs(topC) ? resumen(topC, nComs(topC)) : null,
    rachaJuntos: rachas(juntos, hoy),
    mayorTiempoDia: duelo(dia.tiempo, 'seg'),
    masEntradasDia: duelo(dia.entradas, 'n'),
  };
}

/* Cuántos récords del mes tiene cada persona (los empates no cuentan para nadie) */
export function recordsPorPersona(posts, usos, hoy) {
  const r = calcularRecords(posts, usos, hoy), n = { M: 0, xB: 0 };
  for (const x of [r.diaMasPubs, r.postMasLikes, r.postMasComentado, r.mayorTiempoDia, r.masEntradasDia]) if (x && x.q) n[x.q]++;
  return n;
}
