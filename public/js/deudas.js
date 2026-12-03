/* ============================================================================================================
   NUESTRO MURO — deudas.js (NUEVO v4.1.0)
   Qué hace: la sección "Deudas" (como MeDebe, pero pensada para dos personas):
     · UN solo saldo compartido entre M (Mely, azul) y xB (Bruu, rojo): empieza en 0 (gris); si M le debe a xB se ve azul, y si xB le debe a M, rojo.
     · Dos botones, "Pago" y "Deuda", abren una ventana para anotar: quién es (debe / paga), el monto, un título (obligatorio), una descripción con formato
       (opcional) y una imagen (opcional, NO se guarda en el álbum). Cualquiera de los dos puede anotar por los dos.
     · Historial con fecha y hora, quién lo anotó, la plata ANTES y DESPUÉS de cada movimiento, filtros (Todos / Deudas / Pagos), comentarios en cada movimiento
       y borrar un movimiento (el saldo se corrige solo y la otra persona recibe un aviso).
     · Pensado para dos: botón "Saldar" (un toque deja todo a mano), totales de lo que debió y pagó cada uno, avisos a la otra persona y refresco automático.
   Cómo se conecta: script.js llama a Deudas.iniciar(puente) y recibe { mostrar, ocultar, nuevo, alIniciarSesion, alCerrarSesion }. La barra de formato de la descripción
   y su vista previa las maneja script.js (igual que las entradas de perfil). Se carga ANTES que script.js.
   Los colores salen de variables del CSS (nunca se escribe un color a mano) y los iconos son de Material Symbols.
   ============================================================================================================ */
(function () {
  'use strict';

  const NOMBRE = { M: 'Mely', xB: 'Bruu' };     // cómo se llama a cada uno en la app
  const PERSONAS = ['M', 'xB'];
  const REFRESCO = 15000;                       // cada cuánto se vuelve a pedir el estado mientras la pantalla está a la vista

  /* ---------- Plata: se guarda en centavos; se muestra en pesos argentinos ("$1.234,50") ---------- */
  const dinero = (c) => { const n = Math.abs(c) / 100; return '$' + n.toLocaleString('es-AR', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }); };
  /* Quién debe según el saldo: positivo = M le debe a xB · negativo = xB le debe a M · 0 = nadie */
  const deudorDe = (saldo) => (saldo > 0 ? 'M' : saldo < 0 ? 'xB' : '');
  /* Igual que en el servidor (deudas/index.js › deltaDe): efecto de un movimiento en el saldo */
  const deltaDe = (tipo, de, centavos) => (de === 'M' ? 1 : -1) * (tipo === 'deuda' ? 1 : -1) * centavos;
  /* Lo que se escribe en el campo Monto → número en pesos (o NaN). La coma son los centavos ("1.500" = mil quinientos; "12,5" = doce con cincuenta) */
  function leerMonto(txt) {
    let t = String(txt || '').trim().replace(/[\s$]/g, '');
    if (!t) return NaN;
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');          // puntos de mil
    return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
  }
  /* [v4.3.0] Escribe el monto con puntos de mil mientras se tipea y mantiene el cursor donde estaba.
     Un "." tipeado cuenta como coma (centavos); un texto pegado como "1.500" se toma como mil quinientos y "12.5" como 12,5. Máximo 9 cifras enteras y 2 decimales. */
  function formatearMonto(campo, ev) {
    let raw = campo.value, pos = campo.selectionStart == null ? raw.length : campo.selectionStart;
    if (ev && ev.data === '.' && pos > 0 && raw[pos - 1] === '.') raw = raw.slice(0, pos - 1) + ',' + raw.slice(pos);   // el punto del teclado es la coma decimal
    const sig = (raw.slice(0, pos).match(/[\d,]/g) || []).length;                      // cuántos dígitos/coma había antes del cursor
    let ent, dec = null;
    const limpio = raw.replace(/[^\d.,]/g, '');
    if (limpio.includes(',')) { const [a, ...r] = limpio.split(','); ent = a.replace(/\D/g, ''); dec = r.join('').replace(/\D/g, '').slice(0, 2); }
    else if (ev && /paste|drop/.test(ev.inputType || '') && /^\d+\.\d{1,2}$/.test(limpio)) { [ent, dec] = limpio.split('.'); }   // solo al PEGAR: al borrar de "1.500" no debe volverse "1,50"
    else ent = limpio.replace(/\D/g, '');
    ent = ent.replace(/^0+(?=\d)/, '').slice(0, 9);
    const fmt = ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (dec !== null ? ',' + dec : '');
    if (fmt === campo.value) return;
    campo.value = fmt;
    let n = 0, i = 0; for (; i < fmt.length && n < sig; i++) if (/[\d,]/.test(fmt[i])) n++;
    while (i < fmt.length && fmt[i] === '.') i++;                                      // el cursor no queda pegado antes de un punto
    try { campo.setSelectionRange(i, i); } catch (e) { /* algunos teclados no lo permiten: queda al final */ }
  }
  const fechaHora = (ts) => {
    const d = new Date(ts);
    return `${d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/\./g, '')}, ${d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })}`;
  };

  function iniciar(M) {
    const { h, $, icono, api, avisar, avatar } = M;
    const quien = () => M.yo();
    const idx = (i, max = 12) => `--i:${Math.min(i, max)}`;                  // posición para escalonar las animaciones de entrada

    const D = { datos: null, cargada: false, cargando: false, filtro: 'todos', abierto: new Set(), vistos: new Set(), firma: '', armada: false, timer: null,
      mostrado: null, borradores: new Map(), pendientes: new Set(), el: {} };
    const vista = $('vistaDeudas');

    /* ---------- Piezas chicas ---------- */
    /* Saldo con su color: iniciales de quien debe (M azul / xB rojo) + monto; en 0 queda gris. Las iniciales evitan depender solo del color. */
    const bal = (c) => {
      const q = deudorDe(c);
      return h('span', { class: `deu-bal deu-bal--${q || 'cero'}`, title: q ? `${NOMBRE[q]} debe ${dinero(c)}` : 'A mano' },
        q ? h('span', { class: 'deu-bal__ini', text: q === 'M' ? 'M' : 'xB' }) : null, h('span', { class: 'deu-bal__n', text: dinero(c) }));
    };

    /* =========================================================================================================
       PANTALLA
       ========================================================================================================= */
    function armar() {
      if (D.armada) return; D.armada = true;
      const e = D.el;
      e.n = h('span', { class: 'deu-saldo__n', text: '0' });
      e.quien = h('p', { class: 'deu-saldo__quien' });
      e.tot = h('div', { class: 'deu-saldo__tot' });
      e.tarjeta = h('div', { class: 'tarjeta deu-saldo deu-saldo--cero', 'aria-live': 'polite' },
        h('span', { class: 'deu-saldo__brillo', 'aria-hidden': 'true' }),
        h('p', { class: 'deu-saldo__etq' }, icono('account_balance_wallet'), 'Deuda actual'),
        h('p', { class: 'deu-saldo__monto' }, h('span', { class: 'deu-saldo__signo', text: '$' }), e.n), e.quien, h('div', { class: 'deu-saldo__linea', 'aria-hidden': 'true' }), e.tot);
      e.btnPago = h('button', { class: 'btn btn--primario deu-btn', type: 'button', onclick: () => nuevo('pago') }, icono('arrow_downward'), 'Pago');
      e.btnDeuda = h('button', { class: 'btn btn--yo deu-btn', type: 'button', onclick: () => nuevo('deuda') }, icono('arrow_upward'), 'Deuda');
      e.saldar = h('button', { class: 'btn btn--fantasma btn--bloque deu-saldar', type: 'button', onclick: saldar }, icono('handshake'), h('span', { text: 'Saldar' }));
      e.selector = h('div', { class: 'segmento xs-periodo', role: 'radiogroup', 'aria-label': 'Filtrar el historial' }, [['todos', 'Todos'], ['deuda', 'Deudas'], ['pago', 'Pagos']].map(([id, txt]) =>
        h('button', { class: 'segmento__btn' + (id === D.filtro ? ' segmento__btn--activo' : ''), type: 'button', role: 'radio', 'aria-checked': String(id === D.filtro), 'data-f': id, text: txt,
          onclick: () => { D.filtro = id; D.vistos.clear(); pintarLista(true); } })));
      e.lista = h('ul', { class: 'deu-lista' });
      vista.replaceChildren(
        h('div', { class: 'tarjeta calv__cab xv__cab' }, icono('payments'), h('h2', { class: 'calv__titulo', text: 'Deudas' }),
          h('p', { class: 'calv__sub', text: 'Un solo saldo entre los dos. Cualquiera puede anotar un pago o una deuda, y todo queda en el historial.' })),
        e.tarjeta, h('div', { class: 'deu-acciones' }, e.btnPago, e.btnDeuda), e.saldar, h('div', { class: 'xs-selector' }, e.selector), e.lista);
    }

    /* Número del saldo que "cuenta" hasta su valor nuevo (solo con animaciones completas) */
    function contarSaldo(hasta) {
      const el = D.el.n, desde = D.mostrado == null ? 0 : D.mostrado; D.mostrado = hasta;
      const fin = () => { el.textContent = dinero(hasta).slice(1); };
      if (M.anim() !== 'completas' || desde === hasta) { fin(); return; }
      const t0 = performance.now(), ms = 700;
      const paso = (t) => { const k = Math.min(1, (t - t0) / ms), v = desde + (hasta - desde) * (1 - Math.pow(1 - k, 3)); el.textContent = dinero(Math.round(v)).slice(1); if (k < 1 && el.isConnected) requestAnimationFrame(paso); else fin(); };
      requestAnimationFrame(paso);
    }
    function pintarSaldo() {
      const e = D.el, d = D.datos, saldo = d ? d.saldo : 0, q = deudorDe(saldo);
      e.tarjeta.className = `tarjeta deu-saldo deu-saldo--${q || 'cero'}`;
      contarSaldo(Math.abs(saldo));
      e.quien.replaceChildren(...(q
        ? [avatar(q, 'avatar--mini'), h('span', { text: `${NOMBRE[q]} le debe a ${NOMBRE[q === 'M' ? 'xB' : 'M']}` })]
        : [icono('check_circle'), h('span', { text: d && !d.movs.length ? 'Todavía no hay deudas' : 'Están a mano' })]));
      const tot = d ? d.totales : { M: { debio: 0, pago: 0 }, xB: { debio: 0, pago: 0 } };
      e.tot.replaceChildren(...PERSONAS.map((p) => h('div', { class: `deu-tot deu-tot--${p}` }, avatar(p, 'avatar--mini'),
        h('div', { class: 'deu-tot__datos' }, h('strong', { text: NOMBRE[p] }), h('span', { text: `Debió ${dinero(tot[p].debio)}` }), h('span', { text: `Pagó ${dinero(tot[p].pago)}` })))));
      e.saldar.hidden = !q;
      if (q) e.saldar.querySelector('span:last-child').textContent = `Saldar ${dinero(saldo)}`;   // el detalle (quién paga) se explica al confirmar
    }

    /* ---------- Historial ---------- */
    function pintarLista(forzar) {
      const e = D.el, d = D.datos;
      e.selector.querySelectorAll('.segmento__btn').forEach((b) => { const a = b.dataset.f === D.filtro; b.classList.toggle('segmento__btn--activo', a); b.setAttribute('aria-checked', String(a)); });
      const movs = d ? d.movs.filter((m) => D.filtro === 'todos' || m.tipo === D.filtro) : [];
      const firma = JSON.stringify([D.filtro, D.cargada, movs.map((m) => [m.id, (d.coms[m.id] || []).map((c) => c.id)]), [...D.abierto]]);
      if (firma === D.firma && !forzar) return;
      D.firma = firma;
      /* lo que se está escribiendo en un comentario sobrevive a un nuevo dibujo de la lista */
      e.lista.querySelectorAll('.deu-com__campo').forEach((c) => { D.borradores.set(c.dataset.mov, c.value); });
      const tenia = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('deu-com__campo') ? document.activeElement.dataset.mov : null;
      if (!movs.length) {
        e.lista.replaceChildren(h('li', { class: 'deu-vacia' }, h('div', { class: 'vacio' }, icono('receipt_long'), h('p', { text: !D.cargada ? 'Cargando…' : D.filtro === 'todos' ? 'Todavía no hay movimientos. Anota la primera deuda o el primer pago.' : D.filtro === 'deuda' ? 'Todavía no hay deudas anotadas.' : 'Todavía no hay pagos anotados.' }))));
        return;
      }
      let n = 0;
      e.lista.replaceChildren(...movs.map((m) => { const nueva = !D.vistos.has(m.id); D.vistos.add(m.id); return item(m, nueva ? n++ : 0, nueva); }));
      if (tenia) { const c = e.lista.querySelector(`.deu-com__campo[data-mov="${tenia}"]`); if (c) c.focus({ preventScroll: true }); }
    }
    function item(m, i, nueva) {
      const abierto = D.abierto.has(m.id), coms = (D.datos.coms[m.id] || []), esDeuda = m.tipo === 'deuda';
      const cab = h('div', { class: 'deu-item__cab' },
        h('span', { class: 'deu-item__ico', 'aria-hidden': 'true' }, icono(esDeuda ? 'receipt_long' : 'payments')),
        h('span', { class: 'deu-item__info' },
          h('span', { class: 'deu-item__titulo', text: m.titulo }),
          h('span', { class: 'deu-item__fecha' }, icono('schedule'), h('span', { text: fechaHora(m.creado) })),
          h('span', { class: 'deu-item__quien' }, avatar(m.de, 'avatar--mini'), h('span', { text: `${esDeuda ? 'Debe' : 'Paga'} ${NOMBRE[m.de]}` }),
            m.registro !== m.de ? h('span', { class: 'deu-item__anoto', text: `· anotó ${NOMBRE[m.registro]}` }) : null)),
        h('span', { class: `deu-item__monto deu-item__monto--${m.de}`, text: `${esDeuda ? '+' : '−'}${dinero(m.centavos)}` }));
      /* [v4.3.0] Arriba "Antes" y "Después"; abajo el saldo de antes, el monto sumado o restado CENTRADO en el medio, y el saldo de después */
      const linea = h('div', { class: 'deu-linea', role: 'group', 'aria-label': 'Saldo antes y después' },
        h('span', { class: 'deu-linea__etq deu-linea__etq--izq', text: 'Antes' }), h('span', { class: 'deu-linea__etq deu-linea__etq--der', text: 'Después' }),
        bal(m.antes),
        h('span', { class: `deu-linea__cambio deu-linea__cambio--${m.de}`, 'aria-label': esDeuda ? 'se suma' : 'se resta', text: `${esDeuda ? '+' : '−'}${dinero(m.centavos)}` }),
        bal(m.despues));
      const foto = m.imagen ? h('button', { class: 'deu-item__foto', type: 'button', 'aria-label': 'Ver la imagen', onclick: () => M.abrirVisor(`/api/deudas/imagen/${m.id}`, m.titulo) },
        h('img', { src: `/api/deudas/imagen/${m.id}`, alt: 'Imagen adjunta', loading: 'lazy', decoding: 'async', draggable: 'false' })) : null;
      const alternar = h('button', { class: 'deu-item__mas', type: 'button', 'aria-expanded': String(abierto), 'aria-label': abierto ? 'Cerrar el detalle' : 'Ver el detalle y los comentarios', onclick: () => alternarItem(m.id) },
        icono('chat_bubble'), h('span', { text: coms.length ? `${coms.length} comentario${coms.length === 1 ? '' : 's'}` : 'Comentar' }), icono('expand_more', false));
      /* detalle: descripción, comentarios y borrar (se despliega con animación) */
      const detalle = h('div', { class: 'deu-item__det' }, h('div', { class: 'deu-item__det-in' },
        m.descripcion ? M.md(m.descripcion, 'deu-item__desc post__texto') : null,
        comentarios(m, coms),
        h('button', { class: 'btn btn--peligro deu-item__borrar', type: 'button', onclick: () => borrarMov(m) }, icono('delete'), 'Eliminar movimiento')));
      return h('li', { class: `deu-item deu-item--${m.de}` + (abierto ? ' deu-item--abierto' : '') + (nueva ? ' deu-item--entra' : ''), 'data-id': m.id, style: idx(i, 10) }, cab, linea, foto, alternar, detalle);
    }
    function comentarios(m, coms) {
      const campo = h('input', { class: 'campo__entrada deu-com__campo', type: 'text', maxlength: '500', placeholder: 'Escribe un comentario…', 'aria-label': 'Comentar este movimiento', autocomplete: 'off', enterkeyhint: 'send', 'data-mov': m.id });
      campo.value = D.borradores.get(m.id) || '';
      campo.addEventListener('input', () => D.borradores.set(m.id, campo.value));
      campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); comentar(m, campo); } });
      return h('div', { class: 'deu-com' },
        h('p', { class: 'deu-com__tit' }, icono('forum'), 'Comentarios'),
        coms.length ? h('ul', { class: 'deu-com__lista' }, coms.map((c) => h('li', { class: `deu-com__item deu-com__item--${c.autor}` }, avatar(c.autor, 'avatar--mini'),
          h('div', { class: 'deu-com__cuerpo' }, h('p', { class: 'deu-com__meta' }, h('strong', { text: NOMBRE[c.autor] }), h('span', { text: fechaHora(c.creado) })), M.md(c.texto, 'deu-com__txt')),
          c.autor === quien() ? h('button', { class: 'btn-icono deu-com__borrar', type: 'button', 'aria-label': 'Borrar mi comentario', onclick: () => borrarCom(m, c) }, icono('close')) : null)))
          : h('p', { class: 'campo__ayuda', text: 'Todavía no hay comentarios.' }),
        h('div', { class: 'deu-com__nuevo' }, campo, h('button', { class: 'btn btn--identidad', type: 'button', 'aria-label': 'Enviar el comentario', onclick: () => comentar(m, campo) }, icono('send'))));
    }
    function alternarItem(id) {
      const li = D.el.lista.querySelector(`.deu-item[data-id="${id}"]`), abre = !D.abierto.has(id);
      if (abre) D.abierto.add(id); else D.abierto.delete(id);
      D.firma = JSON.stringify([D.filtro, D.cargada, D.datos.movs.filter((m) => D.filtro === 'todos' || m.tipo === D.filtro).map((m) => [m.id, (D.datos.coms[m.id] || []).map((c) => c.id)]), [...D.abierto]]);   // la firma ya incluye el cambio: no hace falta redibujar
      if (li) { li.classList.toggle('deu-item--abierto', abre); const b = li.querySelector('.deu-item__mas'); if (b) b.setAttribute('aria-expanded', String(abre)); }
    }

    /* ---------- Cargar / refrescar ---------- */
    async function cargar() {
      if (D.cargando || !quien()) return; D.cargando = true;
      try {
        const r = await api('/deudas'), firma = JSON.stringify(r);
        if (firma !== D.firmaDatos || !D.cargada) { D.firmaDatos = firma; D.datos = r; D.cargada = true; pintarSaldo(); pintarLista(); }
      } catch (e) { /* sin conexión: se reintenta con el próximo refresco */ } finally { D.cargando = false; }
    }

    /* ---------- Acciones ---------- */
    async function comentar(m, campo) {
      const texto = campo.value.trim().slice(0, 500);
      if (!texto) return void M.falta(campo, 'Escribe el comentario.');
      if (D.pendientes.has(m.id)) return; D.pendientes.add(m.id);
      const id = M.uuid(), com = { id, autor: quien(), texto, creado: Date.now() }, lista = (D.datos.coms[m.id] = D.datos.coms[m.id] || []);
      campo.value = ''; D.borradores.delete(m.id); lista.push(com); D.abierto.add(m.id); pintarLista(true);          // se ve al instante
      try { const r = await api(`/deudas/${m.id}/comentarios`, { metodo: 'POST', cuerpo: { id, texto } }); Object.assign(com, r.comentario); D.firmaDatos = ''; }
      catch (e) { const k = lista.indexOf(com); if (k >= 0) lista.splice(k, 1); D.borradores.set(m.id, texto); pintarLista(true); avisar(e.status === 404 ? 'Ese movimiento ya no existe.' : (e.message || 'No se pudo guardar el comentario.'), 'error'); if (e.status === 404) cargar(); }
      finally { D.pendientes.delete(m.id); }
    }
    async function borrarCom(m, c) {
      const lista = D.datos.coms[m.id] || [], k = lista.indexOf(c); if (k < 0) return;
      lista.splice(k, 1); pintarLista(true);
      try { await api('/deudas/comentario/' + c.id, { metodo: 'DELETE' }); D.firmaDatos = ''; }
      catch (e) { lista.splice(k, 0, c); pintarLista(true); avisar(e.message || 'No se pudo borrar el comentario.', 'error'); }
    }
    async function borrarMov(m) {
      if (!(await M.confirmar({ titulo: 'Eliminar el movimiento', texto: `¿Eliminar «${m.titulo}» (${m.tipo === 'deuda' ? '+' : '−'}${dinero(m.centavos)})? El saldo se corrige solo, se borran también sus comentarios y la otra persona recibe un aviso. No se puede deshacer.`, boton: 'Eliminar', icono: 'delete' }))) return;
      try { await api('/deudas/' + m.id, { metodo: 'DELETE' }); D.abierto.delete(m.id); avisar('Movimiento eliminado y saldo corregido.'); }
      catch (e) { if (e.status !== 404) avisar(e.message || 'No se pudo eliminar el movimiento.', 'error'); }
      D.firmaDatos = ''; cargar();
    }
    /* "Saldar": un toque anota el pago que deja el saldo en 0 (paga quien debe) */
    async function saldar() {
      const d = D.datos; if (!d || !d.saldo) return;
      const q = deudorDe(d.saldo), c = Math.abs(d.saldo);
      if (!(await M.confirmar({ titulo: 'Saldar la deuda', texto: `${NOMBRE[q]} paga ${dinero(c)} y quedan a mano. Se anota como un pago en el historial.`, boton: 'Saldar', icono: 'handshake' }))) return;
      try { await api('/deudas', { metodo: 'POST', cuerpo: { id: M.uuid(), tipo: 'pago', de: q, monto: c / 100, titulo: 'Deuda saldada' } }); avisar('¡Quedaron a mano!'); }
      catch (e) { avisar(e.message || 'No se pudo saldar la deuda.', 'error'); }
      D.firmaDatos = ''; cargar();
    }

    /* =========================================================================================================
       VENTANA PARA ANOTAR (Deuda / Pago)
       ========================================================================================================= */
    const F = { tipo: 'deuda', de: '', img: null, procesando: 0, enviando: false, armada: false };
    const modal = $('modalDeuda');
    function armarForm() {
      if (F.armada) return; F.armada = true;
      /* [v4.3.0] Mely  ←/→  Bruu: la flecha del medio apunta a quien tiene que cobrar (la otra persona) y lleva el color de quien debe / paga */
      const op = (p) => h('button', { class: `deu-quien__op deu-quien__op--${p}`, type: 'button', role: 'radio', 'data-p': p, onclick: () => { F.de = p; pintarForm(); } }, avatar(p, 'avatar--chico'), h('span', { text: NOMBRE[p] }));
      $('deuQuien').replaceChildren(op('M'), h('span', { class: 'deu-quien__flecha deu-quien__flecha--neutra', id: 'deuFlecha', 'aria-hidden': 'true' }, icono('arrow_forward')), op('xB'));
      /* [v4.3.0] Monto: los puntos de mil se ponen solos mientras se escribe (10000 → 10.000); la coma separa los centavos */
      $('deuMonto').addEventListener('input', (ev) => { formatearMonto($('deuMonto'), ev); pintarPrevia(); });
      $('deuTituloCampo').addEventListener('input', () => { $('errorDeuda').textContent = ''; });
      $('deuInputImg').addEventListener('change', async (ev) => {
        const archivo = ev.target.files && ev.target.files[0]; ev.target.value = ''; if (!archivo) return;
        if (!/^image\//.test(archivo.type)) return void avisar('Elige una imagen.', 'error');
        /* [v4.4.0] Toda imagen que se sube pasa antes por el editor (recortar, dibujar, texto); si se cancela, no se agrega */
        const editada = window.EditorImagen ? await window.EditorImagen.abrir(archivo) : archivo; if (!editada) return;
        F.procesando++; $('deuTextoImg').textContent = 'Preparando la imagen…';
        try { const f = await M.comprimir(editada, { lado: 1280, maxChars: 900000 }); F.img = { dataUrl: f.dataUrl, w: f.w, h: f.h }; }
        catch (e) { avisar(e.message || 'No se pudo preparar la imagen.', 'error'); }
        finally { F.procesando--; pintarImg(); }
      });
      $('formDeuda').addEventListener('submit', enviar);
      modal.querySelectorAll('[data-cerrar]').forEach((b) => b.addEventListener('click', () => M.intentarCerrar(modal)));
      M.instantaneas.modalDeuda = () => JSON.stringify([F.tipo, F.de, $('deuMonto').value, $('deuTituloCampo').value, $('deuTexto').value, F.img ? F.img.dataUrl.length : 0]);   // para avisar si se cierra con cambios sin anotar
    }
    function pintarImg() {
      const caja = $('deuImg');
      caja.replaceChildren(...(F.img ? [h('div', { class: 'ent-img' }, h('img', { src: F.img.dataUrl, alt: 'Imagen elegida' }),
        h('button', { class: 'btn-icono ent-img__quitar', type: 'button', 'aria-label': 'Quitar la imagen', onclick: () => { F.img = null; pintarImg(); } }, icono('close')))] : []));
      $('btnDeuImg').hidden = !!F.img; $('deuTextoImg').textContent = 'Añadir una imagen';
    }
    function pintarForm() {
      $('deuQuien').querySelectorAll('.deu-quien__op').forEach((b) => { const a = b.dataset.p === F.de; b.classList.toggle('deu-quien__op--activo', a); b.setAttribute('aria-checked', String(a)); });
      /* [v4.3.0] El nombre y el icono de la operación (ya se sabe por el botón que se tocó); el círculo toma los colores de quien tiene la sesión (ver CSS .deu-hero) */
      $('deuTitulo').textContent = F.tipo === 'deuda' ? 'Deuda' : 'Pago'; $('deuIcono').textContent = F.tipo === 'deuda' ? 'arrow_upward' : 'arrow_downward';
      const fl = $('deuFlecha'); fl.className = `deu-quien__flecha deu-quien__flecha--${F.de || 'neutra'}`;   // apunta a quien cobra: si debe xB apunta a Mely (←), si debe M apunta a Bruu (→)
      $('deuEtiquetaQuien').textContent = F.tipo === 'deuda' ? '¿Quién debe?' : '¿Quién paga?';
      pintarPrevia();
    }
    /* "Así quedará": el saldo de ahora y el de después de anotar esto (se ve mientras se escribe el monto) */
    function pintarPrevia() {
      const caja = $('deuPrevia'), monto = leerMonto($('deuMonto').value), saldo = D.datos ? D.datos.saldo : 0;
      if (!F.de || !(monto > 0)) { caja.replaceChildren(); caja.classList.remove('deu-previa--on'); return; }
      const c = Math.round(monto * 100), despues = saldo + deltaDe(F.tipo, F.de, c);
      caja.replaceChildren(h('span', { class: 'deu-linea__etq', text: 'Así quedará' }), bal(saldo), h('span', { class: 'deu-linea__flecha', 'aria-hidden': 'true' }, icono('arrow_forward')), bal(despues));
      caja.classList.add('deu-previa--on');
    }
    /* Abre la ventana. tipo = 'deuda' | 'pago'. En un Pago, si alguien debe, ya viene elegido quien debe (quien paga normalmente es esa persona) */
    function nuevo(tipo) {
      armarForm();
      F.tipo = tipo === 'pago' ? 'pago' : 'deuda'; F.de = F.tipo === 'pago' && D.datos ? deudorDe(D.datos.saldo) : ''; F.img = null; F.enviando = false;
      $('formDeuda').reset(); $('errorDeuda').textContent = ''; $('deuTextoPrevia').hidden = true;
      const bv = $('deuBtnVista'); if (bv) { bv.setAttribute('aria-pressed', 'false'); bv.querySelector('.material-symbols-rounded').textContent = 'visibility'; }   // la vista previa empieza cerrada
      pintarImg(); pintarForm(); $('btnGuardarDeuda').disabled = false;
      M.abrirModal(modal);
    }
    async function enviar(ev) {
      ev.preventDefault(); if (F.enviando) return;
      const err = $('errorDeuda'), monto = leerMonto($('deuMonto').value), titulo = $('deuTituloCampo').value.trim();
      /* lo obligatorio que falte: te lleva al campo, que tiembla y se pone rojo */
      if (!F.de) return void M.falta($('deuCampoQuien'), F.tipo === 'deuda' ? 'Elige quién debe.' : 'Elige quién paga.', err);
      if (!(monto > 0)) return void M.falta($('deuMonto'), 'Escribe un monto mayor a cero (usa coma para los centavos).', err);
      if (!titulo) return void M.falta($('deuTituloCampo'), 'Escribe el título.', err);
      if (F.procesando) return void (err.textContent = 'Espera un momento: se está preparando la imagen.');
      F.enviando = true; $('btnGuardarDeuda').disabled = true; err.textContent = '';
      try {
        await api('/deudas', { metodo: 'POST', cuerpo: { id: M.uuid(), tipo: F.tipo, de: F.de, monto, titulo, descripcion: $('deuTexto').value.trim(), imagen: F.img ? F.img.dataUrl : undefined, w: F.img ? F.img.w : undefined, h: F.img ? F.img.h : undefined } });
        M.cerrarModal(modal); D.firmaDatos = ''; await cargar();
        avisar(F.tipo === 'deuda' ? 'Deuda anotada.' : 'Pago anotado.');
      } catch (e) { err.textContent = e.message || 'No se pudo anotar. Intenta de nuevo.'; }
      finally { F.enviando = false; $('btnGuardarDeuda').disabled = false; }
    }

    /* =========================================================================================================
       MOSTRAR / OCULTAR
       ========================================================================================================= */
    function mostrar() {
      armar(); vista.hidden = false; pintarSaldo(); pintarLista(true); cargar();
      clearInterval(D.timer); D.timer = setInterval(() => { if (document.visibilityState === 'visible' && !vista.hidden) cargar(); }, REFRESCO);
      window.scrollTo({ top: 0 });
    }
    function ocultar() { vista.hidden = true; clearInterval(D.timer); }
    function reiniciar() {
      ocultar(); D.datos = null; D.cargada = false; D.firma = ''; D.firmaDatos = ''; D.mostrado = null; D.abierto.clear(); D.vistos.clear(); D.borradores.clear(); D.pendientes.clear(); D.filtro = 'todos';
      if (D.armada) { D.el.lista.replaceChildren(); D.el.n.textContent = '0'; }
    }
    return { mostrar, ocultar, nuevo, alIniciarSesion: reiniciar, alCerrarSesion: reiniciar };
  }

  window.Deudas = { iniciar };
})();
