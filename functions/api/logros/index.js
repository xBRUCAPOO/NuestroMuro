/* ============================================================
   logros/index.js — GET /api/logros?de=M|xB  y  POST /api/logros   [NUEVO v3.5]
   Qué hace:
   - GET: devuelve los logros de este año de la persona pedida ("de"; si no se manda, los de quien tiene la sesión) con su avance, la racha de días
     seguidos entrando y cuántos lleva. Si se piden los propios, también desbloquea lo que ya se cumplió y devuelve en "nuevos" (una sola vez) los
     que se acaban de conseguir, para mostrar el aviso estilo trofeo. Los logros ocultos que todavía no se tienen salen tapados.
   - POST { evento }: avisa algo que solo pasa en el navegador: "tema_claro" (FLASHBANG), "novedades" (abrió el panel), "widgets" (abrió el apartado de Widgets, v4.5.0) o "sorteo" (usó Sortear una idea).
   Para qué sirve: pantalla Logros, contenedor del perfil y aviso de logro desbloqueado.
   ============================================================ */
import { json, bd } from '../../_lib/comun.js';
import { leerLogros, otorgar, EVENTOS_CLIENTE } from '../../_lib/logros.js';

export async function onRequestGet({ request, env, data }) {
  const db = await bd(env), q = new URL(request.url).searchParams.get('de');
  const de = q === 'M' || q === 'xB' ? q : data.quien;
  return json(await leerLogros(db, de, data.quien));
}

export async function onRequestPost({ request, env, data }) {
  let c = {};
  try { c = await request.json(); } catch (e) { return json({ error: 'Datos no válidos.' }, 400); }
  if (!c || typeof c !== 'object') return json({ error: 'Datos no válidos.' }, 400);
  const id = Object.prototype.hasOwnProperty.call(EVENTOS_CLIENTE, c.evento) ? EVENTOS_CLIENTE[c.evento] : null;
  if (!id) return json({ error: 'Evento no válido.' }, 400);
  await otorgar(await bd(env), data.quien, id);
  return json({ ok: true });
}
