/* ============================================================================================================
   NUESTRO MURO — notas.js (NUEVO v4.9.0)
   Qué hace: la sección "Notas": un tablero PRIVADO estilo Trello. Solo lo ve su dueño (el servidor filtra todo por la sesión: la otra persona no puede verlo).
     · Varios tableros por persona (pestañas arriba). Un tablero nuevo empieza vacío.
     · Cada tablero tiene COLUMNAS con nombre que se deslizan en horizontal; dentro de cada una van las TARJETAS hacia abajo.
     · Las tarjetas son de los mismos tipos que el muro (nota, lista, encuesta, link, plan y foto) y se escriben con el mismo formulario (hasta 4 imágenes);
       además llevan una etiqueta de color y una fecha límite opcionales. La fecha límite y los días de un plan aparecen en TU calendario (con un candado).
     · Se arrastran tarjetas entre columnas y columnas entre sí (con el asa ⋮⋮); también hay "Mover a…" y "Mover a la izquierda / derecha" en los menús.
   Es instantáneo como el resto de la app: lo que se hace se ve ya mismo y se manda al servidor en segundo plano, de a una acción y en orden;
   si el servidor la rechaza, el tablero vuelve a lo que dice el servidor y sale un aviso.
   Cómo se conecta: script.js llama a Notas.iniciar(puente) y recibe { mostrar, ocultar, nuevaTarjeta, irATarjeta, alIniciarSesion, alCerrarSesion, tocarItem, tocarDia, accion,
   guardarTarjeta }. El dibujo del cuerpo de cada tarjeta (lista, encuesta, plan…) lo hace el mismo código del muro (cuerpoPost).
   Los colores salen de variables del CSS (nunca se escribe un color a mano) y los iconos son de Material Symbols.
   ============================================================================================================ */
(function () {
  'use strict';

  const PASO = 1024;                 // separación entre órdenes al agregar al final (al arrastrar se calcula uno entre los vecinos)
  const REFRESCO = 15000;            // cada cuánto se vuelve a pedir el tablero mientras la pantalla está a la vista
  const ETQ_NOMBRE = ['Rojo', 'Naranja', 'Amarillo', 'Verde', 'Celeste', 'Azul', 'Violeta', 'Rosa'];
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const ordenar = (a, b) => (a.orden - b.orden) || (a.creado - b.creado);
  const ordenEntre = (a, b) => (a == null && b == null ? PASO : a == null ? b - PASO : b == null ? a + PASO : (a + b) / 2);   // número entre dos vecinos (null = no hay vecino de ese lado)

  function iniciar(M) {
    const { h, $, icono, api, avisar } = M;
    const vista = $('vistaNotas');
    /* Estado: datos = lo que se ve (servidor + acciones sin confirmar); activo = tablero abierto; pend = acciones sin confirmar; cola = promesa que las manda de a una */
    const N = { datos: { tableros: [], columnas: [], tarjetas: [] }, activo: '', cargada: false, cargando: false, error: false, pend: 0, cola: Promise.resolve(), gen: 0, sesion: 0,
      armada: false, firma: '', recargar: false, timer: 0, visible: false, arrastrando: false, el: {}, cache: new Map(), entran: new Set() };
    const claveTab = () => 'muro_notas_tab_' + (M.yo() || '');

    /* ---------- Consultas sobre los datos ---------- */
    const tablero = () => N.datos.tableros.find((t) => t.id === N.activo) || null;
    const columnasDe = (tid) => N.datos.columnas.filter((c) => c.tablero === tid).sort(ordenar);
    const tarjetasDe = (cid) => N.datos.tarjetas.filter((t) => t.columna === cid).sort(ordenar);
    const tarjeta = (id) => N.datos.tarjetas.find((t) => t.id === id) || null;
    const columna = (id) => N.datos.columnas.find((c) => c.id === id) || null;
    /* Si el tablero abierto ya no existe (o es la primera vez) se abre el último que se usó o el primero */
    function asegurarActivo() {
      if (N.datos.tableros.some((t) => t.id === N.activo)) return;
      let guardado = ''; try { guardado = localStorage.getItem(claveTab()) || ''; } catch (e) { /* sin almacenamiento */ }
      const t = N.datos.tableros.slice().sort(ordenar);
      N.activo = (t.find((x) => x.id === guardado) || t[0] || { id: '' }).id;
    }
    function elegirTablero(id) { N.activo = id; try { localStorage.setItem(claveTab(), id); } catch (e) { /* sin almacenamiento */ } pintar(); }
    /* Las tarjetas que llegan del servidor se marcan con _nota: así el código del muro (cuerpoPost) sabe que sus toques (casillas, votos, días) van a Notas y no al muro */
    const marcar = (d) => { d.tarjetas.forEach((t) => { t._nota = true; }); return d; };

    /* ---------- Mandar al servidor de a una acción y en orden ---------- */
    function encolar(trabajo, mensajeError) {
      N.pend++;
      const ses = N.sesion;
      N.cola = N.cola.then(async () => {
        if (ses !== N.sesion) return;
        try { await trabajo(); }
        catch (e) { if (ses === N.sesion) { avisar(`${mensajeError}: ${e.message}`, 'error'); N.gen++; N.firma = ''; N.recargar = true; } }   // se vuelve a lo que dice el servidor cuando termine la cola
      }).finally(() => { N.pend--; if (N.pend === 0 && N.recargar) { N.recargar = false; cargar(true); } });
    }
    /* Cuando el servidor devuelve la tarjeta definitiva se adopta (si no hay más acciones sobre ella esperando) para que lo que se ve sea exactamente lo guardado */
    function adoptar(t) {
      if (!t || N.pend > 1) return;
      const i = N.datos.tarjetas.findIndex((x) => x.id === t.id);
      if (i < 0) return;
      t._nota = true; N.datos.tarjetas[i] = t; pintarTarjeta(t);
    }

    /* ---------- Cargar y refrescar ---------- */
    async function cargar(forzar) {
      if (!M.yo() || N.cargando) return;
      if (!forzar && (N.pend > 0 || N.arrastrando)) return;       // mientras hay cambios sin confirmar o se está arrastrando no se pisa lo que se ve
      N.cargando = true; const g = N.gen, ses = N.sesion;
      try {
        const r = await api('/notas');
        if (g !== N.gen || ses !== N.sesion || N.pend > 0 || N.arrastrando) return;   // pasó algo mientras tanto: esta respuesta pudo quedar vieja
        const firma = JSON.stringify(r);
        N.error = false;
        if (firma === N.firma && N.cargada) return;
        N.firma = firma; N.datos = marcar(r); N.cargada = true;
        asegurarActivo(); pintar();
        if (window.Offline && window.Offline.notas) window.Offline.notas(r);   // se guardan ya las imágenes para verlas sin conexión
      } catch (e) {
        if (e.status !== 401 && !N.cargada) { N.error = true; if (N.armada) pintar(); }
      } finally { N.cargando = false; }
    }

    /* =========================================================================================================
       PANTALLA
       ========================================================================================================= */
    function armar() {
      if (N.armada) return; N.armada = true;
      const e = N.el;
      e.tabs = h('div', { class: 'notas-tabs', role: 'tablist', 'aria-label': 'Tableros' });
      e.tools = h('div', { class: 'notas-tools' });
      e.tablero = h('div', { class: 'notas-tablero', 'aria-label': 'Columnas del tablero' });
      vista.replaceChildren(
        h('div', { class: 'tarjeta calv__cab xv__cab' }, icono('sticky_note_2'), h('h2', { class: 'calv__titulo', text: 'Notas' }),
          h('p', { class: 'calv__sub' }, h('span', { class: 'notas__priv' }, icono('lock'), 'Solo tú lo ves. '), 'Tableros con columnas y tarjetas; arrastra para mover.')),
        h('div', { class: 'notas-barra' }, e.tabs, e.tools), e.tablero);
    }

    function pintar() {
      if (!N.armada) return;
      const e = N.el, t = tablero();
      /* Se conserva dónde estaba el desplazamiento (horizontal del tablero) para que un cambio no lo mueva */
      const izq = e.tablero.scrollLeft;
      /* --- Pestañas de tableros --- */
      e.tabs.replaceChildren(...N.datos.tableros.slice().sort(ordenar).map((x) => h('button', { class: 'notas-tab' + (x.id === N.activo ? ' notas-tab--activo' : ''), type: 'button', role: 'tab', 'aria-selected': String(x.id === N.activo), title: x.nombre,
        onclick: () => { if (x.id !== N.activo) elegirTablero(x.id); } }, icono('dashboard'), h('span', { text: x.nombre }))),
        h('button', { class: 'notas-tab notas-tab--nuevo', type: 'button', onclick: nuevoTablero }, icono('add'), h('span', { text: 'Tablero' })));
      e.tools.replaceChildren(t ? h('button', { class: 'btn-icono', type: 'button', 'aria-label': 'Opciones del tablero', title: 'Opciones del tablero', onclick: (ev) => menuTablero(ev.currentTarget, t) }, icono('more_vert')) : null);
      /* --- Tablero --- */
      if (!N.cargada) {
        e.tablero.replaceChildren(h('div', { class: 'tarjeta notas-vacio', role: 'status' }, icono(N.error ? 'cloud_off' : 'hourglass_empty'), h('p', { text: N.error ? 'No se pudo cargar Notas. Revisa tu conexión.' : 'Cargando tus notas…' })));
        return;
      }
      if (!t) {
        e.tablero.replaceChildren(h('div', { class: 'tarjeta notas-vacio' }, icono('sticky_note_2'), h('h3', { class: 'calv__titulo', text: 'Crea tu primer tablero' }),
          h('p', { text: 'Un tablero es como un panel de Trello: columnas (Pendiente, En curso, Hecho…) con tarjetas adentro. Solo tú lo ves.' }),
          h('button', { class: 'btn btn--yo', type: 'button', onclick: nuevoTablero }, icono('add'), 'Crear tablero')));
        return;
      }
      const cols = columnasDe(t.id), vivos = new Set();
      const nodos = cols.map((c) => elColumna(c, vivos));
      e.tablero.replaceChildren(...nodos, h('button', { class: 'notas-col--nueva', type: 'button', onclick: () => nuevaColumna(t) }, icono('add'), cols.length ? 'Añadir columna' : 'Añadir la primera columna'));
      for (const k of [...N.cache.keys()]) if (!vivos.has(k)) N.cache.delete(k);   // tarjetas que ya no están: se olvidan
      e.tablero.scrollLeft = izq;
    }

    /* Una columna con sus tarjetas */
    function elColumna(c, vivos) {
      const lista = h('div', { class: 'notas-col__lista' }, tarjetasDe(c.id).map((t) => elTarjeta(t, vivos)));
      const sec = h('section', { class: 'notas-col', 'data-col': c.id, 'aria-label': `Columna ${c.nombre}` },
        h('div', { class: 'notas-col__cab' },
          h('span', { class: 'nota-asa', role: 'button', 'aria-label': 'Arrastrar la columna', title: 'Arrastra para mover la columna', onpointerdown: (ev) => arrastre(ev, 'columna', sec, c) }, icono('drag_indicator')),
          h('h3', { class: 'notas-col__nombre', text: c.nombre }),
          h('span', { class: 'notas-col__n', text: String(lista.children.length), title: 'Tarjetas en la columna' }),
          h('button', { class: 'btn-icono', type: 'button', 'aria-label': `Opciones de la columna ${c.nombre}`, title: 'Opciones de la columna', onclick: (ev) => menuColumna(ev.currentTarget, c) }, icono('more_vert'))),
        lista,
        h('button', { class: 'notas-col__nueva', type: 'button', onclick: () => M.nuevaTarjeta(c.id) }, icono('add'), h('span', { text: 'Añadir tarjeta' })));
      return sec;
    }

    /* "Mar 14" / "14 feb 2027" (con año solo si no es el actual) */
    function fechaCorta(f) {
      const [a, m, d] = f.split('-').map(Number), hoy = new Date();
      return `${d} ${MESES[m - 1]}${a !== hoy.getFullYear() ? ' ' + a : ''}`;
    }
    /* Una tarjeta. Si ya se había dibujado y no cambió nada se REUSA el mismo elemento (no parpadea ni vuelve a cargar sus imágenes) */
    const firmaDe = (t) => JSON.stringify([t.tipo, t.titulo, t.texto, t.url, t.datos, t.imagen, M.hoyISO()]);
    function elTarjeta(t, vivos) {
      vivos.add(t.id);
      const firma = firmaDe(t), previo = N.cache.get(t.id);
      if (previo && previo.firma === firma) { previo.el.classList.remove('nota-tarjeta--hueco'); return previo.el; }
      const venc = t.vence && t.vence < M.hoyISO(), exp = M.expirado(t), actual = () => tarjeta(t.id) || t;   // actual(): la versión vigente (la tarjeta se puede reemplazar por la del servidor sin volver a dibujarse)
      const el = h('article', { class: 'nota-tarjeta' + (N.entran.has(t.id) ? ' entra' : ''), 'data-id': t.id, 'data-autor': t.autor, 'data-etq': t.etiqueta || 0, 'data-expirado': exp ? '' : null },
        h('div', { class: 'nota-tarjeta__etq', 'aria-hidden': 'true', title: t.etiqueta ? `Etiqueta ${ETQ_NOMBRE[t.etiqueta - 1]}` : null }),
        h('div', { class: 'nota-tarjeta__barra' },
          h('span', { class: 'nota-asa', role: 'button', 'aria-label': 'Arrastrar la tarjeta', title: 'Arrastra para mover la tarjeta', onpointerdown: (ev) => arrastre(ev, 'tarjeta', el, actual()) }, icono('drag_indicator')),
          h('div', { class: 'nota-tarjeta__marcas' },
            h('span', { class: 'nota-chip', title: 'Tipo de tarjeta' }, icono(M.tipos[t.tipo].icono), h('span', { text: M.tipos[t.tipo].nombre })),
            exp ? h('span', { class: 'post__expirado', role: 'status' }, icono('event_busy'), h('span', { text: 'Expirado' })) : null,
            t.vence ? h('span', { class: 'nota-chip' + (venc ? ' nota-chip--vencida' : ''), title: venc ? 'Fecha límite vencida' : 'Fecha límite' }, icono(venc ? 'event_busy' : 'event'), h('span', { text: fechaCorta(t.vence) })) : null),
          h('button', { class: 'btn-icono', type: 'button', 'aria-label': 'Opciones de la tarjeta', title: 'Opciones de la tarjeta', onclick: (ev) => menuTarjeta(ev.currentTarget, actual()) }, icono('more_vert'))),
        h('div', { class: 'nota-tarjeta__cuerpo' }, M.cuerpoPost(t)));   // el cuerpo lo dibuja el mismo código del muro
      N.cache.set(t.id, { firma, el }); N.entran.delete(t.id);
      return el;
    }
    /* Vuelve a dibujar UNA tarjeta en su lugar (al tildar un elemento, cambiar un día, votar o recibir la versión definitiva del servidor) */
    function pintarTarjeta(t) {
      const viejo = N.cache.get(t.id), vivos = new Set();
      if (!viejo || !viejo.el.isConnected) { pintar(); return; }
      const nuevo = elTarjeta(t, vivos);
      if (nuevo !== viejo.el) viejo.el.replaceWith(nuevo);
    }

    /* =========================================================================================================
       MENÚS FLOTANTES (tarjeta, columna, tablero)
       ========================================================================================================= */
    let menuAbierto = null, recienCerradoPor = null;
    function cerrarMenu() {
      if (!menuAbierto) return;
      menuAbierto.el.remove(); document.removeEventListener('pointerdown', menuAbierto.fuera, true); window.removeEventListener('resize', cerrarMenu); window.removeEventListener('scroll', menuAbierto.scroll, true);
      menuAbierto = null;
    }
    /* ops = [{ icono, texto, peligro?, desactivada?, titulo?, accion }] · una op con "titulo" es un rótulo (no se toca) · una op con "sub" abre otra lista dentro del mismo menú */
    function menu(ancla, ops) {
      if (recienCerradoPor === ancla) { recienCerradoPor = null; return; }   // tocar otra vez el botón del menú abierto lo cierra (no lo vuelve a abrir)
      cerrarMenu();
      const el = h('div', { class: 'notas-menu', role: 'menu' });
      const fuera = (ev) => { if (!el.contains(ev.target)) { cerrarMenu(); if (ancla.contains(ev.target)) { recienCerradoPor = ancla; setTimeout(() => { recienCerradoPor = null; }, 350); } } };
      const abrio = Date.now();
      /* Al desplazarse la pantalla el menú se cierra (queda flotando en otro lado); pero el desplazamiento que el propio navegador hace al tocar el botón
         (por ejemplo, centrar una columna a medio ver) termina justo después de abrirlo: ese se ignora durante un instante */
      const scroll = (ev) => { if (Date.now() - abrio < 450) return; if (!el.contains(ev.target)) cerrarMenu(); };
      const llenar = (lista) => {
        el.replaceChildren(...lista.map((o) => o.titulo ? h('div', { class: 'notas-menu__titulo', text: o.titulo }) :
          h('button', { class: 'notas-menu__op' + (o.peligro ? ' notas-menu__op--peligro' : ''), type: 'button', role: 'menuitem', disabled: !!o.desactivada,
            onclick: () => { if (o.sub) { llenar(o.sub()); colocar(); } else { cerrarMenu(); o.accion(); } } }, icono(o.icono || 'chevron_right'), h('span', { text: o.texto }))));
      };
      const colocar = () => {
        const r = ancla.getBoundingClientRect(), w = el.offsetWidth, alto = el.offsetHeight, margen = 8;
        let x = Math.min(Math.max(margen, r.right - w), innerWidth - w - margen), y = r.bottom + 4;
        if (y + alto > innerHeight - margen) y = Math.max(margen, r.top - alto - 4);   // si no entra abajo se abre hacia arriba
        el.style.left = `${x}px`; el.style.top = `${y}px`;
      };
      llenar(ops); document.body.append(el); colocar();
      menuAbierto = { el, fuera, scroll };
      document.addEventListener('pointerdown', fuera, true); window.addEventListener('resize', cerrarMenu); window.addEventListener('scroll', scroll, true);
    }
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && menuAbierto) { cerrarMenu(); ev.stopPropagation(); } }, true);

    function menuTarjeta(ancla, t) {
      menu(ancla, [
        { icono: 'edit', texto: 'Editar', accion: () => M.editarTarjeta(t) },
        { icono: 'drive_file_move', texto: 'Mover a…', sub: () => opcionesMover(t) },
        { icono: 'delete', texto: 'Borrar', peligro: true, accion: () => borrarTarjeta(t) }]);
    }
    /* Destinos para "Mover a…": cada columna de cada tablero (con el nombre del tablero como rótulo si hay más de uno) */
    function opcionesMover(t) {
      const ops = [], varios = N.datos.tableros.length > 1;
      N.datos.tableros.slice().sort(ordenar).forEach((tb) => {
        const cols = columnasDe(tb.id); if (!cols.length) return;
        if (varios) ops.push({ titulo: tb.nombre });
        cols.forEach((c) => ops.push({ icono: c.id === t.columna ? 'check' : 'view_column', texto: c.nombre, desactivada: c.id === t.columna, accion: () => moverTarjetaA(t, c.id) }));
      });
      return ops.length ? ops : [{ titulo: 'No hay otras columnas' }];
    }
    function menuColumna(ancla, c) {
      const cols = columnasDe(c.tablero), i = cols.findIndex((x) => x.id === c.id);
      menu(ancla, [
        { icono: 'edit', texto: 'Renombrar', accion: () => pedirNombre({ titulo: 'Renombrar la columna', etiqueta: 'Nombre de la columna', valor: c.nombre, boton: 'Guardar', alAceptar: (n) => renombrar('columnas', c, n) }) },
        { icono: 'arrow_back', texto: 'Mover a la izquierda', desactivada: i <= 0, accion: () => moverColumnaA(c, i - 1) },
        { icono: 'arrow_forward', texto: 'Mover a la derecha', desactivada: i < 0 || i >= cols.length - 1, accion: () => moverColumnaA(c, i + 1) },
        { icono: 'delete', texto: 'Borrar la columna', peligro: true, accion: () => borrarColumna(c) }]);
    }
    function menuTablero(ancla, t) {
      const tabs = N.datos.tableros.slice().sort(ordenar), i = tabs.findIndex((x) => x.id === t.id);
      menu(ancla, [
        { icono: 'edit', texto: 'Renombrar el tablero', accion: () => pedirNombre({ titulo: 'Renombrar el tablero', etiqueta: 'Nombre del tablero', valor: t.nombre, boton: 'Guardar', alAceptar: (n) => renombrar('tableros', t, n) }) },
        { icono: 'arrow_back', texto: 'Mover a la izquierda', desactivada: i <= 0, accion: () => moverTableroA(t, i - 1) },
        { icono: 'arrow_forward', texto: 'Mover a la derecha', desactivada: i < 0 || i >= tabs.length - 1, accion: () => moverTableroA(t, i + 1) },
        { icono: 'delete', texto: 'Borrar el tablero', peligro: true, accion: () => borrarTablero(t) }]);
    }

    /* =========================================================================================================
       VENTANA PARA PONERLE NOMBRE (tablero o columna)
       ========================================================================================================= */
    let alAceptarNombre = null;
    function pedirNombre({ titulo, etiqueta, valor = '', boton = 'Crear', alAceptar }) {
      $('nombreTitulo').textContent = titulo; $('nombreEtiqueta').textContent = etiqueta; $('nombreBoton').textContent = boton;
      $('nombreCampo').value = valor; $('errorNombre').textContent = ''; alAceptarNombre = alAceptar;
      M.abrirModal($('modalNombre'));
      setTimeout(() => { if (!$('modalNombre').hidden) { $('nombreCampo').focus({ preventScroll: true }); $('nombreCampo').select(); } }, 340);
    }
    $('formNombre').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const n = $('nombreCampo').value.replace(/\s+/g, ' ').trim();
      if (!n) return void M.falta('nombreCampo', 'Escribe un nombre.', $('errorNombre'));
      const fn = alAceptarNombre; alAceptarNombre = null; M.cerrarModal($('modalNombre')); if (fn) fn(n);
    });
    document.querySelectorAll('#modalNombre [data-cerrar]').forEach((b) => b.addEventListener('click', () => M.cerrarModal($('modalNombre'))));
    $('modalNombre').addEventListener('mousedown', (ev) => { if (ev.target === $('modalNombre')) M.cerrarModal($('modalNombre')); });

    /* =========================================================================================================
       ACCIONES (tableros, columnas, tarjetas): se aplican ya en pantalla y se mandan al servidor
       ========================================================================================================= */
    const ahora = () => Date.now();
    const siguienteOrden = (lista) => (lista.length ? Math.max(...lista.map((x) => x.orden)) : 0) + PASO;

    function nuevoTablero() {
      pedirNombre({ titulo: 'Nuevo tablero', etiqueta: 'Nombre del tablero', boton: 'Crear', alAceptar: (nombre) => {
        const id = M.uuid(), orden = siguienteOrden(N.datos.tableros), t = { id, nombre, orden, creado: ahora(), actualizado: ahora() };
        N.datos.tableros.push(t); elegirTablero(id);
        encolar(async () => { await api('/notas/tableros', { metodo: 'POST', cuerpo: { id, nombre, orden } }); }, 'No se pudo crear el tablero');
      } });
    }
    function nuevaColumna(t) {
      pedirNombre({ titulo: 'Nueva columna', etiqueta: 'Nombre de la columna', boton: 'Añadir', alAceptar: (nombre) => {
        const id = M.uuid(), orden = siguienteOrden(columnasDe(t.id)), c = { id, tablero: t.id, nombre, orden, creado: ahora(), actualizado: ahora() };
        N.datos.columnas.push(c); pintar();
        N.el.tablero.scrollTo({ left: N.el.tablero.scrollWidth, behavior: 'smooth' });   // se ve la columna recién creada
        encolar(async () => { await api('/notas/columnas', { metodo: 'POST', cuerpo: { id, tablero: t.id, nombre, orden } }); }, 'No se pudo crear la columna');
      } });
    }
    function renombrar(tipo, obj, nombre) {      // tipo: 'tableros' | 'columnas'
      if (obj.nombre === nombre) return;
      obj.nombre = nombre; pintar();
      encolar(async () => { await api(`/notas/${tipo}/${obj.id}`, { metodo: 'PUT', cuerpo: { nombre } }); }, 'No se pudo cambiar el nombre');
    }
    async function borrarTablero(t) {
      const n = N.datos.tarjetas.filter((x) => x.tablero === t.id).length;
      if (!(await M.confirmar({ titulo: `¿Borrar «${t.nombre}»?`, texto: n ? `Se borran sus columnas y sus ${n} tarjetas (también sus fechas del calendario). No se puede deshacer.` : 'Se borra el tablero con sus columnas. No se puede deshacer.', boton: 'Borrar', icono: 'delete' }))) return;
      N.datos.tarjetas = N.datos.tarjetas.filter((x) => x.tablero !== t.id); N.datos.columnas = N.datos.columnas.filter((x) => x.tablero !== t.id); N.datos.tableros = N.datos.tableros.filter((x) => x.id !== t.id);
      asegurarActivo(); pintar(); M.alCambiarDias();
      encolar(async () => { await api(`/notas/tableros/${t.id}`, { metodo: 'DELETE' }); M.alCambiarDias(); }, 'No se pudo borrar el tablero');
    }
    async function borrarColumna(c) {
      const n = tarjetasDe(c.id).length;
      if (!(await M.confirmar({ titulo: `¿Borrar la columna «${c.nombre}»?`, texto: n ? `Se borran también sus ${n} tarjetas (y sus fechas del calendario). No se puede deshacer.` : 'Se borra la columna. No se puede deshacer.', boton: 'Borrar', icono: 'delete' }))) return;
      N.datos.tarjetas = N.datos.tarjetas.filter((x) => x.columna !== c.id); N.datos.columnas = N.datos.columnas.filter((x) => x.id !== c.id); pintar(); M.alCambiarDias();
      encolar(async () => { await api(`/notas/columnas/${c.id}`, { metodo: 'DELETE' }); M.alCambiarDias(); }, 'No se pudo borrar la columna');
    }
    async function borrarTarjeta(t) {
      if (!(await M.confirmar({ titulo: '¿Borrar la tarjeta?', texto: 'Se borra para siempre (y también sus fechas del calendario).', boton: 'Borrar', icono: 'delete' }))) return;
      const el = N.cache.get(t.id);
      N.datos.tarjetas = N.datos.tarjetas.filter((x) => x.id !== t.id);
      if (el && el.el.isConnected) { el.el.classList.add('sale'); setTimeout(pintar, 240); } else pintar();   // sale con animación y después se redibuja
      encolar(async () => { await api(`/notas/tarjetas/${t.id}`, { metodo: 'DELETE' }); M.alCambiarDias(); }, 'No se pudo borrar la tarjeta');
    }

    /* Mover: nuevo lugar (columna + orden) para una tarjeta. Si los vecinos quedaron pegados (sin número entre medio) se vuelven a numerar */
    function colocarTarjeta(t, colId, antes, despues) {
      const c = columna(colId); if (!c) return;
      const lista = tarjetasDe(colId).filter((x) => x.id !== t.id);
      const a = antes ? antes.orden : null, b = despues ? despues.orden : null;
      t.columna = colId; t.tablero = c.tablero;
      if (a != null && b != null && Math.abs(b - a) < 1e-6) {                  // sin lugar entre los dos: se renumera toda la columna
        const final = [...lista.filter((x) => x.orden <= a), t, ...lista.filter((x) => x.orden > a)];
        final.forEach((x, i) => { x.orden = (i + 1) * PASO; });
        final.forEach((x) => encolar(async () => { await api(`/notas/tarjetas/${x.id}`, { metodo: 'PUT', cuerpo: { columna: x.columna, orden: x.orden } }); }, 'No se pudo mover la tarjeta'));
      } else {
        t.orden = ordenEntre(a, b);
        const { id, columna: col, orden } = t;
        encolar(async () => { adoptar((await api(`/notas/tarjetas/${id}`, { metodo: 'PUT', cuerpo: { columna: col, orden } })).tarjeta); }, 'No se pudo mover la tarjeta');
      }
    }
    function moverTarjetaA(t, colId) {                      // desde el menú "Mover a…": va al final de esa columna (y si es de otro tablero se abre ese tablero)
      const lista = tarjetasDe(colId), c = columna(colId);
      colocarTarjeta(t, colId, lista[lista.length - 1] || null, null);
      if (c && c.tablero !== N.activo) elegirTablero(c.tablero); else pintar();
    }
    function moverColumnaA(c, indice) {                     // desde el menú: a la posición "indice" entre las columnas del tablero
      const cols = columnasDe(c.tablero).filter((x) => x.id !== c.id);
      const antes = cols[indice - 1] || null, despues = cols[indice] || null;
      ordenarItem('columnas', c, antes, despues, cols);
    }
    function moverTableroA(t, indice) {
      const tabs = N.datos.tableros.slice().sort(ordenar).filter((x) => x.id !== t.id);
      ordenarItem('tableros', t, tabs[indice - 1] || null, tabs[indice] || null, tabs);
    }
    /* Pone un tablero / columna entre dos vecinos (misma regla que las tarjetas) y lo manda al servidor */
    function ordenarItem(tipo, obj, antes, despues, resto) {
      const a = antes ? antes.orden : null, b = despues ? despues.orden : null;
      if (a != null && b != null && Math.abs(b - a) < 1e-6) {
        const final = resto.slice(); final.splice(antes ? final.indexOf(antes) + 1 : 0, 0, obj);
        final.forEach((x, i) => { x.orden = (i + 1) * PASO; });
        final.forEach((x) => encolar(async () => { await api(`/notas/${tipo}/${x.id}`, { metodo: 'PUT', cuerpo: { orden: x.orden } }); }, 'No se pudo mover'));
      } else {
        obj.orden = ordenEntre(a, b); const { id, orden } = obj;
        encolar(async () => { await api(`/notas/${tipo}/${id}`, { metodo: 'PUT', cuerpo: { orden } }); }, 'No se pudo mover');
      }
      pintar();
    }

    /* ----- Tarjetas: crear y editar (las llama script.js cuando se envía el formulario de "Nueva publicación" en modo Notas) -----
       cuerpo = lo mismo que se manda al muro + etiqueta (0…8) y vence ('' o 'AAAA-MM-DD'). */
    function guardarTarjeta({ columna: colId, tarjeta: previa, cuerpo, foto }) {
      if (previa) {                                                          // ----- editar -----
        const t = tarjeta(previa.id); if (!t) return;
        const q = M.aplicarEdicion(t, cuerpo, ahora());
        aplicarExtras(q, cuerpo); q._nota = true;
        Object.assign(t, q); pintarTarjeta(t);
        const envio = { titulo: cuerpo.titulo, texto: cuerpo.texto, etiqueta: cuerpo.etiqueta, vence: cuerpo.vence };
        if (cuerpo.url !== undefined) envio.url = cuerpo.url;
        if (cuerpo.datos && Object.keys(cuerpo.datos).length) envio.datos = cuerpo.datos;
        if (cuerpo.imagenes) envio.imagenes = cuerpo.imagenes;
        encolar(async () => { adoptar((await api(`/notas/tarjetas/${t.id}`, { metodo: 'PUT', cuerpo: envio })).tarjeta); M.alCambiarDias(); }, 'No se pudieron guardar los cambios');
        return;
      }
      const c = columna(colId); if (!c) { avisar('La columna ya no existe.', 'error'); return; }   // ----- crear -----
      const id = M.uuid(), orden = siguienteOrden(tarjetasDe(colId)), p = M.postLocal(id, cuerpo, M.yo(), ahora());
      const t = Object.assign(p, { tablero: c.tablero, columna: colId, orden, imagen: cuerpo.tipo === 'foto', _nota: true });
      aplicarExtras(t, cuerpo);
      if (cuerpo.tipo === 'foto' && foto) M.fotosLocales.set(id, foto.dataUrl);   // la foto se ve ya mismo con la copia local
      N.datos.tarjetas.push(t); N.entran.add(id);
      if (c.tablero !== N.activo) elegirTablero(c.tablero); else pintar();
      const nueva = N.el.tablero.querySelector(`[data-id="${id}"]`); if (nueva) nueva.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      encolar(async () => { adoptar((await api('/notas/tarjetas', { metodo: 'POST', cuerpo: { ...cuerpo, id, columna: colId, orden } })).tarjeta); M.alCambiarDias(); }, 'No se pudo guardar la tarjeta');
    }
    /* Lo que arma el servidor y postLocal no sabe: etiqueta, fecha límite (en listas y encuestas es la misma "limite") y sin los datos propios del muro */
    function aplicarExtras(t, cuerpo) {
      const d = t.datos || (t.datos = {});
      delete d.corazones; delete d.categorias; delete d.editado; delete d.editores; delete d.compartido;
      t.etiqueta = cuerpo.etiqueta || 0; t.vence = cuerpo.vence || '';
      if (t.etiqueta) d.etiqueta = t.etiqueta; else delete d.etiqueta;
      if (t.vence) d.vence = t.vence; else delete d.vence;
      if (t.tipo === 'lista' || t.tipo === 'encuesta') { if (t.vence) d.limite = t.vence; else delete d.limite; }
    }

    /* ----- Toques dentro de una tarjeta (los llama el código del muro cuando la tarjeta es de Notas) ----- */
    function tocarItem(p, i, hecho) {
      const t = tarjeta(p.id); if (!t || !t.datos.items || !t.datos.items[i]) return;
      const it = t.datos.items[i]; it.hecho = !!hecho; if (hecho) it.por = M.yo(); else delete it.por;
      pintarTarjeta(t);
      encolar(async () => { adoptar((await api(`/notas/tarjetas/${t.id}`, { metodo: 'PUT', cuerpo: { accion: 'item', indice: i, hecho: !!hecho } })).tarjeta); }, 'No se pudo guardar el cambio');
    }
    function tocarDia(p, fecha) {
      const t = tarjeta(p.id); if (!t || t.tipo !== 'plan') return;
      const d = M.clonarDias(t.datos), sig = d.dias.some((x) => x.f === fecha) ? M.siguienteEstadoDia(d, fecha) : null;
      if (!sig || !M.ponerEstadoDiaLocal(d, fecha, sig)) return;
      t.datos.dias = d.dias; t.datos.antes = d.antes; pintarTarjeta(t);
      encolar(async () => { adoptar((await api(`/notas/tarjetas/${t.id}`, { metodo: 'PUT', cuerpo: { accion: 'dia', cambios: [{ fecha, estado: sig }] } })).tarjeta); M.alCambiarDias(); }, 'No se pudo guardar el cambio');
    }
    function accion(p, cuerpo) {                   // en Notas solo hay votos (corazones, comentarios y fijar no existen)
      if (cuerpo.accion !== 'voto') return;
      const t = tarjeta(p.id); if (!t || !t.datos.opciones || !t.datos.opciones[cuerpo.opcion]) return;
      if (t.datos.limite && t.datos.limite < M.hoyISO()) return;
      const yo = M.yo(), op = t.datos.opciones[cuerpo.opcion], ya = op.votos.includes(yo);
      t.datos.opciones.forEach((o) => { o.votos = o.votos.filter((x) => x !== yo); }); if (!ya) op.votos.push(yo);
      pintarTarjeta(t);
      encolar(async () => { adoptar((await api(`/notas/tarjetas/${t.id}`, { metodo: 'PUT', cuerpo: { accion: 'voto', opcion: cuerpo.opcion } })).tarjeta); }, 'No se pudo guardar el voto');
    }

    /* =========================================================================================================
       ARRASTRAR (tarjetas entre columnas, columnas entre sí)
       Qué hace: se agarra el asa ⋮⋮ (con el dedo o el mouse); una copia sigue al puntero y el original queda como "hueco" que se va moviendo al lugar donde caería.
       Cerca de los bordes el tablero y la página se desplazan solos. Al soltar se guarda el nuevo lugar. Con Esc o si se interrumpe, todo vuelve a como estaba.
       ========================================================================================================= */
    function arrastre(ev, tipo, elem, modelo) {
      if (ev.button !== undefined && ev.button !== 0) return;
      ev.preventDefault();
      cerrarMenu();
      const asa = ev.currentTarget, r = elem.getBoundingClientRect(), tab = N.el.tablero;
      const D = { pid: ev.pointerId, x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, dx: ev.clientX - r.left, dy: ev.clientY - r.top, w: r.width, h: r.height, fantasma: null, hueco: null, raf: 0 };
      /* El original (que tiene el asa donde está el dedo) NO se mueve de lugar mientras se arrastra: si se cambiara de lugar en el DOM el navegador soltaría el puntero y se perdería el arrastre.
         Se esconde y, en su lugar, se desplaza un "hueco" (copia vacía) que marca dónde va a caer. Siguiente hermano visible = el que sigue sin contar el original escondido. */
      const sigDe = (x) => { let n = x.nextElementSibling; if (n === elem) n = n.nextElementSibling; return n; };
      try { asa.setPointerCapture(ev.pointerId); } catch (e) { /* algunos navegadores no lo permiten: el movimiento se oye igual en el documento */ }
      const columnas = () => [...tab.querySelectorAll(':scope > .notas-col[data-col]')].filter((x) => x !== elem);   // (el hueco no tiene data-col: no cuenta)

      /* Dónde cae el puntero: se mueve el "hueco" (el elemento original) a ese lugar */
      function ubicar() {
        if (tipo === 'tarjeta') {
          /* la columna más cercana en horizontal (si el puntero está entre dos, la más cercana) */
          const todas = [...tab.querySelectorAll(':scope > .notas-col[data-col]')];
          let col = null, mejor = Infinity;
          todas.forEach((c) => { const b = c.getBoundingClientRect(), d = D.x < b.left ? b.left - D.x : D.x > b.right ? D.x - b.right : 0; if (d < mejor) { mejor = d; col = c; } });
          if (!col) return;
          const lista = col.querySelector('.notas-col__lista'), otras = [...lista.children].filter((x) => x !== elem && x !== D.hueco);
          const ref = otras.find((x) => { const b = x.getBoundingClientRect(); return D.y < b.top + b.height / 2; }) || null;
          if (D.hueco.parentNode !== lista || sigDe(D.hueco) !== ref) lista.insertBefore(D.hueco, ref);
        } else {
          const otras = columnas(), nueva = tab.querySelector(':scope > .notas-col--nueva');
          const ref = otras.find((x) => { const b = x.getBoundingClientRect(); return D.x < b.left + b.width / 2; }) || nueva;
          if (sigDe(D.hueco) !== ref) tab.insertBefore(D.hueco, ref);
        }
      }
      /* Desplazamiento automático cerca de los bordes (el tablero a los lados, la página arriba y abajo) */
      function bucle() {
        const b = tab.getBoundingClientRect(), borde = 56, vel = (cerca) => Math.round(4 + 16 * Math.min(1, cerca / borde));
        if (D.x < b.left + borde) tab.scrollLeft -= vel(b.left + borde - D.x); else if (D.x > b.right - borde) tab.scrollLeft += vel(D.x - (b.right - borde));
        if (D.y < 72) window.scrollBy(0, -vel(72 - D.y)); else if (D.y > innerHeight - 72) window.scrollBy(0, vel(D.y - (innerHeight - 72)));
        ubicar(); D.raf = requestAnimationFrame(bucle);
      }
      function empezar() {
        N.arrastrando = true;
        D.fantasma = elem.cloneNode(true); D.fantasma.classList.add('nota-fantasma'); D.fantasma.classList.remove('entra'); D.fantasma.style.width = `${D.w}px`; D.fantasma.removeAttribute('data-id');
        document.body.append(D.fantasma); document.body.classList.add('notas-arrastrando'); tab.classList.add('notas-tablero--arrastrando');
        D.hueco = elem.cloneNode(true); D.hueco.removeAttribute('data-id'); D.hueco.removeAttribute('data-col'); D.hueco.setAttribute('aria-hidden', 'true');
        D.hueco.classList.add(tipo === 'tarjeta' ? 'nota-tarjeta--hueco' : 'notas-col--hueco'); D.hueco.classList.remove('entra', 'sale');
        elem.after(D.hueco); elem.hidden = true;                          // el hueco ocupa el lugar del original (que queda escondido pero en su sitio)
        D.raf = requestAnimationFrame(bucle);
      }
      function mover(e) {
        if (e.pointerId !== D.pid) return;
        D.x = e.clientX; D.y = e.clientY;
        if (!D.fantasma) { if (Math.hypot(D.x - D.x0, D.y - D.y0) < 5) return; empezar(); }
        D.fantasma.style.left = `${D.x - D.dx}px`; D.fantasma.style.top = `${D.y - D.dy}px`;
        e.preventDefault();
      }
      function limpiar() {
        cancelAnimationFrame(D.raf); document.removeEventListener('pointermove', mover); document.removeEventListener('pointerup', soltar); document.removeEventListener('pointercancel', cancelar); document.removeEventListener('keydown', tecla, true);
        try { asa.releasePointerCapture(D.pid); } catch (e) { /* ya estaba suelto */ }
        if (D.fantasma) D.fantasma.remove();
        if (D.hueco) D.hueco.remove();
        elem.hidden = false;
        document.body.classList.remove('notas-arrastrando'); tab.classList.remove('notas-tablero--arrastrando');
        N.arrastrando = false;
      }
      function cancelar() { const movio = !!D.fantasma; limpiar(); if (movio) pintar(); }          // todo vuelve a como estaba (se redibuja desde los datos)
      function tecla(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancelar(); } }
      function soltar(e) {
        if (e.pointerId !== D.pid) return;
        if (!D.fantasma) { limpiar(); return; }                                                    // fue un toque sin mover: no pasa nada
        ubicar();
        if (tipo === 'tarjeta') {
          const lista = D.hueco.parentNode, colEl = lista.closest('.notas-col'), colId = colEl.dataset.col;   // (la lista donde quedó el hueco, no la del original escondido)
          const vecinos = [...lista.children].filter((x) => x !== elem), i = vecinos.indexOf(D.hueco);   // (sin el original escondido; el hueco marca dónde cae)
          const idDe = (x) => (x ? tarjeta(x.dataset.id) : null);
          const antes = idDe(vecinos[i - 1]), despues = idDe(vecinos[i + 1]);
          limpiar();
          if (!(modelo.columna === colId && (!antes || antes.orden < modelo.orden) && (!despues || despues.orden > modelo.orden))) colocarTarjeta(modelo, colId, antes, despues);   // si quedó donde estaba no se guarda nada
          pintar();
        } else {
          const vecinos = [...tab.children].filter((x) => x === D.hueco || (x !== elem && x.matches('.notas-col[data-col]'))), i = vecinos.indexOf(D.hueco);
          const antes = i > 0 ? columna(vecinos[i - 1].dataset.col) : null, despues = vecinos[i + 1] ? columna(vecinos[i + 1].dataset.col) : null;
          const resto = columnasDe(modelo.tablero).filter((x) => x.id !== modelo.id);
          limpiar();
          if (!((!antes || antes.orden < modelo.orden) && (!despues || despues.orden > modelo.orden))) ordenarItem('columnas', modelo, antes, despues, resto); else pintar();
        }
      }
      /* Los eventos se escuchan en document (no en el asa): así llegan aunque el navegador suelte el puntero al redibujar */
      document.addEventListener('pointermove', mover); document.addEventListener('pointerup', soltar); document.addEventListener('pointercancel', cancelar); document.addEventListener('keydown', tecla, true);
    }

    /* =========================================================================================================
       ENTRADAS DESDE AFUERA
       ========================================================================================================= */
    /* El botón "+" de la pantalla: tarjeta nueva en la primera columna (si todavía no hay tablero o columna, se empieza por ahí) */
    function nuevaTarjeta() {
      const t = tablero();
      if (!t) { nuevoTablero(); return; }
      const cols = columnasDe(t.id);
      if (!cols.length) { nuevaColumna(t); return; }
      M.nuevaTarjeta(cols[0].id);
    }
    /* Ir a una tarjeta (desde el calendario): abre su tablero, la muestra y la resalta */
    async function irATarjeta(id) {
      if (!N.cargada) await cargar(true);
      const t = tarjeta(id); if (!t) { avisar('Esa tarjeta ya no existe.', 'error'); return; }
      if (t.tablero !== N.activo) elegirTablero(t.tablero); else pintar();
      setTimeout(() => {
        const el = N.el.tablero && N.el.tablero.querySelector(`[data-id="${id}"]`); if (!el) return;
        el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
        el.classList.remove('nota-tarjeta--resalta'); void el.offsetWidth; el.classList.add('nota-tarjeta--resalta');
        setTimeout(() => el.classList.remove('nota-tarjeta--resalta'), 2600);
      }, 120);
    }
    function mostrar() {
      armar(); N.visible = true; pintar(); cargar(true);
      clearInterval(N.timer); N.timer = setInterval(() => { if (document.visibilityState === 'visible') cargar(); }, REFRESCO);
      window.scrollTo({ top: 0 });
    }
    function ocultar() { N.visible = false; clearInterval(N.timer); cerrarMenu(); }
    document.addEventListener('visibilitychange', () => { if (N.visible && document.visibilityState === 'visible') cargar(); });
    window.addEventListener('online', () => { if (N.visible) cargar(); });
    /* Al cambiar de identidad todo empieza limpio (lo de la sesión anterior no se muestra ni se manda) */
    function reiniciar() {
      N.sesion++; N.gen++; N.datos = { tableros: [], columnas: [], tarjetas: [] }; N.activo = ''; N.cargada = false; N.error = false; N.firma = ''; N.pend = 0; N.cola = Promise.resolve(); N.cache.clear(); N.entran.clear(); ocultar();
      if (N.armada) N.el.tablero.replaceChildren();
    }
    return { mostrar, ocultar, nuevaTarjeta, irATarjeta, guardarTarjeta, tocarItem, tocarDia, accion, alIniciarSesion: reiniciar, alCerrarSesion: reiniciar, hayPendientes: () => N.pend > 0 };
  }
  window.Notas = { iniciar };
})();
