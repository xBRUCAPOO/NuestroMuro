/* ============================================================================================================
   NUESTRO MURO — faq.js (NUEVO v4.6.0)
   Qué hace: arma la ventana "Ajustes → Preguntas frecuentes": buscador, fichas de secciones, preguntas desplegables y botones "Ir a…".
   Para qué sirve: que cualquiera de los dos encuentre en segundos cómo se usa cada cosa de la app, con instrucciones paso a paso.
   De dónde sale el texto: js/faq-datos.js (window.FAQ_DATOS). Este archivo no tiene contenido, solo dibuja y busca.
   Cómo busca: ignora mayúsculas y tildes ("camara" encuentra "cámara"), acepta plurales ("fotos" encuentra "foto"), exige que estén TODAS las palabras escritas
   (en la pregunta, en la respuesta o en las palabras clave) y ordena primero las preguntas que tienen las palabras en el título.
   Cómo se conecta (script.js):  const faq = window.Faq.iniciar({ h, $, icono, abrirModal, cerrarModal, ir });  →  faq.abrir()
   ============================================================================================================ */
(function () {
  'use strict';

  /* ---------- Texto sin mayúsculas ni tildes, y mapa para marcar en el texto original ----------
     normalizar(): "Cámara" → "camara".
     conMapa(): devuelve el texto normalizado y, por cada letra normalizada, en qué posición del texto ORIGINAL estaba (así se puede subrayar lo encontrado sin perder las tildes). */
  const normalizar = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function conMapa(texto) {
    let n = '';
    const mapa = [];
    for (let i = 0; i < texto.length; i++) {
      const parte = normalizar(texto[i]);
      for (let j = 0; j < parte.length; j++) { n += parte[j]; mapa.push(i); }
    }
    return { n, mapa };
  }

  /* Busca una palabra en un texto ya normalizado, pero solo donde EMPIEZA una palabra: "pago" encuentra "pago" y "pagos" pero no "apago" ni "guardar" para "dar".
     Devuelve la posición o -1. Sirve para que el buscador no traiga resultados raros por letras sueltas en medio de otra palabra. */
  function hallar(n, v, desde) {
    let k = n.indexOf(v, desde);
    while (k > 0 && /[a-z0-9]/.test(n[k - 1])) k = n.indexOf(v, k + 1);
    return k;
  }

  /* Variantes de una palabra buscada: la misma y, si termina en "s" / "es", la forma singular ("fotos" → "foto", "notificaciones" → "notificacion") */
  function variantes(tok) {
    const v = [tok];
    if (tok.length > 3 && tok.endsWith('es')) v.push(tok.slice(0, -2));
    if (tok.length > 3 && tok.endsWith('s')) v.push(tok.slice(0, -1));
    return v;
  }

  /* ---------- Texto con marcas: **negrita**, `código` y [[icono]] ----------
     Devuelve una lista de pedazos {tipo, valor}. Es lo único "especial" que acepta el texto de js/faq-datos.js. */
  const RE_MARCAS = /(\*\*[^*]+?\*\*|`` .+? ``|`[^`]+`|\[\[[a-z0-9_]+\]\])/g;
  function trocear(texto) {
    const out = [];
    let ult = 0, m;
    RE_MARCAS.lastIndex = 0;
    while ((m = RE_MARCAS.exec(texto))) {
      if (m.index > ult) out.push({ tipo: 'txt', valor: texto.slice(ult, m.index) });
      const t = m[0];
      if (t.startsWith('**')) out.push({ tipo: 'b', valor: t.slice(2, -2) });
      else if (t.startsWith('``')) out.push({ tipo: 'code', valor: t.slice(3, -3) });
      else if (t.startsWith('`')) out.push({ tipo: 'code', valor: t.slice(1, -1) });
      else out.push({ tipo: 'ico', valor: t.slice(2, -2) });
      ult = m.index + t.length;
    }
    if (ult < texto.length) out.push({ tipo: 'txt', valor: texto.slice(ult) });
    return out;
  }
  /* El mismo texto pero sin marcas (para buscar dentro de él) */
  const sinMarcas = (texto) => trocear(texto).map((p) => (p.tipo === 'ico' ? '' : p.valor)).join('');

  /* Todo el texto de una respuesta en una sola línea (para el buscador) */
  function textoDeRespuesta(bloques) {
    const partes = [];
    (bloques || []).forEach((b) => {
      if (typeof b === 'string') partes.push(sinMarcas(b));
      else if (b.pasos) b.pasos.forEach((x) => partes.push(sinMarcas(x)));
      else if (b.lista) b.lista.forEach((x) => partes.push(sinMarcas(x)));
      else if (b.tip) partes.push(sinMarcas(b.tip));
      else if (b.aviso) partes.push(sinMarcas(b.aviso));
    });
    return partes.join(' ');
  }

  function iniciar(P) {
    const { h, $, icono } = P;
    const DATOS = window.FAQ_DATOS;
    const modal = $('modalFaq');
    if (!DATOS || !modal) return null;
    const CATS = DATOS.CATEGORIAS;
    const catPorId = new Map(CATS.map((c) => [c.id, c]));

    /* Cada pregunta con su texto ya normalizado: así buscar no repite el trabajo en cada letra que se escribe */
    const PREG = DATOS.PREGUNTAS.map((p, i) => {
      const cat = catPorId.get(p.c);
      return {
        i, p, cat,
        nq: normalizar(p.q),
        nk: normalizar((p.k || '') + ' ' + (cat ? cat.nombre : '')),
        na: normalizar(textoDeRespuesta(p.a)),
      };
    });

    const estado = { q: '', cat: 'todas', abiertas: new Set() };   // abiertas: las preguntas desplegadas (se recuerdan aunque cambie la búsqueda)
    const SUGERENCIAS = ['foto', 'deuda', 'aviso', 'calendario', 'racha', 'formato', 'plan', 'instalar'];   // búsquedas de ejemplo cuando el buscador está vacío

    /* ---------- Estructura fija de la ventana (el contenido de las preguntas se arma abajo) ---------- */
    const campo = $('faqBusca'), btnLimpiar = $('faqLimpiar'), fichas = $('faqFichas'), cuenta = $('faqCuenta'), lista = $('faqLista'), sugs = $('faqSugerencias');

    /* ---------- Búsqueda ----------
       Devuelve las preguntas que cumplen (con su puntaje) según el texto escrito y la sección elegida.
       Puntaje: por cada palabra, 10 si está en la pregunta, 4 si está en las palabras clave, 1 si solo está en la respuesta; y +20 si la frase completa está en la pregunta. */
    function tokensDe(q) { return normalizar(q).split(/\s+/).filter(Boolean); }
    function buscar(q, cat) {
      const toks = tokensDe(q);
      const base = PREG.filter((x) => cat === 'todas' || x.p.c === cat);
      if (!toks.length) return base.map((x) => ({ x, pts: 0 }));
      const frase = normalizar(q).trim();
      const res = [];
      base.forEach((x) => {
        let pts = 0, ok = true;
        for (const t of toks) {
          const vs = variantes(t);
          let mejor = 0;
          for (const v of vs) {
            if (hallar(x.nq, v, 0) >= 0) mejor = Math.max(mejor, 10);
            else if (hallar(x.nk, v, 0) >= 0) mejor = Math.max(mejor, 4);
            else if (hallar(x.na, v, 0) >= 0) mejor = Math.max(mejor, 1);
          }
          if (!mejor) { ok = false; break; }
          pts += mejor;
        }
        if (!ok) return;
        if (toks.length > 1 && x.nq.includes(frase)) pts += 20;
        res.push({ x, pts });
      });
      res.sort((a, b) => b.pts - a.pts || a.x.i - b.x.i);
      return res;
    }

    /* ---------- Marcar lo encontrado ----------
       Parte un texto en pedazos y envuelve en <mark> los que coinciden con alguna de las palabras buscadas (sin perder las tildes del original). */
    function marcar(texto, toks) {
      if (!toks.length) return [texto];
      const { n, mapa } = conMapa(texto);
      const trozos = [];
      toks.forEach((t) => variantes(t).forEach((v) => {
        let desde = 0, k;
        while ((k = hallar(n, v, desde)) >= 0) { trozos.push([mapa[k], mapa[k + v.length - 1] + 1]); desde = k + v.length; }
      }));
      if (!trozos.length) return [texto];
      trozos.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
      const unidos = [];                                            // se juntan los que se pisan
      trozos.forEach((r) => {
        const u = unidos[unidos.length - 1];
        if (u && r[0] <= u[1]) u[1] = Math.max(u[1], r[1]); else unidos.push([r[0], r[1]]);
      });
      const out = [];
      let ult = 0;
      unidos.forEach(([a, b]) => {
        if (a > ult) out.push(texto.slice(ult, a));
        out.push(h('mark', { class: 'faq-marca', text: texto.slice(a, b) }));
        ult = b;
      });
      if (ult < texto.length) out.push(texto.slice(ult));
      return out;
    }

    /* Una frase con sus marcas (negrita, código, iconos) y con lo buscado resaltado */
    function frase(texto, toks) {
      return trocear(texto).map((pz) => {
        if (pz.tipo === 'ico') return h('span', { class: 'material-symbols-rounded faq-ico', text: pz.valor, 'aria-hidden': 'true' });
        if (pz.tipo === 'b') return h('strong', null, ...marcar(pz.valor, toks));
        if (pz.tipo === 'code') return h('code', { class: 'faq-codigo' }, ...marcar(pz.valor, toks));
        return h('span', null, ...marcar(pz.valor, toks));
      });
    }

    /* El cuerpo de una respuesta: párrafos, pasos numerados, viñetas, consejos y avisos */
    function cuerpo(p, toks) {
      const out = [];
      p.a.forEach((b) => {
        if (typeof b === 'string') out.push(h('p', { class: 'faq-p' }, ...frase(b, toks)));
        else if (b.pasos) out.push(h('ol', { class: 'faq-pasos' }, ...b.pasos.map((s) => h('li', null, ...frase(s, toks)))));
        else if (b.lista) out.push(h('ul', { class: 'faq-vinetas' }, ...b.lista.map((s) => h('li', null, ...frase(s, toks)))));
        else if (b.tip) out.push(h('div', { class: 'faq-caja faq-caja--tip' }, icono('lightbulb'), h('div', null, ...frase(b.tip, toks))));
        else if (b.aviso) out.push(h('div', { class: 'faq-caja faq-caja--aviso' }, icono('warning'), h('div', null, ...frase(b.aviso, toks))));
      });
      if (p.ir) {
        out.push(h('button', { class: 'btn btn--fantasma faq-ir', type: 'button', onclick: () => irA(p.ir[0]) },
          icono('arrow_forward'), p.ir[1]));
      }
      return out;
    }

    /* Botón "Ir a…": cierra la ventana y lleva a esa parte de la app */
    function irA(destino) { P.cerrarModal(modal); P.ir(destino); }

    /* Una pregunta desplegable. Se despliega con el botón de arriba; el cuerpo se arma recién la primera vez que se abre (así abrir la ventana es instantáneo) */
    function item(r, toks, conSeccion, abrirYa) {
      const { x } = r, p = x.p;
      const abierta = abrirYa || estado.abiertas.has(x.i);
      const idCuerpo = 'faq-r-' + x.i;
      const cab = h('button', { class: 'faq-item__cab', type: 'button', 'aria-expanded': abierta ? 'true' : 'false', 'aria-controls': idCuerpo },
        h('span', { class: 'faq-item__texto' },
          h('span', { class: 'faq-item__pregunta' }, ...marcar(p.q, toks)),
          conSeccion && x.cat ? h('span', { class: 'faq-item__seccion' }, icono(x.cat.icono), x.cat.nombre) : null),
        icono('expand_more'));
      const interior = h('div', { class: 'faq-item__interior' });
      const cuerpoEl = h('div', { class: 'faq-item__cuerpo', id: idCuerpo, role: 'region' }, interior);
      const el = h('div', { class: 'faq-item' + (abierta ? ' faq-item--abierta' : '') }, cab, cuerpoEl);
      let armado = false;
      const armar = () => { if (armado) return; armado = true; interior.replaceChildren(...cuerpo(p, toks)); };
      if (abierta) armar();
      cab.addEventListener('click', () => {
        const abrir = !el.classList.contains('faq-item--abierta');
        if (abrir) armar();
        el.classList.toggle('faq-item--abierta', abrir);
        cab.setAttribute('aria-expanded', String(abrir));
        if (abrir) estado.abiertas.add(x.i); else estado.abiertas.delete(x.i);
        if (abrir) requestAnimationFrame(() => asomar(el));
      });
      return el;
    }

    /* Al desplegar una pregunta, si queda cortada abajo, la lista se desliza lo justo para que se vea */
    function asomar(el) {
      const caja = lista.getBoundingClientRect(), r = el.getBoundingClientRect();
      if (r.bottom > caja.bottom) lista.scrollBy({ top: Math.min(r.bottom - caja.bottom + 12, r.top - caja.top - 8), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }

    /* ---------- Dibujar ---------- */
    function pintarFichas(conteo, hayBusqueda) {
      fichas.replaceChildren(
        ...[{ id: 'todas', icono: 'apps', nombre: 'Todas' }, ...CATS].map((c) => {
          const n = conteo.get(c.id) || 0;
          const activa = estado.cat === c.id;
          const sinNada = hayBusqueda && !n && !activa;       // con una búsqueda escrita, las secciones sin resultados se apagan
          return h('button', {
            class: 'chip faq-ficha' + (activa ? ' chip--activo' : '') + (sinNada ? ' faq-ficha--vacia' : ''), type: 'button', 'aria-pressed': String(activa), disabled: sinNada,
            onclick: () => { estado.cat = c.id; pintar(); lista.scrollTop = 0; },
          }, icono(c.icono), c.nombre, hayBusqueda && n ? h('span', { class: 'faq-ficha__n', text: String(n) }) : null);
        }));
      const act = fichas.querySelector('.chip--activo');                    // la ficha elegida siempre queda a la vista en la fila deslizable
      if (act && fichas.scrollWidth > fichas.clientWidth) {
        const a = act.offsetLeft - fichas.clientWidth / 2 + act.offsetWidth / 2;
        fichas.scrollTo({ left: Math.max(0, a), behavior: 'auto' });
      }
    }

    function pintar() {
      const q = estado.q.trim();
      const toks = tokensDe(q);
      const todos = buscar(q, 'todas');                                    // para contar por sección sin importar la ficha elegida
      const conteo = new Map();
      todos.forEach((r) => conteo.set(r.x.p.c, (conteo.get(r.x.p.c) || 0) + 1));
      conteo.set('todas', todos.length);
      pintarFichas(conteo, !!toks.length);
      const res = toks.length ? buscar(q, estado.cat) : todos.filter((r) => estado.cat === 'todas' || r.x.p.c === estado.cat);
      btnLimpiar.hidden = !estado.q;
      sugs.hidden = !!toks.length;

      /* Contador (se anuncia a los lectores de pantalla) */
      cuenta.textContent = toks.length
        ? (res.length ? `${res.length} ${res.length === 1 ? 'resultado' : 'resultados'} para «${q}»` : `Sin resultados para «${q}»`)
        : (estado.cat === 'todas' ? `${PREG.length} preguntas en ${CATS.length} secciones` : `${res.length} ${res.length === 1 ? 'pregunta' : 'preguntas'} en ${catPorId.get(estado.cat).nombre}`);

      lista.replaceChildren();
      if (!res.length) {
        lista.append(h('div', { class: 'vacio faq-vacio' },
          icono('search_off'),
          h('p', null, toks.length ? `No encontré nada para «${q}».` : 'No hay preguntas en esta sección.'),
          h('p', { class: 'campo__ayuda' }, 'Prueba con una sola palabra (por ejemplo "foto", "aviso" o "deuda") o mira otra sección.'),
          h('button', { class: 'btn btn--fantasma', type: 'button', onclick: () => { estado.q = ''; estado.cat = 'todas'; campo.value = ''; pintar(); campo.focus(); } }, icono('restart_alt'), 'Ver todas las preguntas')));
        return;
      }
      /* Si quedan pocos resultados, se muestran ya desplegados para ver la respuesta (y lo encontrado resaltado) sin tocar nada */
      const abrirYa = toks.length > 0 && res.length <= 3;
      if (!toks.length && estado.cat === 'todas') {
        /* Sin búsqueda: agrupadas por sección, cada una con su título */
        let ultima = null, grupo = null;
        res.forEach((r) => {
          if (r.x.p.c !== ultima) {
            ultima = r.x.p.c;
            const c = r.x.cat;
            grupo = h('section', { class: 'faq-grupo' }, h('h3', { class: 'faq-grupo__titulo' }, icono(c.icono), c.nombre));
            lista.append(grupo);
          }
          grupo.append(item(r, toks, false, false));
        });
      } else {
        const caja = h('div', { class: 'faq-grupo' });
        res.forEach((r) => caja.append(item(r, toks, !!toks.length && estado.cat === 'todas', abrirYa)));
        lista.append(caja);
      }
    }

    /* ---------- Eventos ---------- */
    let tiempo = 0;
    campo.addEventListener('input', () => {
      estado.q = campo.value;
      clearTimeout(tiempo);
      tiempo = setTimeout(() => { pintar(); lista.scrollTop = 0; }, 90);       // un respiro corto para no redibujar con cada letra
    });
    campo.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && campo.value) { e.stopPropagation(); campo.value = ''; estado.q = ''; pintar(); }   // Esc borra la búsqueda (otra vez Esc cierra la ventana)
      else if (e.key === 'Enter') { e.preventDefault(); const primera = lista.querySelector('.faq-item__cab'); if (primera) primera.focus(); campo.blur(); }
    });
    btnLimpiar.addEventListener('click', () => { estado.q = ''; campo.value = ''; pintar(); campo.focus(); });
    sugs.replaceChildren(h('span', { class: 'campo__ayuda' }, 'Prueba con:'),
      ...SUGERENCIAS.map((s) => h('button', { class: 'chip faq-sug', type: 'button', onclick: () => { estado.q = s; campo.value = s; pintar(); lista.scrollTop = 0; } }, s)));
    /* Con la rueda del mouse las filas de fichas y de sugerencias se deslizan hacia los lados (sin esto, en PC solo se podían mover con la barra o con Shift) */
    [fichas, sugs].forEach((fila) => fila.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || fila.scrollWidth <= fila.clientWidth) return;
      e.preventDefault(); fila.scrollLeft += e.deltaY;
    }, { passive: false }));
    modal.querySelectorAll('[data-cerrar]').forEach((b) => b.addEventListener('click', () => P.cerrarModal(modal)));
    modal.addEventListener('mousedown', (e) => { if (e.target === modal) P.cerrarModal(modal); });

    /* ---------- Abrir ----------
       Siempre se abre limpia (sin búsqueda ni sección elegida y con todo cerrado). Si se pasa un texto, se abre ya buscando eso. */
    function abrir(buscando) {
      estado.q = buscando || ''; estado.cat = 'todas'; estado.abiertas.clear();
      campo.value = estado.q;
      pintar();
      lista.scrollTop = 0;
      P.abrirModal(modal);
      if (matchMedia('(pointer: fine)').matches) setTimeout(() => campo.focus(), 120);   // en el celular no se enfoca solo: el teclado taparía la mitad de la ventana
    }
    return { abrir, cerrar: () => P.cerrarModal(modal) };
  }

  window.Faq = { iniciar };
})();
