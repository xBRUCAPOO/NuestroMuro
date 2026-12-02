/* ============================================================
   estadisticas.js — GET /api/estadisticas?periodo=semana|mes|anio|todo   [NUEVO v3.4]
   Qué hace: calcula las estadísticas de M y xB con lo que hay en la base y las devuelve ya listas para dibujar:
   - likes: corazones DADOS (a publicaciones de ese período) y RECIBIDOS (de la otra persona en publicaciones propias)
   - publicaciones: cuántas subió cada uno (y de qué tipo), más las que dejó "compartidas" (los 2 pueden editar)
   - comentarios: escritos y respuestas
   - ediciones: veces que editó (solo cuenta desde la v3.4: antes no se guardaba quién editaba)
   - uso: veces que entró a la app (entrada nueva = tras 30 min sin usarla), promedio por día con uso, tiempo con la app a la vista y quién pasa más
   - records: [v3.7.0] SOLO DEL MES ACTUAL (no dependen del período): quién hizo más en cada cosa; se vacían cada mes. [v3.5] Los logros pasaron a /api/logros
   - serie: valores por día (semana / mes) o por mes (año / todo) para los gráficos de barras enfrentadas
   Cómo se ubica en el tiempo: los corazones no guardan fecha, así que se cuentan por la fecha de la publicación; todo lo demás usa su propia fecha. Fechas de Argentina (UTC-3).
   Para qué sirve: la pantalla "Estadísticas" de la app.
   ============================================================ */
import { json, bd, hoyAR } from '../_lib/comun.js';
import { calcularRecords, cargarDatosRecords, cerrarMeses } from '../_lib/records.js';   // [v3.7.0] los récords son del mes y se calculan en _lib/records.js · [v3.8.0] 9 récords + coronas

const DIA = 86400000, QS = ['M', 'xB'];
const par = () => ({ M: 0, xB: 0 });
const DIAS_PERIODO = { semana: 7, mes: 30, anio: 365 };

/* Lista de fechas "AAAA-MM-DD" entre dos fechas (incluidas) */
function fechasEntre(desde, hasta) {
  const r = []; const fin = Date.parse(hasta + 'T00:00:00Z');
  for (let t = Date.parse(desde + 'T00:00:00Z'); t <= fin; t += DIA) r.push(new Date(t).toISOString().slice(0, 10));
  return r;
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

  /* [v3.7.0] Récords DEL MES: solo cuenta lo del mes actual y muestra quién hizo más en cada cosa; el día 1 empiezan todos de cero (ver _lib/records.js) */
  /* [v3.8.0] Ahora son 9 récords (más publicaciones, planes, días del calendario, fotos, likes, tiempo, entradas, comentarios y racha) con lo que hizo cada uno,
     más "Más coronas" (meses ganados en total; se cierran los meses terminados acá mismo si hace falta) */
  const datosRec = await cargarDatosRecords(db);
  const records = calcularRecords(datosRec, hoy);
  records.coronas = (await cerrarMeses(db, hoy, datosRec)).total;

  /* [v3.5] Los logros ya no se calculan acá: ahora son individuales y viven en /api/logros (se reinician cada año). */

  return json({ periodo, desde, hoy, porDia, likes, publicaciones: pubs, comentarios: coms, ediciones: edic, uso, records, serie });
}
