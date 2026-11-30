/* ============================================================
   logros.js — Sistema de logros de Nuestro Muro   [NUEVO v3.5]
   Qué hace:
   - CATALOGO: todos los logros (icono, nombre, descripción, si son ocultos y, si llevan barra de avance, cuánto hay que juntar).
   - Cada persona (M / xB) tiene sus propios logros. Se guardan en la tabla "logros" (quien, id, anio): al empezar un año nuevo no hay ninguna fila
     de ese año, así que TODOS los logros arrancan de 0 solos (los del año anterior quedan guardados, pero no cuentan).
   - evaluar(db, quien): mira lo que hay guardado este año (publicaciones, comentarios, uso, calendario…) y desbloquea lo que ya se cumplió.
     Se llama después de cada cosa que hace la persona (publicar, comentar, dar corazón, borrar…) para que no se escape ningún logro aunque
     enseguida borre lo que hizo.
   - otorgar(db, quien, id): para los logros que son "algo que pasó" y no queda guardado (borrar, usar el sorteo, cambiar el tema…).
   - leerLogros(db, quien, yo): lo que devuelve GET /api/logros (con los ocultos tapados mientras no se desbloquean).
   - rachaActual(db, quien): días seguidos entrando a la app (para la insignia de fuego del perfil).
   Para qué sirve: la pantalla "Logros", el contenedor del perfil y el aviso estilo trofeo.
   ============================================================ */
import { hoyAR } from './comun.js';

const DIA = 86400000;

/* [v3.5] Catálogo. oculto = no se ve ni el nombre ni qué hay que hacer hasta desbloquearlo. barra = muestra "actual / meta".
   Los de la primera parte son los que antes eran los "logros de pareja" de Estadísticas: ahora son individuales y se reinician cada año. */
export const CATALOGO = [
  { id: 'primera', icono: 'flag', titulo: 'Primera vez?', desc: 'Postear algo en el muro por primera vez', meta: 1 },
  { id: 'segunda', icono: 'looks_two', titulo: 'No, no es mi primera vez', desc: 'Postear algo en el muro por segunda vez', meta: 2 },
  { id: 'compulsivo', icono: 'bolt', titulo: 'Publicador compulsivo', desc: 'Añadir 3 posts en un día', meta: 3 },
  { id: 'arrepentimiento', icono: 'undo', titulo: 'Arrepentimiento', desc: 'Publicar algo y borrarlo en menos de 1 hora', meta: 1 },
  { id: 'basura', icono: 'delete', titulo: 'Basura', desc: 'Borrar algo', meta: 1 },
  { id: 'ego', icono: 'face', titulo: 'Egocéntrico', desc: 'Darle corazón a tu propio post', meta: 1 },
  { id: 'esquizo', icono: 'psychology_alt', titulo: 'Esquizofrenia', desc: 'Responder a tu propio comentario', meta: 1 },
  { id: 'equipo', icono: 'handshake', titulo: 'Trabajo en equipo', desc: 'Publicar un post que puedan editar los 2', meta: 1 },
  { id: 'importante', icono: 'keep', titulo: 'Soy más importante', desc: 'Fijar un post', meta: 1 },
  { id: 'quitese', icono: 'front_hand', titulo: 'Quítese', desc: 'Marcar como completado un elemento de una lista que no era para ti', meta: 1 },
  { id: 'planeador', icono: 'edit_calendar', titulo: 'Planeador', desc: 'Agregar tu primer día al calendario', meta: 1 },
  { id: 'azar', icono: 'casino', titulo: 'Al azar', desc: 'Usar "Sortear una idea" por primera vez', meta: 1 },
  { id: 'flashbang', icono: 'flash_on', titulo: 'FLASHBANG', desc: 'Poner el tema en "Claro"', meta: 1 },
  { id: 'novedades', icono: 'newspaper', titulo: 'En serio alguien lee esto?', desc: 'Abrir el panel de "Novedades"', meta: 1 },
  { id: 'sixseven', icono: 'pin', titulo: 'SixSeven', desc: 'Publicar algo que contenga un "67"', meta: 1, oculto: true },
  { id: 'dedo', icono: 'waving_hand', titulo: 'Yo también te quiero', desc: 'Publicar algo que contenga un "🖕"', meta: 1, oculto: true },
  /* --- los que antes eran de pareja (ahora cuentan solo lo tuyo de este año) --- */
  { id: 'pub10', icono: 'library_books', titulo: 'Muro con vida', desc: 'Subir 10 publicaciones', meta: 10, barra: true },
  { id: 'pub100', icono: 'auto_stories', titulo: 'Libro nuestro', desc: 'Subir 100 publicaciones', meta: 100, barra: true },
  { id: 'like25', icono: 'favorite', titulo: 'Corazones al aire', desc: 'Dar 25 corazones', meta: 25, barra: true },
  { id: 'like100', icono: 'volunteer_activism', titulo: 'Lluvia de corazones', desc: 'Dar 100 corazones', meta: 100, barra: true },
  { id: 'com25', icono: 'forum', titulo: 'Charla larga', desc: 'Escribir 25 comentarios', meta: 25, barra: true },
  { id: 'com100', icono: 'chat', titulo: 'Sobremesa infinita', desc: 'Escribir 100 comentarios', meta: 100, barra: true },
  { id: 'foto10', icono: 'photo_camera', titulo: 'Álbum en marcha', desc: 'Subir 10 fotos', meta: 10, barra: true },
  { id: 'plan5', icono: 'event', titulo: 'Planificador', desc: 'Crear 5 planes', meta: 5, barra: true },
  { id: 'lista3', icono: 'checklist', titulo: 'Todo tachado', desc: 'Completar 3 de tus listas', meta: 3, barra: true },
  { id: 'comp3', icono: 'group', titulo: 'Manos a la obra juntos', desc: 'Subir 3 publicaciones compartidas', meta: 3, barra: true },
  { id: 'racha3', icono: 'local_fire_department', titulo: 'Tres días seguidos', desc: 'Entrar 3 días seguidos', meta: 3, barra: true },
  { id: 'racha7', icono: 'whatshot', titulo: 'Semana completa', desc: 'Entrar 7 días seguidos', meta: 7, barra: true },
  { id: 'racha30', icono: 'military_tech', titulo: 'Mes inseparable', desc: 'Entrar 30 días seguidos', meta: 30, barra: true },
  { id: 'horas10', icono: 'schedule', titulo: 'Mucho tiempo acá', desc: 'Pasar 10 horas en la app', meta: 36000, barra: true },
];
const POR_ID = new Map(CATALOGO.map((l) => [l.id, l]));
/* Los que solo se desbloquean por algo que pasó (no hay forma de verlo en lo guardado); el navegador puede avisar estos eventos: */
export const EVENTOS_CLIENTE = { tema_claro: 'flashbang', novedades: 'novedades', sorteo: 'azar' };

export const anioDe = (ahora = Date.now()) => Number(hoyAR(ahora).slice(0, 4));

/* ---------- Escritura ---------- */
/* Desbloquea un logro de este año (si ya estaba, no hace nada). silencioso = no hay aviso (avisado = 1). Devuelve true si era nuevo. */
export async function otorgar(db, quien, id, silencioso = false) {
  if (!POR_ID.has(id)) return false;
  const r = await db.prepare('INSERT OR IGNORE INTO logros (quien, id, anio, creado, avisado) VALUES (?, ?, ?, ?, ?)').bind(quien, id, anioDe(), Date.now(), silencioso ? 1 : 0).run();
  return !!(r.meta && r.meta.changes === 1);
}

/* Racha más larga de un conjunto de fechas "AAAA-MM-DD" */
function mejorRacha(fechas) {
  const f = [...fechas].sort(); let mejor = 0, corrida = 0, prev = null;
  for (const x of f) { corrida = prev && Date.parse(x + 'T00:00:00Z') - Date.parse(prev + 'T00:00:00Z') === DIA ? corrida + 1 : 1; if (corrida > mejor) mejor = corrida; prev = x; }
  return mejor;
}
/* Días seguidos entrando a la app hasta hoy (si hoy todavía no entró, la racha sigue viva hasta que termine el día de hoy: cuenta desde ayer) */
export async function rachaActual(db, quien) {
  const { results } = await db.prepare('SELECT fecha FROM uso_dia WHERE quien = ? AND entradas > 0').bind(quien).all();
  const set = new Set(results.map((r) => r.fecha));
  const hoy = hoyAR(); let f = set.has(hoy) ? hoy : new Date(Date.parse(hoy + 'T00:00:00Z') - DIA).toISOString().slice(0, 10), n = 0;
  while (set.has(f)) { n++; f = new Date(Date.parse(f + 'T00:00:00Z') - DIA).toISOString().slice(0, 10); }
  return n;
}

/* Texto "publicado" de una publicación (título, texto, elementos de lista y opciones de encuesta; no cuenta el link ni la foto) */
function textoDe(p) {
  const d = p.datos || {};
  return [p.titulo, p.texto, ...(d.items || []).map((i) => i && i.t), ...(d.opciones || []).map((o) => o && o.t)].filter(Boolean).join('\n');
}

/* Calcula cuánto lleva cada logro de esta persona en el año actual → { id: actual } */
async function progreso(db, quien, anio) {
  /* [v3.5.1] Desde cuándo cuenta lo que se hizo: el 1 de enero de este año o, si es más tarde, el momento en que se reiniciaron todos los logros a 0 (meta "logros_reinicio") */
  const rein = await db.prepare(`SELECT valor FROM meta WHERE clave = 'logros_reinicio'`).first();
  const desde = Math.max(Date.parse(`${anio}-01-01T03:00:00Z`), Number(rein && rein.valor) || 0), fechaDesde = hoyAR(desde);
  const [{ results: filas }, { results: usos }, dias] = await Promise.all([
    db.prepare('SELECT id, autor, tipo, titulo, texto, datos, creado FROM posts').all(),
    db.prepare('SELECT fecha, entradas, segundos FROM uso_dia WHERE quien = ?').bind(quien).all(),
    db.prepare('SELECT COUNT(*) AS n FROM dias_importantes WHERE autor = ? AND grupo IS NULL AND creado >= ?').bind(quien, desde).first(),
  ]);
  const enAnio = (t) => t >= desde && Number(hoyAR(t).slice(0, 4)) === anio;   // "en el período que cuenta" (nombre viejo): desde el inicio del año / el reinicio
  const posts = filas.map((r) => { let d = {}; try { d = r.datos ? JSON.parse(r.datos) : {}; } catch (e) { /* datos dañados */ } return { id: r.id, autor: r.autor, tipo: r.tipo, titulo: r.titulo || '', texto: r.texto || '', datos: d, creado: r.creado }; });
  const mios = posts.filter((p) => p.autor === quien && enAnio(p.creado));
  const porDia = {}; mios.forEach((p) => { const f = hoyAR(p.creado); porDia[f] = (porDia[f] || 0) + 1; });
  const misComs = posts.flatMap((p) => (p.datos.comentarios || []).filter((c) => c && c.autor === quien && !c.borrado && enAnio(c.creado)).map((c) => ({ c, p })));
  const contiene = (s) => (t) => t.includes(s);
  const textos = [...mios.map(textoDe), ...misComs.map((x) => x.c.texto || '')];
  const delAnio = usos.filter((u) => u.fecha.startsWith(String(anio)) && u.fecha >= fechaDesde);
  const r = {};
  r.primera = Math.min(mios.length, 1); r.segunda = Math.min(mios.length, 2);
  r.compulsivo = Math.max(0, ...Object.values(porDia));
  r.ego = posts.some((p) => p.autor === quien && enAnio(p.creado) && (p.datos.corazones || []).includes(quien)) ? 1 : 0;
  r.esquizo = posts.some((p) => (p.datos.comentarios || []).some((c) => c && c.autor === quien && c.resp && enAnio(c.creado) && (p.datos.comentarios || []).some((x) => x.id === c.resp && x.autor === quien))) ? 1 : 0;
  r.equipo = mios.some((p) => p.datos.compartido) ? 1 : 0;
  r.quitese = posts.some((p) => enAnio(p.creado) && (p.datos.items || []).some((i) => i && i.hecho && i.por === quien && i.para && i.para !== quien)) ? 1 : 0;
  r.planeador = Math.min(dias.n, 1);
  r.sixseven = textos.some(contiene('67')) ? 1 : 0;
  r.dedo = textos.some(contiene('\u{1F595}')) ? 1 : 0;
  r.pub10 = r.pub100 = mios.length;
  r.like25 = r.like100 = posts.filter((p) => enAnio(p.creado) && (p.datos.corazones || []).includes(quien)).length;   // los corazones no guardan fecha: cuentan por la fecha de la publicación
  r.com25 = r.com100 = misComs.length;
  r.foto10 = mios.filter((p) => p.tipo === 'foto').length;
  r.plan5 = mios.filter((p) => p.tipo === 'plan').length;
  r.lista3 = mios.filter((p) => p.tipo === 'lista' && (p.datos.items || []).length && p.datos.items.every((i) => i.hecho)).length;
  r.comp3 = mios.filter((p) => p.datos.compartido).length;
  r.racha3 = r.racha7 = r.racha30 = mejorRacha(new Set(delAnio.filter((u) => u.entradas > 0).map((u) => u.fecha)));
  r.horas10 = delAnio.reduce((s, u) => s + u.segundos, 0);
  return r;
}

/* Desbloquea lo que esta persona ya cumplió este año. La PRIMERA vez que se evalúa a una persona (al instalar esta versión) lo que ya tenía hecho se
   desbloquea en silencio (sin aviso ni sonido); de ahí en adelante cada logro nuevo avisa. */
export async function evaluar(db, quien) {
  const anio = anioDe();
  const marca = await db.prepare(`INSERT INTO meta (clave, valor) VALUES (?, '1') ON CONFLICT(clave) DO NOTHING`).bind(`logros_base_${quien}`).run();
  const silencioso = !!(marca.meta && marca.meta.changes === 1);
  const [prog, { results: ya }] = await Promise.all([progreso(db, quien, anio), db.prepare('SELECT id FROM logros WHERE quien = ? AND anio = ?').bind(quien, anio).all()]);
  const tiene = new Set(ya.map((r) => r.id)), nuevos = [];
  for (const l of CATALOGO) { if (!tiene.has(l.id) && (prog[l.id] || 0) >= l.meta) nuevos.push(l.id); }
  if (nuevos.length) await db.batch(nuevos.map((id) => db.prepare('INSERT OR IGNORE INTO logros (quien, id, anio, creado, avisado) VALUES (?, ?, ?, ?, ?)').bind(quien, id, anio, Date.now(), silencioso ? 1 : 0)));
  return prog;
}
/* Atajo para los endpoints: evalúa sin frenar ni romper la acción de la persona si algo falla */
export async function revisar(db, quien) { try { await evaluar(db, quien); } catch (e) { /* un logro nunca debe frenar lo que la persona hizo */ } }
export async function otorgarSeguro(db, quien, id) { try { return await otorgar(db, quien, id); } catch (e) { return false; } }

/* ---------- Lectura ---------- */
/* Lo que devuelve GET /api/logros: los logros de "de" este año. Si "de" es quien pregunta (yo) además se evalúa y se devuelven (una sola vez) los recién desbloqueados. */
export async function leerLogros(db, de, yo) {
  const anio = anioDe(), mio = de === yo;
  const prog = mio ? await evaluar(db, de) : await progreso(db, de, anio);
  const { results } = await db.prepare('SELECT id, creado, avisado FROM logros WHERE quien = ? AND anio = ?').bind(de, anio).all();
  const hechos = new Map(results.map((r) => [r.id, r]));
  const logros = CATALOGO.map((l) => {
    const h = hechos.get(l.id), logrado = !!h;
    if (l.oculto && !logrado) return { id: l.id, oculto: true, logrado: false, icono: 'help', titulo: 'Logro oculto', desc: 'Se revela cuando lo desbloquees' };   // oculto: ni el nombre ni qué hay que hacer
    const actual = logrado ? l.meta : Math.min(prog[l.id] || 0, l.meta);
    return { id: l.id, icono: l.icono, titulo: l.titulo, desc: l.desc, oculto: !!l.oculto, barra: !!l.barra, logrado, actual, meta: l.meta, fecha: logrado ? h.creado : null };
  });
  let nuevos = [];
  if (mio) {
    nuevos = logros.filter((l) => l.logrado && hechos.get(l.id).avisado === 0).sort((a, b) => a.fecha - b.fecha);
    if (nuevos.length) await db.prepare(`UPDATE logros SET avisado = 1 WHERE quien = ? AND anio = ? AND avisado = 0`).bind(de, anio).run();   // se avisa una sola vez (no se repite en otro dispositivo)
  }
  return { anio, de, racha: await rachaActual(db, de), hechos: logros.filter((l) => l.logrado).length, total: logros.length, logros, nuevos };
}
