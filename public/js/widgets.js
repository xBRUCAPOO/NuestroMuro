/* ============================================================
   widgets.js — Widgets de la portada del muro  [NUEVO v4.4.0]
   Qué hace: tarjetitas "de un vistazo" que se muestran debajo de los accesos rápidos de la portada (saldo de deudas, próxima fecha, listas pendientes,
   idea al azar, última publicación, recuerdo en foto, días juntos y acciones rápidas). En Ajustes → Widgets se elige cuáles se ven y en qué orden.
   Para qué sirve: ver lo importante sin entrar a cada sección. Nota: una PWA no puede poner widgets en la pantalla de inicio del celular (eso solo lo
   permite una app nativa de Android), así que estos widgets viven dentro de la app. Lo elegido se guarda en este dispositivo (una configuración por persona).
   Cómo se conecta: script.js llama a Widgets.iniciar(puente) y avisa cuando cambian las publicaciones, las fechas o la persona (refrescar()).
   Los textos de las tarjetas se actualizan "en el lugar" (no se vuelven a crear) para que no parpadeen ni repitan su animación.
   ============================================================ */
(function () {
  'use strict';

  const MS_DIA = 86400000;
  const NOMBRES = { M: 'Mely', xB: 'Bruu' };
  const aUTC = (f) => Date.UTC(Number(f.slice(0, 4)), Number(f.slice(5, 7)) - 1, Number(f.slice(8, 10)));
  const diasEntre = (a, b) => Math.round((aUTC(b) - aUTC(a)) / MS_DIA);
  const sumarDias = (f, n) => { const d = new Date(aUTC(f) + n * MS_DIA); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`; };
  const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const DIAS_SEM = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  const dinero = (c) => { const n = Math.abs(c) / 100; return '$' + n.toLocaleString('es-AR', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }); };
  const corto = (t, n) => { const s = String(t || '').replace(/[*_~`]|^\s*(>|-|\d+\.)\s+/gm, '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
  const hace = (ts) => {
    const s = Math.max(0, (Date.now() - ts) / 1000);
    if (s < 60) return 'justo ahora'; if (s < 3600) return `hace ${Math.floor(s / 60)} min`; if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
    const d = Math.floor(s / 86400); return d === 1 ? 'ayer' : d < 30 ? `hace ${d} días` : d < 365 ? `hace ${Math.floor(d / 30)} ${Math.floor(d / 30) === 1 ? 'mes' : 'meses'}` : `hace ${Math.floor(d / 365)} ${Math.floor(d / 365) === 1 ? 'año' : 'años'}`;
  };
  /* Años, meses y días entre dos fechas (a ≤ b) para el contador de "días juntos" */
  function tiempoEntre(a, b) {
    let y = Number(b.slice(0, 4)) - Number(a.slice(0, 4)), m = Number(b.slice(5, 7)) - Number(a.slice(5, 7)), d = Number(b.slice(8, 10)) - Number(a.slice(8, 10));
    if (d < 0) { m -= 1; const mesAnt = new Date(Date.UTC(Number(b.slice(0, 4)), Number(b.slice(5, 7)) - 1, 0)).getUTCDate(); d += mesAnt; }
    if (m < 0) { y -= 1; m += 12; }
    return { y, m, d };
  }
  const leerLS = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const guardarLS = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento: queda en memoria */ } };

  function iniciar(M) {
    const { h, $, icono } = M;
    const caja = $('widgetsPortada');
    if (!caja) return null;

    /* =====================================================================================================
       CATÁLOGO: cada widget sabe armarse (armar) y ponerse al día (llenar). "ancho" = ocupa las dos columnas.
       ===================================================================================================== */
    const W = { quien: '', cfg: null, nodos: new Map(), saldo: null, ideas: null, ideaId: null, fotoId: null, pidiendo: { saldo: 0, ideas: 0 } };
    const tarjeta = (id, ic, titulo, clase, onclick) => {
      const el = h('button', { class: `wg-card wg-card--${id}${clase ? ' ' + clase : ''}`, type: 'button', 'data-wg': id, onclick },
        h('span', { class: 'wg-card__cab' }, icono(ic), h('span', { class: 'wg-card__titulo', text: titulo })));
      return el;
    };
    const campo = (el, clase) => el.querySelector('.' + clase);
    /* Escribe el texto de un campo; si es el número grande y es largo (ej.: $601.998,50) se pasa a una letra más chica para que no se parta en dos renglones */
    const ponerTexto = (el, clase, t) => {
      const n = campo(el, clase); if (!n) return;
      if (n.textContent !== t) n.textContent = t;
      if (clase === 'wg-card__grande') n.dataset.largo = t.length > 11 ? '2' : t.length > 8 ? '1' : '0';
    };

    const CATALOGO = {
      acciones: {
        icono: 'bolt', nombre: 'Acciones rápidas', desc: 'Botones para crear una nota, lista, foto, plan, deuda, idea o fecha sin buscar el "+".', ancho: true,
        armar() {
          const bt = (ic, txt, fn) => h('button', { class: 'wg-accion', type: 'button', onclick: fn }, icono(ic), h('span', { text: txt }));
          const el = h('div', { class: 'wg-card wg-card--acciones wg-card--ancho', 'data-wg': 'acciones' },
            h('span', { class: 'wg-card__cab' }, icono('bolt'), h('span', { class: 'wg-card__titulo', text: 'Acciones rápidas' })),
            h('div', { class: 'wg-acciones' },
              bt('sticky_note_2', 'Nota', () => M.nuevaPublicacion('nota')), bt('checklist', 'Lista', () => M.nuevaPublicacion('lista')),
              bt('photo_camera', 'Foto', () => M.nuevaPublicacion('foto')), bt('event', 'Plan', () => M.nuevaPublicacion('plan')),
              bt('payments', 'Deuda', () => M.nuevaDeuda()), bt('lightbulb', 'Idea', () => M.nuevaIdea()),
              bt('calendar_add_on', 'Fecha', () => M.nuevaFecha()), bt('ballot', 'Encuesta', () => M.nuevaPublicacion('encuesta'))));
          return el;
        },
        llenar() { /* es fijo */ },
      },
      saldo: {
        icono: 'payments', nombre: 'Saldo de deudas', desc: 'Quién le debe a quién y cuánto, según la sección Deudas.',
        armar() { const el = tarjeta('saldo', 'payments', 'Deudas', '', () => M.ir('deudas')); el.append(h('strong', { class: 'wg-card__grande' }), h('span', { class: 'wg-card__sub' })); return el; },
        llenar(el) {
          const s = W.saldo, q = M.yo();
          if (s == null) { ponerTexto(el, 'wg-card__grande', '…'); ponerTexto(el, 'wg-card__sub', 'Cargando'); return; }
          if (s === 0) { ponerTexto(el, 'wg-card__grande', 'A mano'); ponerTexto(el, 'wg-card__sub', 'Nadie debe nada'); el.style.removeProperty('--c'); return; }
          const debe = s > 0 ? 'M' : 'xB', cobra = s > 0 ? 'xB' : 'M';
          ponerTexto(el, 'wg-card__grande', dinero(s));
          ponerTexto(el, 'wg-card__sub', debe === q ? `Le debes a ${NOMBRES[cobra]}` : cobra === q ? `${NOMBRES[debe]} te debe` : `${NOMBRES[debe]} le debe a ${NOMBRES[cobra]}`);
          el.style.setProperty('--c', debe === 'M' ? 'var(--color-m-vivo)' : 'var(--color-xb)');
        },
      },
      proxima: {
        icono: 'event_upcoming', nombre: 'Próxima fecha importante', desc: 'La fecha del calendario que viene primero, con cuántos días faltan.',
        armar() { const el = tarjeta('proxima', 'event_upcoming', 'Próxima fecha', '', () => { const f = el._f; if (f) M.abrirDiaCalendario(f); else M.ir('calendario'); }); el.append(h('strong', { class: 'wg-card__grande' }), h('span', { class: 'wg-card__sub' })); return el; },
        llenar(el) {
          const cal = M.cal(), hoy = M.hoy();
          if (!cal || !cal.listo()) { ponerTexto(el, 'wg-card__grande', '…'); ponerTexto(el, 'wg-card__sub', 'Cargando'); return; }
          const fer = cal.feriadosVisibles();
          let hallada = null;
          for (let i = 0; i <= 400 && !hallada; i++) { const f = sumarDias(hoy, i), lista = cal.diasEn(f, null, fer); if (lista.length) hallada = { f, lista, i }; }
          el._f = hallada ? hallada.f : null;
          if (!hallada) { ponerTexto(el, 'wg-card__grande', 'Nada cerca'); ponerTexto(el, 'wg-card__sub', 'Agrega una fecha en el calendario'); el.style.removeProperty('--c'); return; }
          const { f, lista, i } = hallada, d = lista[0], dt = new Date(aUTC(f));
          ponerTexto(el, 'wg-card__grande', i === 0 ? '¡Hoy!' : i === 1 ? 'Mañana' : `${i} días`);
          ponerTexto(el, 'wg-card__sub', `${corto(d.nombre, 26)}${lista.length > 1 ? ` y ${lista.length - 1} más` : ''} · ${DIAS_SEM[dt.getUTCDay()]} ${dt.getUTCDate()} ${MESES_CORTOS[dt.getUTCMonth()]}`);
          el.style.setProperty('--c', cal.color(d));
        },
      },
      pendientes: {
        icono: 'checklist', nombre: 'Pendientes de las listas', desc: 'Cuántos elementos de las listas siguen sin marcar; al tocarlo va a la lista con más pendientes.',
        armar() { const el = tarjeta('pendientes', 'checklist', 'Por hacer', '', () => { if (el._id) M.irAPost(el._id); }); el.append(h('strong', { class: 'wg-card__grande' }), h('span', { class: 'wg-card__sub' })); return el; },
        llenar(el) {
          let total = 0, listas = 0, mejor = null, mejorN = 0;
          for (const p of M.posts()) {
            if (p.tipo !== 'lista') continue;
            const n = ((p.datos && p.datos.items) || []).filter((i) => !i.hecho).length;
            if (n) { total += n; listas++; if (n > mejorN) { mejorN = n; mejor = p; } }
          }
          el._id = mejor ? mejor.id : null; el.disabled = !mejor;
          ponerTexto(el, 'wg-card__grande', total ? String(total) : '¡Todo!');
          ponerTexto(el, 'wg-card__sub', total ? `en ${plural(listas, 'lista', 'listas')}` : 'No queda nada pendiente');
        },
      },
      idea: {
        icono: 'lightbulb', nombre: 'Idea al azar', desc: 'Una de las ideas pendientes de "¿Qué hacemos hoy?", con un botón para ver otra.', ancho: true,
        armar() {
          const el = tarjeta('idea', 'lightbulb', 'Una idea para hoy', 'wg-card--ancho', () => M.ir('ideas'));
          const otra = h('span', { class: 'wg-otra', role: 'button', tabindex: '0', 'aria-label': 'Ver otra idea', onclick: (e) => { e.stopPropagation(); otraIdea(); }, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); otraIdea(); } } }, icono('shuffle'));
          el.firstElementChild.append(otra);
          el.append(h('span', { class: 'wg-card__texto' }), h('span', { class: 'wg-card__sub' }));
          return el;
        },
        llenar(el) {
          const pend = (W.ideas || []).filter((i) => !i.hecha);
          if (W.ideas == null) { ponerTexto(el, 'wg-card__texto', '…'); ponerTexto(el, 'wg-card__sub', 'Cargando'); return; }
          let x = pend.find((i) => i.id === W.ideaId);
          if (!x && pend.length) { x = pend[Math.floor(Math.random() * pend.length)]; W.ideaId = x.id; }
          el.querySelector('.wg-otra').hidden = pend.length < 2;
          if (!x) { ponerTexto(el, 'wg-card__texto', 'No hay ideas pendientes'); ponerTexto(el, 'wg-card__sub', 'Toca para sumar una'); return; }
          ponerTexto(el, 'wg-card__texto', corto(x.texto, 110)); ponerTexto(el, 'wg-card__sub', `Idea de ${NOMBRES[x.autor] || x.autor} · ${plural(pend.length, 'pendiente', 'pendientes')}`);
        },
      },
      ultimo: {
        icono: 'schedule', nombre: 'Última publicación', desc: 'Lo más nuevo del muro: quién lo subió, de qué tipo y hace cuánto. Al tocarlo te lleva ahí.', ancho: true,
        armar() { const el = tarjeta('ultimo', 'schedule', 'Lo último del muro', 'wg-card--ancho', () => { if (el._id) M.irAPost(el._id); }); el.append(h('span', { class: 'wg-card__texto' }), h('span', { class: 'wg-card__sub' })); return el; },
        llenar(el) {
          const lista = M.posts(); let p = null;
          for (const x of lista) if (!p || x.creado > p.creado) p = x;
          el._id = p ? p.id : null; el.disabled = !p;
          if (!p) { ponerTexto(el, 'wg-card__texto', 'Todavía no hay publicaciones'); ponerTexto(el, 'wg-card__sub', ''); return; }
          const t = M.tipos[p.tipo] || { nombre: 'Publicación', icono: 'article' };
          const ic = el.querySelector('.wg-card__cab .material-symbols-rounded'); if (ic && ic.textContent !== t.icono) ic.textContent = t.icono;
          el.style.setProperty('--c', p.autor === 'M' ? 'var(--color-m-vivo)' : 'var(--color-xb)');
          ponerTexto(el, 'wg-card__texto', corto(p.titulo || p.texto || t.nombre, 90));
          ponerTexto(el, 'wg-card__sub', `${NOMBRES[p.autor] || p.autor} · ${t.nombre} · ${hace(p.creado)}`);
        },
      },
      foto: {
        icono: 'photo_camera', nombre: 'Recuerdo en foto', desc: 'Una foto del muro elegida al azar, con un botón para ver otra.',
        armar() {
          const el = tarjeta('foto', 'photo_camera', 'Recuerdo', '', () => { if (el._id) M.irAPost(el._id); });
          const otra = h('span', { class: 'wg-otra', role: 'button', tabindex: '0', 'aria-label': 'Ver otra foto', onclick: (e) => { e.stopPropagation(); otraFoto(); }, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); otraFoto(); } } }, icono('shuffle'));
          el.firstElementChild.append(otra);
          el.append(h('img', { class: 'wg-card__foto', alt: '', decoding: 'async', loading: 'lazy' }), h('span', { class: 'wg-card__pie' }));
          return el;
        },
        llenar(el) {
          const fotos = M.posts().filter((p) => p.tipo === 'foto');
          let p = fotos.find((x) => x.id === W.fotoId);
          if (!p && fotos.length) { p = fotos[Math.floor(Math.random() * fotos.length)]; W.fotoId = p.id; }
          el._id = p ? p.id : null; el.disabled = !p; el.classList.toggle('wg-card--sinfoto', !p);
          el.querySelector('.wg-otra').hidden = fotos.length < 2;
          const img = campo(el, 'wg-card__foto');
          if (!p) { img.removeAttribute('src'); ponerTexto(el, 'wg-card__pie', 'Todavía no hay fotos'); return; }
          const src = M.srcFoto(p); if (img.getAttribute('src') !== src) img.src = src;
          ponerTexto(el, 'wg-card__pie', corto(p.titulo || p.texto || `Foto de ${NOMBRES[p.autor] || p.autor}`, 40));
        },
      },
      juntos: {
        icono: 'favorite', nombre: 'Días juntos', desc: 'Un contador desde el día que ustedes elijan (se elige acá abajo).',
        armar() { const el = tarjeta('juntos', 'favorite', 'Juntos', '', () => elegirJuntos()); el.append(h('strong', { class: 'wg-card__grande' }), h('span', { class: 'wg-card__sub' })); return el; },
        llenar(el) {
          const f = W.cfg.juntos, hoy = M.hoy();
          if (!f) { ponerTexto(el, 'wg-card__grande', 'Elige el día'); ponerTexto(el, 'wg-card__sub', 'Toca para empezar a contar'); return; }
          const n = diasEntre(f, hoy);
          if (n < 0) { ponerTexto(el, 'wg-card__grande', `${-n} días`); ponerTexto(el, 'wg-card__sub', 'Faltan para empezar'); return; }
          const t = tiempoEntre(f, hoy), partes = [];
          if (t.y) partes.push(plural(t.y, 'año', 'años')); if (t.m) partes.push(plural(t.m, 'mes', 'meses')); if (t.d || !partes.length) partes.push(plural(t.d, 'día', 'días'));
          ponerTexto(el, 'wg-card__grande', n === 1 ? '1 día' : `${n.toLocaleString('es-AR')} días`);
          ponerTexto(el, 'wg-card__sub', partes.length > 1 ? partes.slice(0, -1).join(', ') + ' y ' + partes[partes.length - 1] : partes[0]);
        },
      },
    };
    const IDS = Object.keys(CATALOGO);

    /* =====================================================================================================
       CONFIGURACIÓN (se guarda en este dispositivo, una por persona): cuáles están activos, en qué orden y el día de "juntos"
       ===================================================================================================== */
    const clave = (q) => `muro_widgets_${q}`;
    function leerCfg(q) {
      let c = {}; try { c = JSON.parse(leerLS(clave(q)) || '{}') || {}; } catch (e) { c = {}; }
      const orden = (Array.isArray(c.orden) ? c.orden : []).filter((id, i, a) => IDS.includes(id) && a.indexOf(id) === i);
      IDS.forEach((id) => { if (!orden.includes(id)) orden.push(id); });
      return { on: (Array.isArray(c.on) ? c.on : []).filter((id) => IDS.includes(id)), orden, juntos: /^\d{4}-\d{2}-\d{2}$/.test(c.juntos || '') ? c.juntos : '' };
    }
    const guardarCfg = () => guardarLS(clave(W.quien), JSON.stringify(W.cfg));
    function asegurarPersona() {
      const q = M.yo();
      if (!q) { caja.hidden = true; return false; }
      if (W.quien !== q) { W.quien = q; W.cfg = leerCfg(q); W.nodos.clear(); caja.replaceChildren(); W.saldo = null; W.ideas = null; W.ideaId = null; W.fotoId = null; W.pidiendo = { saldo: 0, ideas: 0 }; }
      return true;
    }

    /* =====================================================================================================
       DATOS QUE VIENEN DEL SERVIDOR (saldo e ideas): se piden como mucho una vez por minuto y solo si ese widget está activo
       ===================================================================================================== */
    async function pedir(que) {
      if (Date.now() - W.pidiendo[que] < 45000) return; W.pidiendo[que] = Date.now();
      try {
        if (que === 'saldo') { const r = await M.api('/deudas'); W.saldo = typeof r.saldo === 'number' ? r.saldo : 0; }
        else { const r = await M.api('/ideas'); W.ideas = r.ideas || []; }
        llenarUno(que === 'saldo' ? 'saldo' : 'idea');
      } catch (e) { W.pidiendo[que] = 0; /* sin conexión: se reintenta en el próximo refresco */ }
    }
    function llenarUno(id) { const el = W.nodos.get(id); if (el) CATALOGO[id].llenar(el); }
    function otraIdea() {
      const pend = (W.ideas || []).filter((i) => !i.hecha && i.id !== W.ideaId); if (!pend.length) return;
      W.ideaId = pend[Math.floor(Math.random() * pend.length)].id; llenarUno('idea');
      const el = W.nodos.get('idea'); if (el) { const t = campo(el, 'wg-card__texto'); t.classList.remove('wg-cambio'); void t.offsetWidth; t.classList.add('wg-cambio'); }
    }
    function otraFoto() {
      const fotos = M.posts().filter((p) => p.tipo === 'foto' && p.id !== W.fotoId); if (!fotos.length) return;
      W.fotoId = fotos[Math.floor(Math.random() * fotos.length)].id; llenarUno('foto');
      const el = W.nodos.get('foto'); if (el) { const t = campo(el, 'wg-card__foto'); t.classList.remove('wg-cambio'); void t.offsetWidth; t.classList.add('wg-cambio'); }
    }
    async function elegirJuntos() {
      if (!M.selectores) return;
      const v = await M.selectores.fecha({ valor: W.cfg.juntos || M.hoy(), titulo: 'Día en que empezaron', opcional: true, min: '1900-01-01', max: sumarDias(M.hoy(), 3650) });
      if (v === undefined) return;
      W.cfg.juntos = v; guardarCfg(); refrescar(); pintarFilaJuntos();
    }

    /* =====================================================================================================
       PORTADA: crea / quita / ordena las tarjetas y las pone al día
       ===================================================================================================== */
    function refrescar() {
      if (!asegurarPersona()) return;
      const activos = W.cfg.orden.filter((id) => W.cfg.on.includes(id));
      caja.hidden = !activos.length;
      const estado = $('widgetsEstado'), txtEstado = activos.length ? plural(activos.length, 'activo', 'activos') : 'Ninguno activo (toca para elegir)';   // resumen debajo de "Widgets" en Ajustes
      if (estado && estado.textContent !== txtEstado) estado.textContent = txtEstado;
      W.nodos.forEach((el, id) => { if (!activos.includes(id)) { el.remove(); W.nodos.delete(id); } });
      activos.forEach((id, i) => {
        let el = W.nodos.get(id);
        if (!el) {
          el = CATALOGO[id].armar(); W.nodos.set(id, el); el.style.setProperty('--i', String(i));
          if (CATALOGO[id].ancho) el.classList.add('wg-card--ancho');
          el.classList.add('wg-entra'); el.addEventListener('animationend', (e) => { if (e.target === el) el.classList.remove('wg-entra'); });
        }
        if (caja.children[i] !== el) caja.insertBefore(el, caja.children[i] || null);
        CATALOGO[id].llenar(el);
      });
      /* Una tarjeta de media columna que queda sola en su fila (porque sigue una ancha o es la última) se estira a todo el ancho para no dejar un hueco */
      let sola = null;
      activos.forEach((id) => {
        const el = W.nodos.get(id); el.classList.remove('wg-card--sola');
        if (CATALOGO[id].ancho) { if (sola) sola.classList.add('wg-card--sola'); sola = null; } else sola = sola ? null : el;
      });
      if (sola) sola.classList.add('wg-card--sola');
      if (activos.includes('saldo')) pedir('saldo');
      if (activos.includes('idea')) pedir('ideas');
    }
    let temporizador = 0;
    /* Pedido desde fuera (cambió algo): se junta todo en un solo repintado */
    function alCambiar() { clearTimeout(temporizador); temporizador = setTimeout(refrescar, 120); }
    setInterval(() => { if (document.visibilityState === 'visible') refrescar(); }, 60000);   // los "hace cuánto" y el cambio de día se mantienen al día
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refrescar(); });

    /* =====================================================================================================
       PANEL DE AJUSTES → WIDGETS (ventana propia): interruptor y flechas para ordenar de cada widget
       ===================================================================================================== */
    const modal = $('modalWidgets'), lista = $('wgLista');
    let filaJuntosBtn = null;
    const fechaLinda = (f) => { if (!f) return 'Elegir el día'; const [a, m, d] = f.split('-').map(Number); return `${d} ${MESES_CORTOS[m - 1]} ${a}`; };
    /* [v4.4.0] ARREGLO: antes se escribía el texto en el PRIMER span (el del icono) y se veía "Elegir el día" gigante; ahora se escribe en el span de texto */
    function pintarFilaJuntos() { if (filaJuntosBtn) filaJuntosBtn.querySelector('span:not(.material-symbols-rounded)').textContent = fechaLinda(W.cfg && W.cfg.juntos); }
    function fila(id, i) {
      const c = CATALOGO[id], on = W.cfg.on.includes(id);
      const sw = h('button', { class: 'interruptor', type: 'button', role: 'switch', 'aria-checked': String(on), 'aria-label': c.nombre, onclick: () => alternar(id, sw) },
        h('span', { class: 'interruptor__riel' }, h('span', { class: 'interruptor__bola' })));
      const sube = h('button', { class: 'btn-icono wg-mover', type: 'button', 'aria-label': `Subir ${c.nombre}`, onclick: () => mover(id, -1) }, icono('arrow_upward'));
      const baja = h('button', { class: 'btn-icono wg-mover', type: 'button', 'aria-label': `Bajar ${c.nombre}`, onclick: () => mover(id, 1) }, icono('arrow_downward'));
      const textos = h('div', { class: 'wg-fila__textos' }, h('strong', { text: c.nombre }), h('small', { text: c.desc }));
      if (id === 'juntos') {
        filaJuntosBtn = h('button', { class: 'btn btn--fantasma wg-fila__fecha', type: 'button', onclick: () => elegirJuntos() }, icono('calendar_month'), h('span', { text: fechaLinda(W.cfg.juntos) }));
        textos.append(filaJuntosBtn);
      }
      return h('div', { class: 'wg-fila' + (on ? ' wg-fila--on' : ''), 'data-id': id, style: `--i:${i}` },
        h('span', { class: 'wg-fila__icono' }, icono(c.icono)), textos, h('div', { class: 'wg-fila__mandos' }, h('div', { class: 'wg-fila__flechas' }, sube, baja), sw));
    }
    function marcarExtremos() {
      const filas = [...lista.children];
      filas.forEach((f, i) => { const [s, b] = f.querySelectorAll('.wg-mover'); s.disabled = i === 0; b.disabled = i === filas.length - 1; });
    }
    function alternar(id, sw) {
      const on = !W.cfg.on.includes(id);
      W.cfg.on = on ? [...W.cfg.on, id] : W.cfg.on.filter((x) => x !== id);
      sw.setAttribute('aria-checked', String(on)); sw.closest('.wg-fila').classList.toggle('wg-fila--on', on);
      guardarCfg(); refrescar();
    }
    /* Mueve una fila con una animación suave (FLIP: se mide dónde estaba, se reordena y se desliza desde ahí) */
    function mover(id, dir) {
      const k = W.cfg.orden.indexOf(id), j = k + dir; if (k < 0 || j < 0 || j >= W.cfg.orden.length) return;
      const filas = new Map([...lista.children].map((f) => [f.dataset.id, f])), antes = new Map();
      if (M.anim() !== 'ninguna') filas.forEach((f, fid) => antes.set(fid, f.getBoundingClientRect().top));
      [W.cfg.orden[k], W.cfg.orden[j]] = [W.cfg.orden[j], W.cfg.orden[k]];
      W.cfg.orden.forEach((fid) => lista.append(filas.get(fid)));
      marcarExtremos(); guardarCfg(); refrescar();
      if (antes.size && lista.animate) filas.forEach((f, fid) => { const dy = antes.get(fid) - f.getBoundingClientRect().top; if (dy) f.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: M.anim() === 'completas' ? 320 : 160, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
    }
    function abrirPanel() {
      if (!asegurarPersona()) return;
      lista.replaceChildren(...W.cfg.orden.map(fila)); marcarExtremos(); pintarFilaJuntos();
      M.abrirModal(modal);
    }
    modal.querySelectorAll('[data-cerrar]').forEach((b) => b.addEventListener('click', () => M.cerrarModal(modal)));
    modal.addEventListener('mousedown', (e) => { if (e.target === modal) M.cerrarModal(modal); });

    return { refrescar: alCambiar, abrirPanel, ahora: refrescar };
  }

  window.Widgets = { iniciar };
})();
