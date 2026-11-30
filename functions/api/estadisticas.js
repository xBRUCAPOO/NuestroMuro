/* ============================================================
   estadisticas.js — GET /api/estadisticas?periodo=semana|mes|anio|todo   [NUEVO v3.4]
   Qué hace: calcula las estadísticas de M y xB con lo que hay en la base y las devuelve ya listas para dibujar:
   - likes: corazones DADOS (a publicaciones de ese período) y RECIBIDOS (de la otra persona en publicaciones propias)
   - publicaciones: cuántas subió cada uno (y de qué tipo), más las que dejó "compartidas" (los 2 pueden editar)
   - comentarios: escritos y respuestas
   - ediciones: veces que editó (solo cuenta desde la v3.4: antes no se guardaba quién editaba)
   - uso: veces que entró a la app (entrada nueva = tras 30 min sin usarla), promedio por día con uso, tiempo con la app a la vista y quién pasa más
   - records y logros: de toda la historia (no dependen del período)
   - serie: valores por día (semana / mes) o por mes (año / todo) para los gráficos de barras enfrentadas
   Cómo se ubica en el tiempo: los corazones no guardan fecha, así que se cuentan por la fecha de la publicación; todo lo demás usa su propia fecha. Fechas de Argentina (UTC-3).
   Para qué sirve: la pantalla "Estadísticas" de la app.
   ============================================================ */
import { json, bd, hoyAR } from '../_lib/comun.js';

const DIA = 86400000, QS = ['M', 'xB'];
const par = () => ({ M: 0, xB: 0 });
const DIAS_PERIODO = { semana: 7, mes: 30, anio: 365 };

/* Lista de fechas "AAAA-MM-DD" entre dos fechas (incluidas) */
function fechasEntre(desde, hasta) {
  const r = []; const fin = Date.parse(hasta + 'T00:00:00Z');
  for (let t = Date.parse(desde + 'T00:00:00Z'); t <= fin; t += DIA) r.push(new Date(t).toISOString().slice(0, 10));
  return r;
}
/* Racha más larga (y la actual) de días seguidos de un conjunto de fechas */
function rachas(set, hoy) {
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

export async function onRequestGet({ request, env }) {
  const periodo = ['semana', 'mes', 'anio', 'todo'].includes(new URL(request.url).searchParams.get('periodo')) ? new URL(request.url).searchParams.get('periodo') : 'semana';
  const db = await bd(env);
  const [{ results: filas }, { results: usos }] = await Promise.all([
    db.prepare('SELECT id, autor, tipo, titulo, datos, creado FROM posts').all(),
    db.prepare('SELECT quien, fecha, entradas, segundos FROM uso_dia').all(),
  ]);
  const hoy = hoyAR(), N = DIAS_PERIODO[periodo];
  const posts = filas.map((r) => { let d = {}; try { d = r.datos ? JSON.parse(r.datos) : {}; } catch (e) { /* datos dañados */ } return { id: r.id, autor: r.autor, tipo: r.tipo, titulo: r.titulo || '', datos: d, creado: r.creado, f: hoyAR(r.creado) }; });

  /* Desde cuándo se cuenta: "todo" arranca en lo primero que haya (publicación, comentario o uso) */
  let desde;
  if (N) desde = hoyAR(Date.now() - (N - 1) * DIA);
  else {
    const todas = [...posts.map((p) => p.f), ...usos.map((u) => u.fecha), ...posts.flatMap((p) => (p.datos.comentarios || []).map((c) => hoyAR(c.creado)))];
    desde = todas.length ? todas.sort()[0] : hoy;
  }
  const enP = (f) => f >= desde && f <= hoy;

  /* Casillas del gráfico: por día (semana, mes) o por mes (año, todo; máximo los últimos 36 meses) */
  const porDia = periodo === 'semana' || periodo === 'mes';
  let claves = porDia ? fechasEntre(desde, hoy) : [...new Set(fechasEntre(desde, hoy).map((f) => f.slice(0, 7)))].slice(-36);
  const serie = claves.map((k) => ({ k, pub: par(), com: par(), ent: par(), min: par() }));
  const idx = new Map(claves.map((k, i) => [k, i]));
  const casilla = (f) => serie[idx.get(porDia ? f : f.slice(0, 7))];

  /* Publicaciones, likes, compartidas, ediciones */
  const likes = { dados: par(), recibidos: par() };
  const pubs = { total: par(), porTipo: { M: {}, xB: {} }, compartidas: par() };
  const coms = { escritos: par(), respuestas: par() };
  const edic = { total: par() };
  for (const p of posts) {
    if (enP(p.f)) {
      pubs.total[p.autor]++; pubs.porTipo[p.autor][p.tipo] = (pubs.porTipo[p.autor][p.tipo] || 0) + 1;
      if (p.datos.compartido) pubs.compartidas[p.autor]++;
      const c = casilla(p.f); if (c) c.pub[p.autor]++;
      for (const q of p.datos.corazones || []) { if (QS.includes(q)) { likes.dados[q]++; if (q !== p.autor) likes.recibidos[p.autor]++; } }
    }
    for (const c of p.datos.comentarios || []) {
      if (c.borrado || !QS.includes(c.autor)) continue;
      const f = hoyAR(c.creado); if (!enP(f)) continue;
      coms.escritos[c.autor]++; if (c.resp) coms.respuestas[c.autor]++;
      const cs = casilla(f); if (cs) cs.com[c.autor]++;
    }
    if (p.datos.editores && enP(hoyAR(p.datos.editado || p.creado))) for (const q of QS) edic.total[q] += Number(p.datos.editores[q]) || 0;
  }

  /* Uso */
  const uso = { entradas: par(), segundos: par(), diasConUso: par(), promedioEntradas: par(), masTiempo: '' };
  for (const u of usos) {
    if (!QS.includes(u.quien) || !enP(u.fecha)) continue;
    uso.entradas[u.quien] += u.entradas; uso.segundos[u.quien] += u.segundos;
    if (u.entradas > 0 || u.segundos > 0) uso.diasConUso[u.quien]++;
    const c = casilla(u.fecha); if (c) { c.ent[u.quien] += u.entradas; c.min[u.quien] += Math.round(u.segundos / 60); }
  }
  for (const q of QS) uso.promedioEntradas[q] = uso.diasConUso[q] ? Math.round((uso.entradas[q] / uso.diasConUso[q]) * 10) / 10 : 0;
  uso.masTiempo = uso.segundos.M === uso.segundos.xB ? '' : uso.segundos.M > uso.segundos.xB ? 'M' : 'xB';

  /* Récords e historial (de toda la historia) */
  const records = { diaMasPubs: { M: null, xB: null }, postMasLikes: null, postMasComentado: null, rachaJuntos: { mejor: 0, actual: 0 }, rachaPropia: { M: 0, xB: 0 }, mayorTiempoDia: { M: null, xB: null }, masEntradasDia: { M: null, xB: null } };
  for (const q of QS) {
    const porF = {}; posts.filter((p) => p.autor === q).forEach((p) => { porF[p.f] = (porF[p.f] || 0) + 1; });
    const m = Object.entries(porF).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1))[0]; if (m) records.diaMasPubs[q] = { f: m[0], n: m[1] };
    const mt = usos.filter((u) => u.quien === q).sort((a, b) => b.segundos - a.segundos)[0]; if (mt && mt.segundos > 0) records.mayorTiempoDia[q] = { f: mt.fecha, seg: mt.segundos };
    const me = usos.filter((u) => u.quien === q).sort((a, b) => b.entradas - a.entradas)[0]; if (me && me.entradas > 0) records.masEntradasDia[q] = { f: me.fecha, n: me.entradas };
    records.rachaPropia[q] = rachas(new Set(usos.filter((u) => u.quien === q && u.entradas > 0).map((u) => u.fecha)), hoy).mejor;
  }
  const nComs = (p) => (p.datos.comentarios || []).filter((c) => !c.borrado).length;
  const resumen = (p, n) => ({ id: p.id, titulo: p.titulo, tipo: p.tipo, autor: p.autor, n });
  const topL = [...posts].sort((a, b) => (b.datos.corazones || []).length - (a.datos.corazones || []).length)[0];
  if (topL && (topL.datos.corazones || []).length) records.postMasLikes = resumen(topL, topL.datos.corazones.length);
  const topC = [...posts].sort((a, b) => nComs(b) - nComs(a))[0];
  if (topC && nComs(topC)) records.postMasComentado = resumen(topC, nComs(topC));
  const dM = new Set(usos.filter((u) => u.quien === 'M' && u.entradas > 0).map((u) => u.fecha)), juntos = new Set(usos.filter((u) => u.quien === 'xB' && u.entradas > 0 && dM.has(u.fecha)).map((u) => u.fecha));
  records.rachaJuntos = rachas(juntos, hoy);

  /* Logros: cada uno con su avance (actual / meta); lograd = ya se cumplió */
  const T = (tipo) => posts.filter((p) => p.tipo === tipo).length;
  const totalPubs = posts.length;
  const totalLikes = posts.reduce((s, p) => s + (p.datos.corazones || []).length, 0);
  const totalComs = posts.reduce((s, p) => s + nComs(p), 0);
  const listasHechas = posts.filter((p) => p.tipo === 'lista' && (p.datos.items || []).length && p.datos.items.every((i) => i.hecho)).length;
  const compartidasTot = posts.filter((p) => p.datos.compartido).length;
  const segTotal = usos.reduce((s, u) => s + u.segundos, 0);
  const L = (id, icono, titulo, desc, actual, meta) => ({ id, icono, titulo, desc, actual: Math.min(actual, meta), meta, logrado: actual >= meta });
  const logros = [
    L('pub1', 'edit_note', 'Primera huella', 'Subir la primera publicación', totalPubs, 1),
    L('pub10', 'library_books', 'Muro con vida', '10 publicaciones entre los dos', totalPubs, 10),
    L('pub100', 'auto_stories', 'Libro nuestro', '100 publicaciones entre los dos', totalPubs, 100),
    L('like25', 'favorite', 'Corazones al aire', '25 corazones entre los dos', totalLikes, 25),
    L('like100', 'volunteer_activism', 'Lluvia de corazones', '100 corazones entre los dos', totalLikes, 100),
    L('com25', 'forum', 'Charla larga', '25 comentarios entre los dos', totalComs, 25),
    L('com100', 'chat', 'Sobremesa infinita', '100 comentarios entre los dos', totalComs, 100),
    L('foto10', 'photo_camera', 'Álbum en marcha', '10 fotos subidas', T('foto'), 10),
    L('plan5', 'event', 'Planificadores', '5 planes creados', T('plan'), 5),
    L('lista3', 'checklist', 'Todo tachado', '3 listas completadas', listasHechas, 3),
    L('comp3', 'group', 'Manos a la obra juntos', '3 publicaciones compartidas', compartidasTot, 3),
    L('racha3', 'local_fire_department', 'Tres días juntos', 'Entrar los dos 3 días seguidos', records.rachaJuntos.mejor, 3),
    L('racha7', 'whatshot', 'Semana completa', 'Entrar los dos 7 días seguidos', records.rachaJuntos.mejor, 7),
    L('racha30', 'military_tech', 'Mes inseparable', 'Entrar los dos 30 días seguidos', records.rachaJuntos.mejor, 30),
    L('horas10', 'schedule', 'Mucho tiempo juntos', '10 horas entre los dos en la app', segTotal, 36000),
  ];

  return json({ periodo, desde, hoy, porDia, likes, publicaciones: pubs, comentarios: coms, ediciones: edic, uso, records, logros, serie });
}
