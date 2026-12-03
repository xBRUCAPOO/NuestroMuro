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
import { recordsPorPersona, cargarDatosRecords } from './records.js';   // [v3.7.0] los récords ahora son del mes (ver records.js) · [v3.8.0] ahora son 9 y salen de cargarDatosRecords
import { notificar } from './notificar.js';   // [v3.8.0] aviso al otro cuando se desbloquea un logro OCULTO (sin decir cuál)

const DIA = 86400000;

/* [v3.5] Catálogo. oculto = no se ve ni el nombre ni qué hay que hacer hasta desbloquearlo. barra = muestra "actual / meta".
   Los de la primera parte son los que antes eran los "logros de pareja" de Estadísticas: ahora son individuales y se reinician cada año. */
export const CATALOGO = [
  { id: 'primera', icono: 'flag', titulo: 'Primera vez?', desc: 'Publica por primera vez en el muro', meta: 1 },
  { id: 'segunda', icono: 'looks_two', titulo: 'No, no es mi primera vez', desc: 'Haz tu segunda publicación', meta: 2 },
  { id: 'compulsivo', icono: 'bolt', titulo: 'Publicador compulsivo', desc: 'Publica 3 posts en un solo día', meta: 3 },
  { id: 'arrepentimiento', icono: 'undo', titulo: 'Arrepentimiento', desc: 'Publica algo y bórralo antes de 1 hora', meta: 1 },
  { id: 'basura', icono: 'delete', titulo: 'Basura', desc: 'Borra algo', meta: 1 },
  { id: 'ego', icono: 'face', titulo: 'Egocéntrico', desc: 'Dale un corazón a tu propio post', meta: 1 },
  { id: 'esquizo', icono: 'psychology_alt', titulo: 'Esquizofrenia', desc: 'Responde tu propio comentario', meta: 1 },
  { id: 'equipo', icono: 'handshake', titulo: 'Trabajo en equipo', desc: 'Publica un post que puedan editar los 2', meta: 1 },
  { id: 'importante', icono: 'keep', titulo: 'Soy más importante', desc: 'Fija un post', meta: 1 },
  { id: 'quitese', icono: 'front_hand', titulo: 'Quítese', desc: 'Marca como completado un elemento de una lista que no era para ti', meta: 1 },
  { id: 'planeador', icono: 'edit_calendar', titulo: 'Planeador', desc: 'Agrega tu primer día al calendario', meta: 1 },
  { id: 'azar', icono: 'casino', titulo: 'Al azar', desc: 'Usa "Sortear una idea" por primera vez', meta: 1 },
  { id: 'flashbang', icono: 'flash_on', titulo: 'FLASHBANG', desc: 'Pon el tema en "Claro"', meta: 1 },
  { id: 'novedades', icono: 'newspaper', titulo: 'En serio alguien lee esto?', desc: 'Abre el panel de "Novedades"', meta: 1 },
  { id: 'widgetable', icono: 'widgets', titulo: 'Widgetable?', desc: 'Entra al apartado de Widgets', meta: 1 },   // [v4.5.0] se desbloquea al abrir Ajustes → Widgets
  { id: 'sixseven', icono: 'pin', titulo: 'SixSeven', desc: 'Publica algo que contenga un "67"', meta: 1, oculto: true },
  { id: 'dedo', icono: 'waving_hand', titulo: 'Yo también te quiero', desc: 'Publica algo que contenga un "🖕"', meta: 1, oculto: true },
  /* --- los que antes eran de pareja (ahora cuentan solo lo tuyo de este año) --- */
  { id: 'pub10', icono: 'library_books', titulo: 'Muro con vida', desc: 'Sube 10 publicaciones', meta: 10, barra: true },
  { id: 'pub100', icono: 'auto_stories', titulo: 'Nuestro Libro', desc: 'Sube 30 publicaciones', meta: 30, barra: true },
  { id: 'like25', icono: 'favorite', titulo: 'I like it', desc: 'Da 15 corazones', meta: 15, barra: true },
  { id: 'like100', icono: 'volunteer_activism', titulo: 'I LOVE IT', desc: 'Da 50 corazones', meta: 50, barra: true },
  { id: 'com25', icono: 'forum', titulo: 'Hablador', desc: 'Escribe 25 comentarios', meta: 25, barra: true },
  { id: 'com100', icono: 'chat', titulo: 'Comentarista', desc: 'Escribe 50 comentarios', meta: 50, barra: true },
  { id: 'foto10', icono: 'photo_camera', titulo: 'Fotitos', desc: 'Sube 10 fotos', meta: 10, barra: true },
  { id: 'plan5', icono: 'event', titulo: 'Planificador', desc: 'Crea 5 planes', meta: 5, barra: true },
  { id: 'lista3', icono: 'checklist', titulo: 'Todo tachado', desc: 'Completa 3 listas', meta: 3, barra: true },
  { id: 'comp3', icono: 'group', titulo: 'Lo haremos... Juntos...', desc: 'Sube 3 publicaciones compartidas', meta: 3, barra: true },
  /* [v3.6.0] las descripciones de racha ahora dicen "días de racha" (antes "entrar X días seguidos") */
  { id: 'racha3', icono: 'local_fire_department', titulo: 'En Racha', desc: 'Obtén 3 días de racha', meta: 3, barra: true },
  { id: 'racha7', icono: 'whatshot', titulo: 'Semana completa', desc: 'Obtén 7 días de racha', meta: 7, barra: true },
  { id: 'racha30', icono: 'military_tech', titulo: 'Mes On Fire', desc: 'Obtén 30 días de racha', meta: 30, barra: true },
  { id: 'racha100', icono: 'diamond', titulo: 'SUPER HOT', desc: 'Obtén 50 días de racha', meta: 50, barra: true },
  { id: 'horas10', icono: 'schedule', titulo: 'Dedicado', desc: 'Pasa 10 horas en la app', meta: 36000, barra: true },
  /* --- [v3.6.0] logros nuevos --- */
  { id: 'categorista', icono: 'category', titulo: 'Categorista', desc: 'Crea una nueva categoría por primera vez', meta: 1 },
  { id: 'personalizando', icono: 'badge', titulo: 'Sobre mí', desc: 'Edita la descripción de tu perfil', meta: 1 },
  { id: 'anotar', icono: 'post_add', titulo: 'Lo puedo anotar?', desc: 'Agrega un post a algún perfil', meta: 1 },
  { id: 'conteston', icono: 'reply', titulo: 'Contestón', desc: 'Responde a un comentario', meta: 1 },
  { id: 'notas', icono: 'sticky_note_2', titulo: 'Notas', desc: 'Postea una nota por primera vez', meta: 1 },
  { id: 'listas', icono: 'format_list_bulleted', titulo: 'Listas', desc: 'Postea una lista por primera vez', meta: 1 },
  { id: 'encuestas', icono: 'how_to_vote', titulo: 'Encuestas', desc: 'Postea una encuesta por primera vez', meta: 1 },
  { id: 'fotos', icono: 'image', titulo: 'Fotos', desc: 'Postea una foto por primera vez', meta: 1 },
  { id: 'links', icono: 'link', titulo: 'Links', desc: 'Postea un link por primera vez', meta: 1 },
  { id: 'planes', icono: 'travel_explore', titulo: 'Planes', desc: 'Postea un plan por primera vez', meta: 1 },
  { id: 'licenciado', icono: 'school', titulo: 'Licenciado en Posteo', desc: 'Postea todos los tipos de post', meta: 6, barra: true },
  { id: 'hocico', icono: 'notifications_off', titulo: 'Cállese el hocico', desc: 'Limpia la bandeja de notificaciones', meta: 1 },
  { id: 'ez', icono: 'leaderboard', titulo: 'ez', desc: 'Ten más récords que tu pareja', meta: 1 },
  { id: 'spamer', icono: 'touch_app', titulo: 'Spamer', desc: 'Marca y desmarca repetidas veces un elemento de una lista', meta: 1 },
  { id: 'visto', icono: 'visibility_off', titulo: 'Visto ✓✓', desc: 'Un post tuyo estuvo más de 1 semana sin que tu pareja interactúe con él', meta: 1 },
  /* [v4.0.0] logros nuevos: Desubicado, Completito, Categorizado y Programador */
  { id: 'desubicado', icono: 'sentiment_extremely_dissatisfied', titulo: 'Desubicado', desc: 'Insulta o maldice', meta: 1 },
  { id: 'completito', icono: 'fact_check', titulo: 'Completito', desc: 'Publica un post en donde hayas modificado todo lo que se pueda modificar (sin contar el post compartido)', meta: 1 },
  { id: 'categorizado', icono: 'sell', titulo: 'Categorizado', desc: 'Postea algo que tenga 2 categorías o más', meta: 1 },
  { id: 'programador', icono: 'terminal', titulo: 'Programador', desc: 'Utiliza "Código en línea" o "Bloque de código"', meta: 1 },
  /* Completista: se desbloquea al tener todos los demás logros que NO son ocultos (su "meta" se calcula sola: ver metaDe) */
  { id: 'completista', icono: 'workspace_premium', titulo: 'Completista', desc: 'Desbloquea todos los logros (sin contar los ocultos)', meta: 1, barra: true },
];
/* [v3.6.0] Los logros nuevos de esta versión: la primera vez que se evalúa a cada persona, los que ya cumplía se desbloquean EN SILENCIO (sin aviso ni sonido) */
const NUEVOS_36 = ['racha100', 'categorista', 'personalizando', 'anotar', 'conteston', 'notas', 'listas', 'encuestas', 'fotos', 'links', 'planes', 'licenciado', 'hocico', 'ez', 'spamer', 'visto', 'completista'];
/* [v4.0.0] Los logros nuevos de esta versión: igual que en la 3.6.0, la primera vez que se evalúa a cada persona los que ya cumplía se desbloquean EN SILENCIO */
const NUEVOS_40 = ['desubicado', 'completito', 'categorizado', 'programador'];
/* [v3.6.0] Los logros ocultos NO cuentan para el porcentaje (ni "X de N" ni el aviso): estos son los que sí cuentan, y Completista pide todos menos él mismo */
const CUENTAN = CATALOGO.filter((l) => !l.oculto);
const PIDE_COMPLETISTA = CUENTAN.filter((l) => l.id !== 'completista');
/* Meta de cada logro (la de Completista es cuántos logros no ocultos hay que juntar) */
const metaDe = (l) => (l.id === 'completista' ? PIDE_COMPLETISTA.length : l.meta);
const POR_ID = new Map(CATALOGO.map((l) => [l.id, l]));
/* Los que solo se desbloquean por algo que pasó (no hay forma de verlo en lo guardado); el navegador puede avisar estos eventos: */
export const EVENTOS_CLIENTE = { tema_claro: 'flashbang', novedades: 'novedades', widgets: 'widgetable', sorteo: 'azar', spamer: 'spamer' };   // [v3.6.0] spamer: lo detecta el navegador (marcar/desmarcar rápido no llega al servidor)

export const anioDe = (ahora = Date.now()) => Number(hoyAR(ahora).slice(0, 4));

/* ---------- Escritura ---------- */
/* Desbloquea un logro de este año (si ya estaba, no hace nada). silencioso = no hay aviso (avisado = 1). Devuelve true si era nuevo. */
export async function otorgar(db, quien, id, silencioso = false, ctx = null) {
  if (!POR_ID.has(id)) return false;
  const r = await db.prepare('INSERT OR IGNORE INTO logros (quien, id, anio, creado, avisado) VALUES (?, ?, ?, ?, ?)').bind(quien, id, anioDe(), Date.now(), silencioso ? 1 : 0).run();
  const nuevo = !!(r.meta && r.meta.changes === 1);
  if (nuevo && !silencioso && POR_ID.get(id).oculto) await avisarOculto(db, quien, ctx);   // [v3.8.0]
  return nuevo;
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

/* [v3.8.0] SixSeven: además de "67" vale "six seven", "sixseven", "six-seven", "six 7", "6 seven", "seis siete", "s1x s3v3n"… (sin importar mayúsculas, tildes ni separadores).
   (?<!\d) / (?!\d) evitan que "16 7" o "6 70" cuenten como "6 7" suelto. */
const RE_SIXSEVEN = /(?<!\d)(?:six|s[i1]x|6|seis)[\s_.\-·]*(?:seven|s[e3]v[e3]n|7|siete)(?!\d)/;
export const esSixSeven = (t) => { const x = String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return x.includes('67') || RE_SIXSEVEN.test(x); };

/* [v4.0.0] DESUBICADO: ¿el texto tiene un insulto o una mala palabra (español rioplatense / España / inglés)? Se normaliza (sin tildes, minúsculas) y se achican las letras repetidas
   ("puuuuta" → "puta", "ll" → "l"), por eso las palabras de la lista están escritas sin letras dobles. \b evita que cuente dentro de otra palabra ("computadora"). */
const RE_MALAS = new RegExp('\\b(?:' + [
  'mierda\\w*', 'mrd', 'h[i1]j[oa]s? de (?:re)?put[ao]', 'hdp', 'hijueputa', 'put[ao]s?', 'putear\\w*', 'putead\\w*', 'reputa(?:s|isim[oa])?', 'pelotud[oa]s?', 'boludo\\w*', 'boluda\\w*', 'forr[oa]s?',
  'conchud[oa]s?', 'conchatu\\w*', 'la concha', 'concha de (?:tu|su|mi|la) \\w+', 'ctm\\w*', 'carajo\\w*', 'idiota\\w*', 'imbecil\\w*', 'estupid[oa]s?', 'tarad[oa]s?', 'cretin[oa]s?', 'jod(?:er|ete|idas?|idos?)', 'cabron\\w*', 'gilipola\\w*', 'pendej[oa]s?',
  'cag(?:o|ar|ada|adas|ado|aste|on|ona)', 'verga\\w*', 'maldit[oa]s?', 'maldic[a-z]*', 'maldec[a-z]*', 'maldigo', 'fuk', 'fuc[a-z]*', 'shit\\w*', 'bitch\\w*', 'ashole', 'bastard\\w*', 'cunt', 'dick(?:head)?', 'damn(?:it)?', 'wtf', 'stfu',
].join('|') + ')\\b');
export const esMalDicho = (t) => RE_MALAS.test(String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/(.)\1+/g, '$1'));
/* [v4.0.0] PROGRAMADOR: ¿el texto usa "Código en línea" (`así`) o un "Bloque de código" (línea que empieza con ```)? */
export const tieneCodigo = (t) => /`[^`\n]+`/.test(String(t || '')) || /^```/m.test(String(t || ''));
/* [v4.0.0] COMPLETITO: ¿la publicación tiene llenos TODOS los campos opcionales de su tipo? (no cuenta el interruptor "los 2 pueden editar")
   Todos: título, texto/descripción y al menos una categoría. Además, según el tipo: lista = fecha límite y algún elemento con responsable · encuesta = fecha límite ·
   plan = hora, lugar y aviso elegido · foto / link / nota = nada más (la foto y el link ya son obligatorios). */
export function esCompletito(p) {
  const d = p.datos || {};
  if (!p.titulo || !p.texto || !(d.categorias || []).length) return false;
  if (p.tipo === 'lista') return !!d.limite && (d.items || []).some((i) => i && i.para);
  if (p.tipo === 'encuesta') return !!d.limite;
  if (p.tipo === 'plan') return !!d.hora && !!d.lugar && d.aviso !== null && d.aviso !== undefined;
  return true;
}

/* [v3.8.0] Cuando alguien desbloquea un logro OCULTO la otra persona recibe un aviso, pero NO se le dice cuál (ni nombre, ni descripción, ni pista).
   ctx (opcional) permite mandar también el aviso al celular. Nunca debe romper lo que la persona estaba haciendo. */
async function avisarOculto(db, quien, ctx) {
  try { await notificar(ctx || {}, db, { de: quien, tipo: 'oculto', texto: `${quien} descubrió un logro oculto`, clave: `oculto:${quien}:${Date.now()}` }); } catch (e) { /* sin aviso */ }
}

/* [v3.8.0] Racha PERDIDA: si ayer no entró (la racha ya no está viva) y antes de eso había una racha de MIN_RACHA_PERDIDA días o más, devuelve { dias, fin } (fin = último
   día de esa racha); si no, null. Se devuelve una sola vez por racha (marca "racha_perdida_vista_<quien>") para mostrar la animación de la llama que se apaga.
   La primera vez que se mira (instalar esta versión) solo se avisa si la racha terminó hace 3 días o menos, para no festejar rachas viejas. */
const MIN_RACHA_PERDIDA = 2;
async function rachaPerdida(db, quien) {
  const { results } = await db.prepare('SELECT fecha FROM uso_dia WHERE quien = ? AND entradas > 0').bind(quien).all();
  const set = new Set(results.map((r) => r.fecha)), hoy = hoyAR(), dia = (f, n) => new Date(Date.parse(f + 'T00:00:00Z') + n * DIA).toISOString().slice(0, 10);
  const ayer = dia(hoy, -1);
  if (set.has(ayer)) return null;                                               // la racha sigue viva
  const fin = [...set].filter((f) => f < ayer).sort().pop(); if (!fin) return null;   // último día con entrada antes de ayer
  let dias = 0, f = fin; while (set.has(f)) { dias++; f = dia(f, -1); }
  if (dias < MIN_RACHA_PERDIDA) return null;
  const clave = `racha_perdida_vista_${quien}`, vista = await db.prepare('SELECT valor FROM meta WHERE clave = ?').bind(clave).first();
  if (vista && vista.valor >= fin) return null;                                   // ya se mostró
  await db.prepare('INSERT INTO meta (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor').bind(clave, fin).run();
  if (!vista && fin < dia(hoy, -3)) return null;                                  // primera vez y la racha es vieja: se marca como vista sin avisar
  return { dias, fin };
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
  const otra = quien === 'M' ? 'xB' : 'M';
  const [{ results: filas }, { results: usosTodos }, dias, cats, perfil, anotadas, { results: toques }, { results: diasTodos }] = await Promise.all([
    db.prepare('SELECT id, autor, tipo, titulo, texto, datos, creado FROM posts').all(),
    db.prepare('SELECT quien, fecha, entradas, segundos FROM uso_dia').all(),   // [v3.6.0] de las dos personas (para comparar récords en "ez")
    db.prepare('SELECT COUNT(*) AS n FROM dias_importantes WHERE autor = ? AND grupo IS NULL AND creado >= ?').bind(quien, desde).first(),
    db.prepare('SELECT COUNT(*) AS n FROM categorias WHERE autor = ? AND creado >= ?').bind(quien, desde).first(),             // [v3.6.0] Categorista
    db.prepare('SELECT actualizado FROM perfiles WHERE quien = ?').bind(quien).first(),                                         // [v3.6.0] Personalizando
    db.prepare('SELECT COUNT(*) AS n FROM perfil_entradas WHERE autor = ? AND creado >= ?').bind(quien, desde).first(),        // [v3.6.0] Lo puedo anotar?
    db.prepare('SELECT post_id, t FROM post_toques WHERE quien = ?').bind(otra).all(),                                           // [v3.6.0] Visto: cuándo interactuó la otra persona
    db.prepare('SELECT autor, creado FROM dias_importantes WHERE grupo IS NULL AND autor IS NOT NULL').all(),                    // [v3.8.0] récord "Más días agregados al calendario"
  ]);
  const usos = usosTodos.filter((u) => u.quien === quien);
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
  r.sixseven = textos.some(esSixSeven) ? 1 : 0;   // [v3.8.0] también "six seven", "sixseven"… (ver esSixSeven)
  r.dedo = textos.some(contiene('\u{1F595}')) ? 1 : 0;
  /* [v4.0.0] logros nuevos */
  r.desubicado = textos.some(esMalDicho) ? 1 : 0;
  r.completito = mios.some(esCompletito) ? 1 : 0;
  r.categorizado = mios.some((p) => (p.datos.categorias || []).length >= 2) ? 1 : 0;
  r.programador = textos.some(tieneCodigo) ? 1 : 0;
  r.pub10 = r.pub100 = mios.length;
  r.like25 = r.like100 = posts.filter((p) => enAnio(p.creado) && (p.datos.corazones || []).includes(quien)).length;   // los corazones no guardan fecha: cuentan por la fecha de la publicación
  r.com25 = r.com100 = misComs.length;
  r.foto10 = mios.filter((p) => p.tipo === 'foto').length;
  r.plan5 = mios.filter((p) => p.tipo === 'plan').length;
  r.lista3 = mios.filter((p) => p.tipo === 'lista' && (p.datos.items || []).length && p.datos.items.every((i) => i.hecho)).length;
  r.comp3 = mios.filter((p) => p.datos.compartido).length;
  r.racha3 = r.racha7 = r.racha30 = mejorRacha(new Set(delAnio.filter((u) => u.entradas > 0).map((u) => u.fecha)));
  r.horas10 = delAnio.reduce((s, u) => s + u.segundos, 0);
  /* [v3.6.0] --- logros nuevos --- */
  r.racha100 = r.racha3;                                                        // la misma racha más larga del período
  r.categorista = Math.min(cats.n, 1);
  r.personalizando = perfil && perfil.actualizado >= desde ? 1 : 0;             // la fila del perfil solo existe si alguna vez guardó su frase
  r.anotar = Math.min(anotadas.n, 1);
  r.conteston = misComs.some((x) => x.c.resp) ? 1 : 0;                          // cualquier respuesta a un comentario (de quien sea)
  const tipos = new Set(mios.map((p) => p.tipo));
  ['notas:nota', 'listas:lista', 'encuestas:encuesta', 'fotos:foto', 'links:link', 'planes:plan'].forEach((x) => { const [id, tipo] = x.split(':'); r[id] = tipos.has(tipo) ? 1 : 0; });
  r.licenciado = ['nota', 'lista', 'encuesta', 'foto', 'link', 'plan'].filter((t) => tipos.has(t)).length;
  /* Visto: un post tuyo con más de 7 días en el que la otra persona NO interactuó en esos 7 días (corazón, comentario, casilla, voto o edición).
     Las interacciones nuevas se anotan en post_toques; para lo anterior a esta versión se mira lo que quedó guardado en el post. */
  const primerToque = new Map(toques.map((x) => [x.post_id, x.t])), ahora = Date.now();
  const toco = (p) => {
    const t = primerToque.get(p.id); if (t !== undefined && t <= p.creado + 7 * DIA) return true;
    const d = p.datos;
    return (d.corazones || []).includes(otra) || (d.comentarios || []).some((c) => c && c.autor === otra && !c.borrado)
      || (d.items || []).some((i) => i && i.por === otra) || (d.opciones || []).some((o) => (o.votos || []).includes(otra));
  };
  r.visto = mios.some((p) => ahora - p.creado > 7 * DIA && !toco(p)) ? 1 : 0;
  /* ez: cuántos récords DEL MES (sección "Récords" de Estadísticas, ahora 9) tenés frente a los de tu pareja; se desbloquea si tenés más (empates no cuentan) */
  const cuenta = recordsPorPersona({ posts: posts.map((p) => ({ ...p, f: hoyAR(p.creado) })), usos: usosTodos, dias: diasTodos }, hoyAR());
  r.ez = cuenta[quien] > cuenta[otra] ? 1 : 0;
  return r;
}

/* Desbloquea lo que esta persona ya cumplió este año. La PRIMERA vez que se evalúa a una persona (al instalar esta versión) lo que ya tenía hecho se
   desbloquea en silencio (sin aviso ni sonido); de ahí en adelante cada logro nuevo avisa. */
export async function evaluar(db, quien, ctx = null) {
  const anio = anioDe();
  const marca = await db.prepare(`INSERT INTO meta (clave, valor) VALUES (?, '1') ON CONFLICT(clave) DO NOTHING`).bind(`logros_base_${quien}`).run();
  const silencioso = !!(marca.meta && marca.meta.changes === 1);
  const [prog, { results: ya }] = await Promise.all([progreso(db, quien, anio), db.prepare('SELECT id FROM logros WHERE quien = ? AND anio = ?').bind(quien, anio).all()]);
  /* [v3.6.0] Primera evaluación con los logros nuevos: lo que ya cumplía se desbloquea sin aviso */
  const marca36 = await db.prepare(`INSERT INTO meta (clave, valor) VALUES (?, '1') ON CONFLICT(clave) DO NOTHING`).bind(`logros_v36_${quien}`).run();
  const silencioso36 = !!(marca36.meta && marca36.meta.changes === 1);
  /* [v4.0.0] Primera evaluación con los logros de la 4.0.0: lo que ya cumplía se desbloquea sin aviso */
  const marca40 = await db.prepare(`INSERT INTO meta (clave, valor) VALUES (?, '1') ON CONFLICT(clave) DO NOTHING`).bind(`logros_v40_${quien}`).run();
  const silencioso40 = !!(marca40.meta && marca40.meta.changes === 1);
  const tiene = new Set(ya.map((r) => r.id)), nuevos = [];
  for (const l of CATALOGO) { if (l.id !== 'completista' && !tiene.has(l.id) && (prog[l.id] || 0) >= l.meta) nuevos.push(l.id); }
  /* Completista: todos los logros no ocultos (menos él) ya desbloqueados, contando los que se acaban de ganar */
  const juntados = new Set([...tiene, ...nuevos]);
  prog.completista = PIDE_COMPLETISTA.filter((l) => juntados.has(l.id)).length;
  if (!tiene.has('completista') && prog.completista >= PIDE_COMPLETISTA.length) nuevos.push('completista');
  if (nuevos.length) await db.batch(nuevos.map((id) => db.prepare('INSERT OR IGNORE INTO logros (quien, id, anio, creado, avisado) VALUES (?, ?, ?, ?, ?)').bind(quien, id, anio, Date.now(), silencioso || (silencioso36 && NUEVOS_36.includes(id)) || (silencioso40 && NUEVOS_40.includes(id)) ? 1 : 0)));
  /* [v3.8.0] Si entre lo recién ganado hay un logro oculto (y no fue en silencio), la otra persona recibe el aviso genérico */
  if (nuevos.some((id) => POR_ID.get(id).oculto && !silencioso)) await avisarOculto(db, quien, ctx);
  return prog;
}
/* Atajo para los endpoints: evalúa sin frenar ni romper la acción de la persona si algo falla */
export async function revisar(db, quien, ctx = null) { try { await evaluar(db, quien, ctx); } catch (e) { /* un logro nunca debe frenar lo que la persona hizo */ } }
export async function otorgarSeguro(db, quien, id, ctx = null) { try { return await otorgar(db, quien, id, false, ctx); } catch (e) { return false; } }

/* ---------- Lectura ---------- */
/* Lo que devuelve GET /api/logros: los logros de "de" este año. Si "de" es quien pregunta (yo) además se evalúa y se devuelven (una sola vez) los recién desbloqueados. */
export async function leerLogros(db, de, yo) {
  const anio = anioDe(), mio = de === yo;
  const prog = mio ? await evaluar(db, de) : await progreso(db, de, anio);
  const { results } = await db.prepare('SELECT id, creado, avisado FROM logros WHERE quien = ? AND anio = ?').bind(de, anio).all();
  const hechos = new Map(results.map((r) => [r.id, r]));
  const logros = CATALOGO.map((l) => {
    const h = hechos.get(l.id), logrado = !!h;
    /* [v3.8.0] Un logro oculto solo lo ve quien lo desbloqueó: en el perfil de la otra persona sigue tapado aunque ella ya lo tenga (no se filtra nada) */
    if (l.oculto && (!logrado || !mio)) return { id: l.id, oculto: true, logrado: false, icono: 'help', titulo: 'Logro oculto', desc: 'Se revela cuando lo desbloquees' };   // oculto: ni el nombre ni qué hay que hacer
    const meta = metaDe(l);
    const actual = logrado ? meta : Math.min(l.id === 'completista' ? PIDE_COMPLETISTA.filter((x) => hechos.has(x.id)).length : prog[l.id] || 0, meta);
    return { id: l.id, icono: l.icono, titulo: l.titulo, desc: l.desc, oculto: !!l.oculto, barra: !!l.barra, logrado, actual, meta, fecha: logrado ? h.creado : null };
  });
  let nuevos = [];
  if (mio) {
    nuevos = logros.filter((l) => l.logrado && hechos.get(l.id).avisado === 0).sort((a, b) => a.fecha - b.fecha);
    if (nuevos.length) await db.prepare(`UPDATE logros SET avisado = 1 WHERE quien = ? AND anio = ? AND avisado = 0`).bind(de, anio).run();   // se avisa una sola vez (no se repite en otro dispositivo)
  }
  /* [v3.6.0] hechos / total NO cuentan los logros ocultos (ni los desbloqueados ni los que faltan): esa es la cuenta del porcentaje y del aviso */
  const perdida = mio ? await rachaPerdida(db, de).catch(() => null) : null;   // [v3.8.0] solo para quien mira lo suyo
  return { anio, de, racha: await rachaActual(db, de), rachaPerdida: perdida, hechos: logros.filter((l) => l.logrado && !l.oculto).length, total: CUENTAN.length, logros, nuevos };
}
