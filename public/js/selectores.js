/* ============================================================
   selectores.js — Selectores propios: fecha, hora y lista desplegable  [NUEVO v4.4.0]
   Qué hace: reemplaza los menús NATIVOS del celular (el calendario del navegador, la rueda de hora y las listas desplegables <select>) por ventanas de la propia
   aplicación, con su estética. Ofrece tres funciones que devuelven una promesa:
       Selectores.fecha({ valor, titulo, opcional, min, max })   → 'AAAA-MM-DD' | '' (se quitó) | undefined (se canceló)
       Selectores.hora({ valor, titulo, opcional })              → 'HH:MM'      | '' (se quitó) | undefined (se canceló)
       Selectores.opcion({ valor, titulo, opciones:[{valor,texto}] }) → valor elegido | undefined (se canceló)
   y mejorarTodo(): convierte los <input type="date|time"> y los <select> que ya están en la página (sin cambiar el resto del código: siguen teniendo .value y
   disparan "change"); el campo original queda oculto y en su lugar aparece un botón que abre la ventana propia.
   Para qué sirve: que la aplicación NUNCA muestre menús del sistema (se ven distintos en cada celular y rompen la estética).
   Las ventanas usan el mismo sistema que las demás (abrirModal / cerrarModal): el botón "atrás" del celular las cierra.
   ============================================================ */
(function () {
  'use strict';

  const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const SEMANA = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];            // la semana empieza el lunes (como el calendario de la app)
  const ALTO_ITEM = 44;                                            // alto de cada número de la rueda de hora (igual que en el CSS: --sel-item)
  const pad = (n) => String(n).padStart(2, '0');
  const aISO = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;     // m = 0..11
  const leer = (f) => { const x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f || ''); return x ? { y: +x[1], m: +x[2] - 1, d: +x[3] } : null; };
  const diasDelMes = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const textoFecha = (f) => { const x = leer(f); return x ? `${x.d} ${MESES_C[x.m]} ${x.y}` : ''; };

  function iniciar(P) {
    const { h, icono, abrirModal, cerrarModal } = P;
    const hoyISO = () => (P.hoy ? P.hoy() : (() => { const d = new Date(); return aISO(d.getFullYear(), d.getMonth(), d.getDate()); })());
    let abierto = false;                                           // un solo selector a la vez

    /* ---------- Ventana base ----------
       armar({ cuerpo, pie, cerrar }) dibuja el contenido; cerrar(valor) cierra y entrega el valor (undefined = cancelado) */
    function ventana(titulo, ic, armar, clase = '') {
      if (abierto) return Promise.resolve(undefined);
      abierto = true;
      return new Promise((resolver) => {
        const cuerpo = h('div', { class: 'sel-cuerpo' }), pie = h('div', { class: 'sel-pie' });
        const el = h('div', { class: 'modal-fondo sel-fondo', id: 'modalSelector', role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo },
          h('div', { class: `modal modal--chico sel-modal ${clase}` },
            h('div', { class: 'sel-cab' }, icono(ic), h('h2', { class: 'sel-titulo', text: titulo }), h('button', { class: 'btn-icono', type: 'button', 'aria-label': 'Cerrar', onclick: () => cerrar(undefined) }, icono('close'))),
            cuerpo, pie));
        let fin = false;
        const obs = new MutationObserver(() => { if (el.hidden) cerrar(undefined); });   // el botón "atrás" del celular la cierra por su cuenta
        const tecla = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(undefined); } };
        function cerrar(valor) {
          if (fin) return; fin = true;
          obs.disconnect(); document.removeEventListener('keydown', tecla, true);
          cerrarModal(el); abierto = false; setTimeout(() => el.remove(), 320);
          resolver(valor);
        }
        el.addEventListener('mousedown', (e) => { if (e.target === el) cerrar(undefined); });
        document.addEventListener('keydown', tecla, true);
        document.body.append(el);                                  // al final del documento: es la ventana de más arriba para el botón "atrás"
        armar({ cuerpo, pie, cerrar, el });
        abrirModal(el); obs.observe(el, { attributes: true, attributeFilter: ['hidden'] });
      });
    }
    const botonPie = (txt, ic, onclick, clase = 'btn--fantasma') => h('button', { class: `btn ${clase}`, type: 'button', onclick }, ic ? icono(ic) : null, h('span', { text: txt }));

    /* =====================================================================================================
       FECHA: calendario de días, de meses y de años
       ===================================================================================================== */
    function fecha({ valor = '', titulo = 'Elegir fecha', opcional = false, min = '1900-01-01', max = '2100-12-31' } = {}) {
      return ventana(titulo, 'calendar_month', ({ cuerpo, pie, cerrar }) => {
        const hoy = hoyISO(), ini = leer(valor) || leer(hoy);
        let vista = 'dias', y = ini.y, m = ini.m, bloque = Math.floor(ini.y / 12) * 12, dir = '';
        const fuera = (f) => f < min || f > max;
        const flecha = (ic, etiqueta, accion) => h('button', { class: 'btn-icono sel-flecha', type: 'button', 'aria-label': etiqueta, onclick: accion }, icono(ic));

        function pintar() {
          let cab, grilla;
          if (vista === 'dias') {
            cab = h('div', { class: 'sel-nav' },
              flecha('chevron_left', 'Mes anterior', () => { m--; if (m < 0) { m = 11; y--; } dir = 'ant'; pintar(); }),
              h('button', { class: 'sel-nav__titulo', type: 'button', 'aria-label': 'Elegir mes y año', onclick: () => { vista = 'meses'; dir = ''; pintar(); } }, h('span', { text: `${MESES[m]} ${y}` }), icono('arrow_drop_down')),
              flecha('chevron_right', 'Mes siguiente', () => { m++; if (m > 11) { m = 0; y++; } dir = 'sig'; pintar(); }));
            const primero = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;        // lunes = 0
            const celdas = [];
            for (let i = 0; i < 42; i++) {
              const dt = new Date(Date.UTC(y, m, 1 - primero + i)), f = aISO(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
              celdas.push(h('button', { class: 'sel-dia' + (dt.getUTCMonth() !== m ? ' sel-dia--fuera' : '') + (f === hoy ? ' sel-dia--hoy' : '') + (f === valor ? ' sel-dia--sel' : ''), type: 'button', disabled: fuera(f),
                'aria-label': `${dt.getUTCDate()} de ${MESES[dt.getUTCMonth()]} de ${dt.getUTCFullYear()}`, 'aria-pressed': String(f === valor), onclick: () => cerrar(f), text: String(dt.getUTCDate()) }));
            }
            grilla = h('div', { class: 'sel-grilla-dias' + (dir ? ` sel-pasa--${dir}` : '') }, ...SEMANA.map((l) => h('span', { class: 'sel-semana', 'aria-hidden': 'true', text: l })), ...celdas);
          } else if (vista === 'meses') {
            cab = h('div', { class: 'sel-nav' },
              flecha('chevron_left', 'Año anterior', () => { y--; pintar(); }),
              h('button', { class: 'sel-nav__titulo', type: 'button', 'aria-label': 'Elegir año', onclick: () => { vista = 'anios'; bloque = Math.floor(y / 12) * 12; pintar(); } }, h('span', { text: String(y) }), icono('arrow_drop_down')),
              flecha('chevron_right', 'Año siguiente', () => { y++; pintar(); }));
            grilla = h('div', { class: 'sel-grilla-bloques' }, ...MESES.map((nom, i) => h('button', { class: 'sel-bloque' + (valor && leer(valor) && leer(valor).y === y && leer(valor).m === i ? ' sel-bloque--sel' : '') + (aISO(y, i, 1) <= hoy && hoy <= aISO(y, i, diasDelMes(y, i)) ? ' sel-bloque--hoy' : ''), type: 'button', text: nom.slice(0, 3),
              'aria-label': `${nom} de ${y}`, onclick: () => { m = i; vista = 'dias'; dir = ''; pintar(); } })));
          } else {
            cab = h('div', { class: 'sel-nav' },
              flecha('chevron_left', 'Años anteriores', () => { bloque -= 12; pintar(); }),
              h('span', { class: 'sel-nav__titulo sel-nav__titulo--fijo', text: `${bloque} – ${bloque + 11}` }),
              flecha('chevron_right', 'Años siguientes', () => { bloque += 12; pintar(); }));
            grilla = h('div', { class: 'sel-grilla-bloques' }, ...Array.from({ length: 12 }, (_, i) => bloque + i).map((a) => h('button', { class: 'sel-bloque' + (a === y ? ' sel-bloque--sel' : '') + (a === +hoy.slice(0, 4) ? ' sel-bloque--hoy' : ''), type: 'button', text: String(a),
              disabled: a < +min.slice(0, 4) || a > +max.slice(0, 4), onclick: () => { y = a; vista = 'meses'; pintar(); } })));
          }
          cuerpo.replaceChildren(cab, grilla); dir = '';
        }
        pintar();
        /* v4.4.0: se filtran los vacíos — replaceChildren(null) escribiría el texto "null" en el pie (bug visto en las capturas) */
        pie.replaceChildren(...[botonPie('Hoy', 'today', () => { if (!fuera(hoy)) cerrar(hoy); }), opcional && valor ? botonPie('Quitar', 'event_busy', () => cerrar('')) : null, botonPie('Cancelar', null, () => cerrar(undefined))].filter(Boolean));
      }, 'sel-modal--fecha');
    }

    /* =====================================================================================================
       HORA: dos ruedas (horas y minutos) con "imán"
       ===================================================================================================== */
    function hora({ valor = '', titulo = 'Elegir hora', opcional = false } = {}) {
      return ventana(titulo, 'schedule', ({ cuerpo, pie, cerrar }) => {
        const ahora = new Date(), x = /^(\d{2}):(\d{2})$/.exec(valor);
        let hh = x ? +x[1] : ahora.getHours(), mm = x ? +x[2] : ahora.getMinutes();
        const previa = h('p', { class: 'sel-hora__previa', 'aria-live': 'polite' });
        const pintarPrevia = () => { previa.textContent = `${pad(hh)}:${pad(mm)}`; };
        /* Una rueda: lista que se desliza con imán; el número que queda en el centro es el elegido */
        function rueda(n, actual, alCambiar, etiqueta) {
          const items = Array.from({ length: n }, (_, i) => h('button', { class: 'sel-rueda__item', type: 'button', tabindex: '-1', text: pad(i), 'aria-label': `${etiqueta} ${i}`, onclick: () => ir(i, true) }));
          const caja = h('div', { class: 'sel-rueda', role: 'listbox', 'aria-label': etiqueta, tabindex: '0' }, h('div', { class: 'sel-rueda__relleno' }), ...items, h('div', { class: 'sel-rueda__relleno' }));
          let cur = actual, tempo = null;
          const marcar = (i) => { if (i === cur && items[i].classList.contains('sel-rueda__item--sel')) return; items.forEach((b, k) => b.classList.toggle('sel-rueda__item--sel', k === i)); cur = i; alCambiar(i); };
          function ir(i, suave) { caja.scrollTo({ top: i * ALTO_ITEM, behavior: suave ? 'smooth' : 'auto' }); marcar(i); }
          caja.addEventListener('scroll', () => {
            const i = Math.max(0, Math.min(n - 1, Math.round(caja.scrollTop / ALTO_ITEM)));
            if (i !== cur) marcar(i);
          }, { passive: true });
          caja.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); ir(Math.max(0, Math.min(n - 1, cur + (e.key === 'ArrowDown' ? 1 : -1))), true); } });
          caja._inicio = () => { caja.scrollTop = actual * ALTO_ITEM; items.forEach((b, k) => b.classList.toggle('sel-rueda__item--sel', k === actual)); };
          return caja;
        }
        const rH = rueda(24, hh, (i) => { hh = i; pintarPrevia(); }, 'Hora'), rM = rueda(60, mm, (i) => { mm = i; pintarPrevia(); }, 'Minutos');
        cuerpo.replaceChildren(previa, h('div', { class: 'sel-ruedas' }, h('div', { class: 'sel-ruedas__banda', 'aria-hidden': 'true' }), rH, h('span', { class: 'sel-ruedas__sep', 'aria-hidden': 'true', text: ':' }), rM));
        pintarPrevia();
        requestAnimationFrame(() => requestAnimationFrame(() => { rH._inicio(); rM._inicio(); }));    // se posicionan cuando la ventana ya se puede medir
        /* v4.4.0: mismo arreglo del "null": se descartan los botones que no aplican */
        pie.replaceChildren(...[botonPie('Aceptar', 'check', () => cerrar(`${pad(hh)}:${pad(mm)}`), 'btn--yo'), opcional && valor ? botonPie('Quitar', 'alarm_off', () => cerrar('')) : null, botonPie('Cancelar', null, () => cerrar(undefined))].filter(Boolean));
      }, 'sel-modal--hora');
    }

    /* =====================================================================================================
       LISTA DESPLEGABLE: opciones como filas con un círculo de selección
       ===================================================================================================== */
    function opcion({ valor = '', titulo = 'Elegir', opciones = [] } = {}) {
      return ventana(titulo, 'list', ({ cuerpo, pie, cerrar }) => {
        const filas = opciones.map((o) => h('button', { class: 'sel-op' + (String(o.valor) === String(valor) ? ' sel-op--sel' : ''), type: 'button', role: 'option', 'aria-selected': String(String(o.valor) === String(valor)), onclick: () => cerrar(String(o.valor)) },
          icono(String(o.valor) === String(valor) ? 'radio_button_checked' : 'radio_button_unchecked', String(o.valor) === String(valor)), h('span', { text: o.texto })));
        cuerpo.replaceChildren(h('div', { class: 'sel-ops', role: 'listbox' }, ...filas));
        pie.replaceChildren(botonPie('Cancelar', null, () => cerrar(undefined)));
        requestAnimationFrame(() => { const s = cuerpo.querySelector('.sel-op--sel'); if (s) s.scrollIntoView({ block: 'center' }); });
      }, 'sel-modal--lista');
    }

    /* =====================================================================================================
       Convertir los campos nativos que ya están en la página
       ===================================================================================================== */
    const tituloDe = (el) => el.dataset.selTitulo || (el.closest('.campo') && el.closest('.campo').querySelector('.campo__etiqueta') ? el.closest('.campo').querySelector('.campo__etiqueta').textContent.trim() : '') || el.getAttribute('aria-label') || '';
    /* Intercepta .value: si otro código cambia el valor (editar una publicación, vaciar el formulario…) el botón se repinta */
    function vigilarValor(el, proto, pintar) {
      const d = Object.getOwnPropertyDescriptor(proto, 'value');
      Object.defineProperty(el, 'value', { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); pintar(); } });
      if (el.form) el.form.addEventListener('reset', () => setTimeout(pintar, 0));
    }
    function mejorar(el) {
      if (!el || el._sel) return; el._sel = true;
      const esSelect = el.tagName === 'SELECT', tipo = esSelect ? 'select' : el.type;
      if (!['date', 'time', 'select'].includes(tipo)) return;
      const opcional = el.hasAttribute('data-sel-opcional'), vacio = el.dataset.selVacio || (tipo === 'date' ? 'Elegir fecha' : tipo === 'time' ? 'Elegir hora' : 'Elegir');
      const ic = tipo === 'date' ? 'calendar_month' : tipo === 'time' ? 'schedule' : 'expand_more';
      const txt = h('span', { class: 'sel-btn__txt' });
      /* v4.4.0: las listas desplegables (select) llevan la flechita a la derecha, igual que fecha y hora (antes quedaba a la izquierda) */
      const btn = h('button', { class: 'campo__entrada sel-btn', type: 'button', 'aria-haspopup': 'dialog', id: el.id ? `${el.id}Sel` : null }, tipo === 'select' ? null : icono(ic), txt, icono('expand_more'));
      const pintar = () => {
        const v = el.value;
        txt.textContent = tipo === 'date' ? (v ? textoFecha(v) : vacio) : tipo === 'time' ? (v || vacio) : ((el.options[el.selectedIndex] || {}).text || vacio);
        btn.classList.toggle('sel-btn--vacio', !v && tipo !== 'select');
      };
      if (tipo === 'select') { if (el.options.length === 0) { /* las opciones las agrega otro código más tarde */ } new MutationObserver(pintar).observe(el, { childList: true, subtree: true, characterData: true }); }
      else el.type = 'text';                                        // sin type="date|time": el navegador ya no muestra su menú (el valor sigue siendo 'AAAA-MM-DD' / 'HH:MM')
      el.hidden = true; el.tabIndex = -1; el.setAttribute('aria-hidden', 'true');
      el.insertAdjacentElement('afterend', btn);
      vigilarValor(el, esSelect ? HTMLSelectElement.prototype : HTMLInputElement.prototype, pintar);
      el.addEventListener('change', pintar);
      btn.addEventListener('click', async () => {
        const t = tituloDe(el);
        const r = tipo === 'date' ? await fecha({ valor: el.value, titulo: t || 'Elegir fecha', opcional })
          : tipo === 'time' ? await hora({ valor: el.value, titulo: t || 'Elegir hora', opcional })
          : await opcion({ valor: el.value, titulo: t || 'Elegir', opciones: [...el.options].map((o) => ({ valor: o.value, texto: o.text })) });
        if (r === undefined || r === el.value) return;
        el.value = r; el.dispatchEvent(new Event('change', { bubbles: true })); el.dispatchEvent(new Event('input', { bubbles: true }));
        btn.classList.remove('sel-btn--cambio'); void btn.offsetWidth; btn.classList.add('sel-btn--cambio');   // pequeño "pop" al cambiar
      });
      pintar();
    }
    function mejorarTodo(raiz) { (raiz || document).querySelectorAll('input[type="date"], input[type="time"], select').forEach(mejorar); }

    return { fecha, hora, opcion, mejorar, mejorarTodo };
  }
  window.Selectores = { iniciar };
})();
