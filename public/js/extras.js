/* ============================================================================================================
   NUESTRO MURO — extras.js (NUEVO v3.4)
   Qué hace: todo lo "extra" de la v3.4, separado de script.js para que ese archivo no siga creciendo:
     · Cumpleaños: animación de torta con el fondo brillando del color de quien cumple (M 18/02 "Mely", xB 10/12 "Bruca"); una vez por día, sin sonido, se cierra sola.
     · Banner de días importantes (hoy y, más chico, mañana) debajo de la barra superior; tocarlo abre ese día en el calendario.
     · "Un día como hoy": recuerdos de publicaciones de hace 1, 2… meses (o años) y los "mesiversarios" (días 3 y 27 de cada mes).
     · Estadísticas: corazones, publicaciones, comentarios, ediciones, uso de la app, récords, con barras enfrentadas (M azul arriba, xB rojo abajo).
     · Registro de uso (cuántas veces entra cada uno y cuánto tiempo tiene la app a la vista) para esas estadísticas.
     · "¿Qué hacemos hoy?": lista de ideas compartida con sorteo.
     · Álbum de fotos: todas las fotos del muro y de los perfiles juntas.
     · [v3.5] Logros: pantalla de logros de cada persona (se reinician cada año, con logros ocultos), contenedor con barra de progreso y racha para el perfil, y el aviso
       estilo trofeo (arriba, con sonido) cuando se desbloquea uno.
   Cómo se conecta: script.js llama a Extras.iniciar(puente) y recibe un objeto con mostrar(vista), ocultar(), alIniciarSesion(), alCerrarSesion()…
   Se carga ANTES que script.js. Los colores salen de variables del CSS (nunca se escribe un color a mano) y los iconos son de Material Symbols.
   ============================================================================================================ */
(function () {
  'use strict';

  /* ---------- Datos fijos de la pareja ---------- */
  const CUMPLE = { M: { dia: 18, mes: 2, nombre: 'Mely' }, xB: { dia: 10, mes: 12, nombre: 'Bruca' } };   // cumpleaños de cada uno (el texto de la animación usa estos nombres)
  const NOMBRE = { M: 'Mely', xB: 'Bruu' };                                                            // cómo se llama a cada uno en el resto de la app (igual que la escena de inicio)
  const HITOS = { hablar: { f: '2026-07-03', texto: 'desde que empezamos a hablar', corto: 'Hablando', icono: 'forum' },
    pareja: { f: '2026-09-27', texto: 'desde que somos pareja', corto: 'En pareja', icono: 'favorite' } };
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const MESES_LARGOS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const TIPOS = { nota: ['sticky_note_2', 'Notas'], lista: ['checklist', 'Listas'], encuesta: ['ballot', 'Encuestas'], foto: ['photo_camera', 'Fotos'], link: ['link', 'Links'], plan: ['event', 'Planes'] };
  const PERIODOS = [['semana', 'Semana'], ['mes', 'Mes'], ['anio', 'Año'], ['todo', 'Todo']];
  const LIM_FIJADAS = 3;                                                                                 // igual que en functions/api/posts/[id]/accion.js

  /* ---------- Fechas ("AAAA-MM-DD", sin zonas horarias) ---------- */
  const p2 = (n) => String(n).padStart(2, '0');
  const ISO = (a, m, d) => `${a}-${p2(m)}-${p2(d)}`;
  const aUTC = (f) => { const [a, m, d] = f.split('-').map(Number); return Date.UTC(a, m - 1, d); };
  const diasEntre = (a, b) => Math.round((aUTC(b) - aUTC(a)) / 86400000);
  const sumarDias = (f, n) => { const x = new Date(aUTC(f) + n * 86400000); return ISO(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()); };
  const fmtFecha = (f) => { const [a, m, d] = f.split('-').map(Number); return `${d} ${MESES[m - 1]} ${a}`; };
  const fmtFechaCorta = (f) => { const [, m, d] = f.split('-').map(Number); return `${d} ${MESES[m - 1]}`; };
  const fmtTiempo = (seg) => { seg = Math.round(seg || 0); if (seg < 60) return `${seg} s`; const m = Math.round(seg / 60); if (m < 60) return `${m} min`; return `${Math.floor(m / 60)} h ${p2(m % 60)} min`; };
  const aLocal = (ts) => { const d = new Date(ts); return ISO(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
  const leerLS = (k) => { try { return localStorage.getItem(k); } catch (e) { return memoria.get(k) || null; } };
  const guardarLS = (k, v) => { memoria.set(k, v); try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento: queda en memoria hasta cerrar la página */ } };
  const memoria = new Map();

  function iniciar(M) {
    const { h, $, icono, api, avisar, avatar } = M;
    const quien = () => M.yo();
    /* [v3.4.1] Contador animado: el número sube de 0 hasta su valor (con frenado suave). Solo con animaciones "Completas"; con las otras queda el valor final al instante.
       fmt convierte el número en el texto que se ve (por ejemplo "5 min"). Para qué sirve: que las estadísticas "cobren vida" al abrirlas. */
    function contar(el, hasta, fmt, ms = 900) {
      if (M.anim() !== 'completas' || !(hasta > 0)) { el.textContent = fmt(hasta); return; }
      const entero = Number.isInteger(hasta), t0 = performance.now();
      el.textContent = fmt(0);
      const paso = (t) => {
        const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3), v = hasta * e;
        el.textContent = fmt(k >= 1 ? hasta : entero ? Math.round(v) : v);
        if (k < 1 && el.isConnected) requestAnimationFrame(paso);
      };
      requestAnimationFrame(paso);
    }
    const idx = (i, max = 12) => `--i:${Math.min(i, max)}`;                  // posición para escalonar las animaciones de entrada (CSS: calc(var(--i) * …))
    const nombreDe = (q) => NOMBRE[q] || q;

    /* =========================================================================================================
       REGISTRO DE USO
       Qué hace: mientras la app está a la vista suma segundos y cada ~30 s (y al esconderla) se los manda al servidor (/api/uso). Una "entrada" nueva se cuenta
       al abrir la app o volver a ella después de 30 minutos sin usarla. Con la app escondida (otra pestaña, pantalla apagada) NO se cuenta tiempo.
       Para qué sirve: la sección "Uso" de Estadísticas. ========================================================================================================= */
    const Uso = (() => {
      const INACTIVIDAD = 30 * 60000, TICK = 5000, ENVIO = 30000, CLAVE = 'muro_uso_ultimo';
      let activo = false, t0 = 0, pendiente = 0, entradaPend = false, timerTick = null, ultimoEnvio = 0, sesionUso = 0;
      const ultimo = () => Number(leerLS(CLAVE)) || 0;
      function sumar() { const ahora = Date.now(); if (t0) pendiente += Math.min(ahora - t0, 15000) / 1000; t0 = ahora; guardarLS(CLAVE, String(ahora)); }
      async function enviar(keep) {
        const seg = Math.floor(pendiente), entrada = entradaPend;
        if (!seg && !entrada) return;
        pendiente -= seg; entradaPend = false; ultimoEnvio = Date.now();
        const mia = sesionUso;
        try { await api('/uso', { metodo: 'POST', cuerpo: { segundos: seg, entrada }, keepalive: !!keep }); }
        catch (e) { if (mia === sesionUso) { pendiente += seg; entradaPend = entradaPend || entrada; } }   // sin conexión: se vuelve a intentar con el próximo envío
      }
      function aVisible() {
        if (!activo) return;
        const ahora = Date.now(), u = ultimo();
        if (!u || ahora - u > INACTIVIDAD) entradaPend = true;           // pasaron más de 30 min sin usar la app: empieza una entrada nueva
        t0 = ahora; guardarLS(CLAVE, String(ahora));
        if (entradaPend) enviar(false);
      }
      function alCambiarVisibilidad() {
        if (!activo) return;
        if (document.visibilityState === 'visible') aVisible();
        else { sumar(); t0 = 0; enviar(true); }                          // se escondió: se guarda lo acumulado ya mismo
      }
      document.addEventListener('visibilitychange', alCambiarVisibilidad);
      window.addEventListener('pagehide', () => { if (activo) { sumar(); enviar(true); } });
      return {
        iniciar() {
          this.parar(); activo = true; sesionUso++; pendiente = 0; entradaPend = false;
          if (document.visibilityState === 'visible') aVisible();
          timerTick = setInterval(() => {
            if (!activo || document.visibilityState !== 'visible') return;
            sumar(); if (Date.now() - ultimoEnvio >= ENVIO) enviar(false);
          }, TICK);
        },
        parar() { if (!activo) return; sumar(); enviar(true); activo = false; sesionUso++; clearInterval(timerTick); t0 = 0; },
      };
    })();

    /* =========================================================================================================
       CUMPLEAÑOS
       Qué hace: si hoy cumple años M (18/02) o xB (10/12), a los DOS se les muestra una animación: la torta aparece en el medio de la pantalla, el fondo brilla con el
       color de quien cumple y arriba dice "Feliz cumple Mely/Bruca" (si es el cumpleaños de uno mismo) o "Hoy es el cumpleaños de Mely/Bruca" (si es el de la otra persona).
       Se muestra una sola vez por día en cada dispositivo (se recuerda en este dispositivo), sin sonido, y se cierra sola a los ~6 segundos o al tocarla.
       Para qué sirve: festejar el día. ========================================================================================================= */
    let cumpleMostrado = false, timerCumple = null;
    function cumpleDeHoy(hoy) {
      const m = Number(hoy.slice(5, 7)), d = Number(hoy.slice(8, 10));
      return ['M', 'xB'].find((q) => CUMPLE[q].mes === m && CUMPLE[q].dia === d) || null;
    }
    /* Arma y muestra la animación. tipo = 'M' | 'xB' (colores de la persona) | 'cal' (fecha "cumpleaños" del calendario: tonos blancos y grises).
       textoNodos = lo que va arriba; aria = texto para lectores de pantalla. Se cierra sola a los ~6 s, al tocarla o con Esc. */
    function lanzarCumple(tipo, textoNodos, aria, claseTexto) {
      const chispas = M.anim() === 'completas' ? Array.from({ length: 14 }, (_, i) => {
        const ang = (i / 14) * Math.PI * 2 + (i % 2 ? 0.2 : 0), dist = 110 + (i % 3) * 38;
        return h('span', { class: 'cumple__chispa', style: `--dx:${Math.round(Math.cos(ang) * dist)}px;--dy:${Math.round(Math.sin(ang) * dist)}px;--ret:${380 + i * 55}ms`, 'aria-hidden': 'true' }, icono(i % 3 === 0 ? 'celebration' : 'auto_awesome', true));
      }) : [];
      const el = h('div', { class: 'cumple', 'data-quien': tipo, role: 'dialog', 'aria-label': aria, tabindex: '-1' },
        h('div', { class: 'cumple__brillo', 'aria-hidden': 'true' }),
        h('p', { class: 'cumple__texto' + (claseTexto ? ' ' + claseTexto : '') }, ...textoNodos),
        h('div', { class: 'cumple__centro' }, h('span', { class: 'cumple__torta' }, icono('cake', true)), ...chispas),
        h('p', { class: 'cumple__tap', text: 'Toca para cerrar' }));
      document.body.append(el);
      let cerrado = false;
      const cerrar = () => { if (cerrado) return; cerrado = true; clearTimeout(t); document.removeEventListener('keydown', tecla, true); el.classList.add('cumple--sale'); setTimeout(() => el.remove(), 720); };   // [v3.9.0] la salida dura 700 ms (antes solo se desvanecía)
      const tecla = (e) => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } };
      document.addEventListener('keydown', tecla, true);
      const t = setTimeout(cerrar, 6000);
      el.addEventListener('click', cerrar);
    }
    /* Cumpleaños de M o de xB: a los DOS; "Feliz cumple Mely/Bruca" si es el propio y "Hoy es el cumpleaños de …" si es el de la otra persona */
    function mostrarCumple(hoy) {
      const q = cumpleDeHoy(hoy), yo = quien();
      if (!q || !yo || cumpleMostrado) return;
      const clave = `muro_cumple_${yo}_${hoy}`;
      if (leerLS(clave)) return;                                         // ya se mostró hoy en este dispositivo
      cumpleMostrado = true; guardarLS(clave, '1');
      const texto = q === yo ? `Feliz cumple ${CUMPLE[q].nombre}` : `Hoy es el cumpleaños de ${CUMPLE[q].nombre}`;
      lanzarCumple(q, [texto], texto);
    }
    /* [v3.4.1] Si hoy hay en el calendario una fecha con la categoría "Cumpleaños" (la de un familiar, por ejemplo) se muestra la misma animación pero en tonos blancos y grises y
       diciendo "Hoy es: [nombre de la fecha]". Con varias el mismo día se listan todas (hasta 3). Una vez por día en cada dispositivo. */
    function mostrarCumpleCalendario(hoy) {
      const cal = M.cal(), yo = quien();
      if (!cal || !yo || cumpleMostrado) return;
      const nombres = [...new Set(cal.diasEn(hoy, null, true).filter((d) => d.categoria === 'cumpleanos').map((d) => d.nombre))];
      if (!nombres.length) return;
      const clave = `muro_cumple_cal_${yo}_${hoy}`;
      if (leerLS(clave)) return;
      cumpleMostrado = true; guardarLS(clave, '1');
      const ver = nombres.slice(0, 3), mas = nombres.length - ver.length;
      const aria = `Hoy es: ${nombres.join(', ')}`;
      if (nombres.length === 1) lanzarCumple('cal', [h('span', { class: 'cumple__hoy', text: 'Hoy es: ' }), h('span', { class: 'cumple__nombre', text: ver[0] })], aria, 'cumple__texto--cal');
      else lanzarCumple('cal', [h('span', { class: 'cumple__hoy', text: 'Hoy es:' }), ...ver.map((n) => h('span', { class: 'cumple__nombre cumple__nombre--lista', text: n })), mas > 0 ? h('span', { class: 'cumple__mas', text: `y ${mas} más` }) : null], aria, 'cumple__texto--cal cumple__texto--varios');
    }
    /* Espera a que no haya nada encima (escena de inicio de sesión, ventanas) y a que el calendario haya cargado, y recién ahí decide qué animación mostrar:
       primero la de M / xB si hoy es el cumpleaños de alguno de los dos (en ese caso no se muestra la del calendario, que repetiría lo mismo) y si no, la de las fechas "Cumpleaños" del calendario */
    function programarCumple() {
      cumpleMostrado = false; clearInterval(timerCumple);
      const hoy = M.hoy(); diaRevisado = hoy;
      let intentos = 0;
      timerCumple = setInterval(() => {
        intentos++;
        if (!quien() || intentos > 80) return clearInterval(timerCumple);
        if (document.querySelector('.escena') || document.body.classList.contains('modal-abierto')) return;   // todavía hay algo encima
        if (cumpleDeHoy(hoy)) { clearInterval(timerCumple); return mostrarCumple(hoy); }
        const cal = M.cal();
        if (cal && cal.listo()) { clearInterval(timerCumple); mostrarCumpleCalendario(hoy); }
      }, 300);
    }
    let diaRevisado = '';                                                // día para el que ya se programó la revisión de cumpleaños
    /* [v3.4.1] Si la app queda abierta pasada la medianoche, el banner, "Un día como hoy" y los cumpleaños se actualizan solos al cambiar el día */
    setInterval(() => {
      if (!quien() || document.visibilityState !== 'visible') return;
      const hoy = M.hoy();
      if (hoy !== diaRevisado) { programarCumple(); }
      pintarBanner(); pintarHoy();
    }, 30000);

    /* =========================================================================================================
       BANNER DE DÍAS IMPORTANTES (debajo de la barra superior)
       Qué hace: si HOY hay fechas del calendario se muestran como tarjetas; si MAÑANA hay, aparecen más chicas. La X lo cierra hasta mañana (se recuerda en este dispositivo).
       Tocar el banner lleva al calendario y abre la información de ese día.
       Para qué sirve: no dejar pasar un día importante. ========================================================================================================= */
    const caja = $('bannerDias');
    const claveBanner = () => `muro_banner_${quien()}`;
    function pintarBanner() {
      const cal = M.cal(); if (!caja || !cal || !quien()) { if (caja) caja.hidden = true; return; }
      const hoy = M.hoy(), man = sumarDias(hoy, 1), fer = cal.feriadosVisibles();
      const dHoy = cal.diasEn(hoy, null, fer), dMan = cal.diasEn(man, null, fer);
      if ((!dHoy.length && !dMan.length) || leerLS(claveBanner()) === hoy) { caja.hidden = true; caja.replaceChildren(); return; }
      const firma = JSON.stringify([hoy, dHoy.map((d) => d.id + d.nombre), dMan.map((d) => d.id + d.nombre)]);
      if (!caja.hidden && caja._firma === firma) return;                 // nada cambió: no se repinta
      caja._firma = firma;
      const abrir = (f) => M.abrirDiaCalendario(f);
      let n = 0;
      const tarjeta = (d, f, chica) => {
        const cat = (window.Calendario.CATEGORIAS.find((c) => c.id === d.categoria) || window.Calendario.CATEGORIAS[4]);
        const b = h('button', { class: 'banner__fila' + (chica ? ' banner__fila--chica' : ''), type: 'button', onclick: () => abrir(f), 'aria-label': `${chica ? 'Mañana' : 'Hoy'}: ${d.nombre}. Abrir en el calendario` },
          h('span', { class: 'banner__icono' }, icono(cat.icono, true)),
          h('span', { class: 'banner__texto' }, h('span', { class: 'banner__cuando', text: chica ? 'Mañana' : 'Hoy' }), h('span', { class: 'banner__nombre', text: d.nombre })),
          icono('chevron_right'));
        b.style.setProperty('--c', cal.color(d)); b.style.setProperty('--i', String(n++));   // --i: escalona la entrada de cada fila
        return b;
      };
      const MAX = 3, filas = [];
      dHoy.slice(0, MAX).forEach((d) => filas.push(tarjeta(d, hoy, false)));
      if (dHoy.length > MAX) filas.push(h('button', { class: 'banner__mas', type: 'button', onclick: () => abrir(hoy), text: `y ${dHoy.length - MAX} más hoy` }));
      dMan.slice(0, MAX).forEach((d) => filas.push(tarjeta(d, man, true)));
      if (dMan.length > MAX) filas.push(h('button', { class: 'banner__mas', type: 'button', onclick: () => abrir(man), text: `y ${dMan.length - MAX} más mañana` }));
      caja.replaceChildren(
        h('button', { class: 'btn-icono banner__cerrar', type: 'button', 'aria-label': 'Cerrar hasta mañana', title: 'Cerrar hasta mañana', onclick: () => { guardarLS(claveBanner(), M.hoy()); caja.classList.add('banner--sale'); setTimeout(() => { caja.hidden = true; caja.classList.remove('banner--sale'); caja.replaceChildren(); }, 220); } }, icono('close')),
        ...filas);
      if (caja.hidden) { caja.hidden = false; caja.classList.add('banner--entra'); setTimeout(() => caja.classList.remove('banner--entra'), 600); }
    }

    /* =========================================================================================================
       UN DÍA COMO HOY
       Qué hace: arriba del muro muestra (si hay) las publicaciones que se subieron un día como hoy hace 1, 2… meses (o años) y los "mesiversarios": los días 3 y 27 de cada mes
       se cumplen meses desde que empezaron a hablar (03/07/2026) y desde que son pareja (27/09/2026).
       Para qué sirve: acordarse de lo que pasó. ========================================================================================================= */
    const cajaHoy = $('diaComoHoy');
    function mesesEntre(f1, f2) { const [a1, m1] = f1.split('-').map(Number), [a2, m2] = f2.split('-').map(Number); return (a2 - a1) * 12 + (m2 - m1); }
    function recuerdos() {
      const hoy = M.hoy(), dia = Number(hoy.slice(8, 10)), r = [];
      Object.values(HITOS).forEach((hi) => {
        if (Number(hi.f.slice(8, 10)) !== dia || hi.f >= hoy) return;
        const n = mesesEntre(hi.f, hoy); if (n < 1) return;
        r.push({ icono: hi.icono, texto: n % 12 === 0 ? `Hoy se cumplen ${n / 12} ${n / 12 === 1 ? 'año' : 'años'} ${hi.texto}` : `Hoy se cumplen ${n} ${n === 1 ? 'mes' : 'meses'} ${hi.texto}`, id: null });
      });
      M.posts().filter((p) => { const f = aLocal(p.creado); return f < hoy && Number(f.slice(8, 10)) === dia; }).sort((a, b) => b.creado - a.creado).slice(0, 4).forEach((p) => {
        const n = mesesEntre(aLocal(p.creado), hoy), cuando = n % 12 === 0 ? `Hace ${n / 12} ${n / 12 === 1 ? 'año' : 'años'}` : `Hace ${n} ${n === 1 ? 'mes' : 'meses'}`;
        const titulo = (p.titulo || p.texto || (TIPOS[p.tipo] ? TIPOS[p.tipo][1].slice(0, -1) : 'Publicación')).replace(/[*_~`]/g, '').split('\n')[0].slice(0, 60);
        r.push({ icono: (TIPOS[p.tipo] || TIPOS.nota)[0], texto: `${cuando}, ${nombreDe(p.autor)} subió «${titulo}»`, id: p.id });
      });
      return r;
    }
    function pintarHoy() {
      if (!cajaHoy) return;
      const lista = quien() ? recuerdos() : [];
      if (!lista.length) { cajaHoy.hidden = true; cajaHoy._firma = ''; return; }
      const firma = JSON.stringify(lista);
      if (cajaHoy._firma === firma && !cajaHoy.hidden) return;
      cajaHoy._firma = firma;
      cajaHoy.replaceChildren(
        h('div', { class: 'hoy__cab' }, icono('history'), h('strong', { text: 'Un día como hoy' })),
        ...lista.map((x, i) => h(x.id ? 'button' : 'div', { class: 'hoy__fila' + (x.id ? ' hoy__fila--toca' : ''), style: idx(i), type: x.id ? 'button' : null, onclick: x.id ? () => M.irAPost(x.id) : null }, icono(x.icono), h('span', { text: x.texto }))));
      cajaHoy.hidden = false;
    }

    /* =========================================================================================================
       VISTAS NUEVAS (se muestran con mostrar(vista); cada una arma su pantalla la primera vez)
       ========================================================================================================= */
    const vistas = { estadisticas: $('vistaEstadisticas'), album: $('vistaAlbum'), ideas: $('vistaIdeas'), logros: $('vistaLogros') };   // [v3.5] + logros
    let actual = null, timerVista = null;
    const vacioMsg = (ic, txt) => h('div', { class: 'vacio' }, icono(ic), h('p', { text: txt }));
    const cabecera = (ic, titulo, sub) => h('div', { class: 'tarjeta calv__cab xv__cab' }, icono(ic), h('h2', { class: 'calv__titulo', text: titulo }), h('p', { class: 'calv__sub', text: sub }));
    /* Mientras la vista está a la vista se refresca cada tanto (como el calendario) */
    function programarRefresco(fn, ms) {
      clearInterval(timerVista);
      timerVista = setInterval(() => { if (document.visibilityState === 'visible' && actual && !vistas[actual].hidden) fn(); }, ms);
    }

    /* ----------------------------------------- ESTADÍSTICAS ----------------------------------------- */
    const E = { anim: false, contar: [], periodo: 'semana', datos: null, firma: '', animar: true, cargando: false, armada: false, cuerpo: null, hitos: null, selector: null };

    function armarEstadisticas() {
      if (E.armada) return; E.armada = true;
      E.hitos = h('div', { class: 'xs-hitos' });
      E.selector = h('div', { class: 'segmento xs-periodo', role: 'radiogroup', 'aria-label': 'Período' }, PERIODOS.map(([id, txt]) =>
        h('button', { class: 'segmento__btn' + (id === E.periodo ? ' segmento__btn--activo' : ''), type: 'button', role: 'radio', 'aria-checked': String(id === E.periodo), 'data-p': id, text: txt,
          onclick: () => { E.periodo = id; E.firma = ''; E.animar = true; marcarPeriodo(); cargarEstadisticas(); } })));
      E.cuerpo = h('div', { class: 'xs-cuerpo' });
      vistas.estadisticas.replaceChildren(cabecera('monitoring', 'Estadísticas', 'Qué hacemos cada uno, lado a lado. Mely en azul arriba, Bruu en rojo abajo.'), E.hitos, h('div', { class: 'xs-selector' }, E.selector), E.cuerpo);
    }
    function marcarPeriodo() { E.selector.querySelectorAll('.segmento__btn').forEach((b) => { const a = b.dataset.p === E.periodo; b.classList.toggle('segmento__btn--activo', a); b.setAttribute('aria-checked', String(a)); }); }

    /* "Hace N días": cuántos días pasaron desde cada fecha (y cuánto es en meses y días) */
    function pintarHitos(animar) {
      const hoy = M.hoy();
      if (!animar && E.hitos._dia === hoy) return;                        // [v3.4.1] el refresco automático no repinta (ni vuelve a animar) si el día no cambió
      E.hitos._dia = hoy;
      E.hitos.replaceChildren(...Object.values(HITOS).map((hi) => {
        const n = Math.max(0, diasEntre(hi.f, hoy)), meses = Math.max(0, mesesEntre(hi.f, hoy) - (Number(hoy.slice(8, 10)) < Number(hi.f.slice(8, 10)) ? 1 : 0));
        const resto = meses ? diasEntre(sumarDias(ISO(Number(hi.f.slice(0, 4)) + Math.floor((Number(hi.f.slice(5, 7)) - 1 + meses) / 12), ((Number(hi.f.slice(5, 7)) - 1 + meses) % 12) + 1, Number(hi.f.slice(8, 10))), 0), hoy) : n;
        const numero = h('span', { class: 'xs-hito__num', text: String(n) });
        if (animar) contar(numero, n, String, 1100);
        return h('div', { class: 'tarjeta xs-hito xs-hito--' + (hi === HITOS.pareja ? 'pareja' : 'hablar') }, icono(hi.icono, true),
          h('div', { class: 'xs-hito__datos' }, numero, h('span', { class: 'xs-hito__txt', text: n === 1 ? 'día' : 'días' })),
          h('span', { class: 'xs-hito__desc', text: hi.texto }), h('span', { class: 'xs-hito__sub', text: `${fmtFecha(hi.f)}${meses ? ` · ${meses} ${meses === 1 ? 'mes' : 'meses'} y ${resto} ${resto === 1 ? 'día' : 'días'}` : ''}` }));
      }));
    }

    /* Un par de barras enfrentadas: M (azul) arriba y xB (rojo) abajo; el largo de cada barra es proporcional al mayor de los dos */
    function barras(titulo, ic, par, { fmt = String, nota = '', posNull = false } = {}) {
      const max = Math.max(par.M || 0, par.xB || 0, 0.0001);
      const fila = (q) => h('div', { class: `xs-fila xs-fila--${q}` },
        h('span', { class: 'xs-fila__quien' }, avatar(q, 'avatar--mini'), h('span', { text: nombreDe(q) })),
        h('span', { class: 'xs-fila__riel' }, h('span', { class: 'xs-fila__barra', style: `--v:${((par[q] || 0) / max).toFixed(4)}` })),
        (() => { const v = h('span', { class: 'xs-fila__valor', text: fmt(par[q] || 0) }); if (E.anim) E.contar.push([v, par[q] || 0, fmt]); return v; })());
      return h('div', { class: 'xs-par' }, h('div', { class: 'xs-par__tit' }, icono(ic), h('span', { text: titulo })), fila('M'), fila('xB'), nota ? h('p', { class: 'xs-par__nota', text: nota }) : null);
    }
    /* Gráfico de columnas enfrentadas por día / mes: lo de M sube desde la línea del medio (azul) y lo de xB baja (rojo) */
    function columnas(titulo, ic, serie, clave, { fmt = String, porDia }) {
      const max = Math.max(1, ...serie.flatMap((s) => [s[clave].M, s[clave].xB]));
      const etiqueta = (s, i) => {
        if (porDia) { const n = serie.length, paso = n > 10 ? 5 : 1; return i % paso === 0 || i === n - 1 ? String(Number(s.k.slice(8, 10))) : ''; }
        const [a, m] = s.k.split('-').map(Number); return m === 1 || serie.length <= 6 ? `${MESES[m - 1]}${m === 1 ? ` ${String(a).slice(2)}` : ''}` : MESES[m - 1][0].toUpperCase();
      };
      const nombreCol = (s) => (porDia ? fmtFecha(s.k) : (() => { const [a, m] = s.k.split('-').map(Number); return `${MESES_LARGOS[m - 1]} ${a}`; })());
      const col = (s, i) => h('div', { class: 'xs-col', title: `${nombreCol(s)} — ${nombreDe('M')}: ${fmt(s[clave].M)} · ${nombreDe('xB')}: ${fmt(s[clave].xB)}` },
        h('span', { class: 'xs-col__mitad xs-col__mitad--M' }, h('span', { class: 'xs-col__barra', style: `--v:${(s[clave].M / max).toFixed(4)};--i:${i}` })),
        h('span', { class: 'xs-col__mitad xs-col__mitad--xB' }, h('span', { class: 'xs-col__barra', style: `--v:${(s[clave].xB / max).toFixed(4)};--i:${i}` })),
        h('span', { class: 'xs-col__eti', text: etiqueta(s, i) }));
      const total = serie.reduce((t, s) => t + s[clave].M + s[clave].xB, 0);
      return h('div', { class: 'xs-grafico' }, h('div', { class: 'xs-par__tit' }, icono(ic), h('span', { text: titulo })),
        total ? h('div', { class: 'xs-cols', role: 'img', 'aria-label': `${titulo}: ${nombreDe('M')} arriba, ${nombreDe('xB')} abajo`, style: `--n:${serie.length}` }, serie.map(col)) : h('p', { class: 'xs-par__nota', text: 'Todavía no hay datos en este período.' }));
    }
    const seccion = (ic, titulo, ...hijos) => h('section', { class: 'tarjeta xs-seccion' }, h('h3', { class: 'xs-seccion__tit' }, icono(ic, true), h('span', { text: titulo })), ...hijos);

    function pintarEstadisticas() {
      const d = E.datos; if (!d) return;
      const firma = JSON.stringify([d, M.hoy()]);
      if (firma === E.firma) return; E.firma = firma;
      const pasa = (q, n) => `${nombreDe(q)} · ${n}`;
      /* Tipos de publicación: una fila por tipo con la cantidad de cada uno (lo de M en azul, lo de xB en rojo) */
      const tipos = Object.keys(TIPOS).filter((t) => (d.publicaciones.porTipo.M[t] || 0) + (d.publicaciones.porTipo.xB[t] || 0) > 0);
      const quienMas = d.uso.masTiempo;
      const ratio = quienMas ? Math.round((Math.max(d.uso.segundos.M, d.uso.segundos.xB) / Math.max(1, Math.min(d.uso.segundos.M, d.uso.segundos.xB))) * 10) / 10 : 0;
      const r = d.records, rec = [];
      let nr = 0;
      const recFila = (ic, txt, valor, q) => h('li', { class: 'xs-rec' + (q ? ` xs-rec--${q}` : ''), style: idx(nr++) }, icono(ic, true), h('span', { class: 'xs-rec__txt', text: txt }), h('strong', { class: 'xs-rec__val', text: valor }));
      /* [v3.8.0] Récords DEL MES (9) + "Más coronas": una fila por cosa mostrando QUIÉN hizo más (con su color; si empatan queda gris y dice "Empate"),
         con cuánto hizo cada uno. Se vacían solos cada mes (el servidor solo cuenta el mes actual); "Más coronas" es el total de meses ganados (no se reinicia). */
      const REC = { pubs: ['Más publicaciones', 'edit_note', String], planes: ['Más planes hechos', 'event', String], dias: ['Más días agregados al calendario', 'edit_calendar', String],
        fotos: ['Más fotos publicadas', 'photo_camera', String], likes: ['Más likes dados', 'favorite', String], tiempo: ['Más tiempo en la app', 'schedule', fmtTiempo],
        entradas: ['Más entradas', 'login', String], coms: ['Más comentarios hechos', 'forum', String], racha: ['Más días de Racha', 'local_fire_department', (n) => `${n} ${n === 1 ? 'día' : 'días'}`] };
      (r.filas || []).forEach((x) => {
        const c = REC[x.id]; if (!c) return;
        const alto = Math.max(x.M, x.xB), bajo = Math.min(x.M, x.xB);
        rec.push(recFila(c[1], c[0], x.empate ? `Empate · ${c[2](alto)}` : `${nombreDe(x.q)} · ${c[2](alto)} (${nombreDe(x.q === 'M' ? 'xB' : 'M')}: ${c[2](bajo)})`, x.q));
      });
      if (r.coronas && (r.coronas.M || r.coronas.xB)) {
        const q = r.coronas.M === r.coronas.xB ? null : r.coronas.M > r.coronas.xB ? 'M' : 'xB', alto = Math.max(r.coronas.M, r.coronas.xB), bajo = Math.min(r.coronas.M, r.coronas.xB);
        rec.push(recFila('crown', 'Más coronas', q ? `${nombreDe(q)} · ${alto} (${nombreDe(q === 'M' ? 'xB' : 'M')}: ${bajo})` : `Empate · ${alto}`, q));
      }
      const mesRec = MESES_LARGOS[Number(String(r.mes).slice(5, 7)) - 1] || '';   // nombre del mes de los récords ("Diciembre")
      E.cuerpo.classList.toggle('xs--anim', E.animar); E.anim = E.animar; E.animar = false; E.contar = [];   // E.anim: esta pasada anima (barras que crecen y números que suben)
      E.cuerpo.replaceChildren(
        seccion('favorite', 'Likes',
          barras('Corazones dados', 'volunteer_activism', d.likes.dados, { nota: 'Se cuentan según la fecha de la publicación que recibió el corazón.' }),
          barras('Corazones recibidos de la otra persona', 'favorite', d.likes.recibidos)),
        seccion('edit_note', 'Publicaciones',
          barras('Publicaciones subidas', 'edit_note', d.publicaciones.total),
          columnas('Publicaciones por ' + (d.porDia ? 'día' : 'mes'), 'bar_chart', d.serie, 'pub', { porDia: d.porDia }),
          tipos.length ? h('div', { class: 'xs-tipos' }, tipos.map((t, i) => h('div', { class: 'xs-tipo', style: idx(i) }, icono(TIPOS[t][0]), h('span', { class: 'xs-tipo__nom', text: TIPOS[t][1] }),
            h('span', { class: 'xs-tipo__n xs-tipo__n--M', text: String(d.publicaciones.porTipo.M[t] || 0) }), h('span', { class: 'xs-tipo__n xs-tipo__n--xB', text: String(d.publicaciones.porTipo.xB[t] || 0) })))) : null),
        seccion('forum', 'Comentarios',
          barras('Comentarios escritos', 'chat', d.comentarios.escritos),
          barras('Respuestas a otros comentarios', 'reply', d.comentarios.respuestas),
          columnas('Comentarios por ' + (d.porDia ? 'día' : 'mes'), 'bar_chart', d.serie, 'com', { porDia: d.porDia })),
        seccion('edit', 'Ediciones y compartidas',
          barras('Veces que editó una publicación', 'edit', d.ediciones.total, { nota: 'Las ediciones se cuentan desde la versión 3.4 (antes no se guardaba quién editaba).' }),
          barras('Publicaciones compartidas (los 2 pueden editar)', 'group', d.publicaciones.compartidas)),
        seccion('schedule', 'Uso de la app',
          barras('Veces que entró', 'login', d.uso.entradas, { nota: 'Una entrada nueva cuenta al abrir la app o volver después de 30 minutos sin usarla.' }),
          columnas('Entradas por ' + (d.porDia ? 'día' : 'mes'), 'bar_chart', d.serie, 'ent', { porDia: d.porDia }),
          barras('Promedio de entradas por día de uso', 'avg_pace', d.uso.promedioEntradas, { fmt: (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1)) }),
          barras('Tiempo con la app abierta', 'timer', d.uso.segundos, { fmt: fmtTiempo, nota: 'Solo cuenta mientras la app está a la vista (no con la pantalla apagada o en otra pestaña).' }),
          columnas('Minutos por ' + (d.porDia ? 'día' : 'mes'), 'bar_chart', d.serie, 'min', { porDia: d.porDia, fmt: (n) => `${n} min` }),
          h('p', { class: 'xs-veredicto' + (quienMas ? ` xs-veredicto--${quienMas}` : '') }, icono(quienMas ? 'emoji_events' : 'hourglass_empty', true),
            h('span', { text: quienMas ? `${nombreDe(quienMas)} pasa más tiempo en la app${ratio >= 1.1 ? ` (${String(ratio).replace('.', ',')} veces más)` : ''}.` : 'Todavía no hay tiempo suficiente para comparar.' }))),
        seccion('military_tech', `Récords de ${mesRec.toLowerCase()}`,
          rec.length ? h('ul', { class: 'xs-recs' }, rec) : h('p', { class: 'xs-par__nota', text: 'Todavía no hay récords este mes: ¡a conseguirlos!' }),
          h('p', { class: 'xs-par__nota', text: 'Los récords son del mes y se reinician el día 1 de cada mes: gana quien haga más en cada cosa. Al terminar el mes, quien tuvo más récords gana una corona.' }),
          /* [v3.5] los logros ya no están acá: ahora son individuales y tienen su propia pantalla */
          h('button', { class: 'btn btn--fantasma btn--bloque', type: 'button', onclick: () => { L.de = quien(); M.ir('logros'); } }, icono('emoji_events'), 'Ver mis logros')));
      E.contar.forEach(([el, v, fmt], i) => contar(el, v, fmt, 800 + (i % 4) * 100));   // [v3.4.1] los números suben desde 0 (solo cuando se abre o cambia de período)
      E.contar = []; E.anim = false;
    }
    async function cargarEstadisticas() {
      if (E.cargando || !quien()) return;
      E.cargando = true; const per = E.periodo;
      try { const r = await api('/estadisticas?periodo=' + per); if (per === E.periodo) { E.datos = r; pintarEstadisticas(); } }
      catch (e) { if (!E.datos) E.cuerpo.replaceChildren(vacioMsg('cloud_off', 'No se pudieron cargar las estadísticas. Se reintenta solo.')); }
      finally { E.cargando = false; if (per !== E.periodo) cargarEstadisticas(); }   // [v3.4.1] si se cambió de período mientras cargaba, se pide el nuevo enseguida (antes esperaba al refresco de 20 s)
    }
    function mostrarEstadisticas() {
      armarEstadisticas(); pintarHitos(true); E.animar = true; E.firma = ''; marcarPeriodo();
      if (E.datos) pintarEstadisticas(); else E.cuerpo.replaceChildren(h('div', { class: 'vacio' }, h('span', { class: 'material-symbols-rounded cargando__icono', text: 'progress_activity', 'aria-hidden': 'true' }), h('p', { text: 'Calculando…' })));
      cargarEstadisticas(); programarRefresco(() => { pintarHitos(false); cargarEstadisticas(); }, 20000);
    }

    /* ----------------------------------------- ÁLBUM ----------------------------------------- */
    /* [v4.0.0] ÁLBUM REHECHO — fotos antiguas, a color.
       Qué hace:
       · Cada foto es una "foto instantánea" vieja (a color): marco de papel crema con la parte blanca más gruesa abajo, donde se lee el TÍTULO (letra Playpen Sans), con una cinta
         del color de quien la subió. Se acomodan un poco torcidas, cada una con su ángulo.
       · Tocar una foto la trae al primer plano (como una foto de expediente sobre la mesa; sale volando desde su lugar y vuelve a él al cerrar). Ahí se escribe el título en la parte
         blanca y el botón "Descripción" da media vuelta a la foto: en el dorso se escribe la descripción. Tocar la imagen alterna entre lo recortado y la foto ORIGINAL completa.
       · Las fotos también se agregan desde el mismo álbum (botón "Agregar foto"): se abre el editor de imágenes directo en RECORTAR (cuadrado 1:1, como el marco de la foto; se puede cambiar) para elegir la parte preferida; se guarda lo
         recortado (lo que se ve en el álbum) y el original completo (lo que se ve al tocar la imagen). Esas fotos NO son publicaciones del muro.
       · Título y descripción valen para cualquier foto del álbum (muro, perfiles y propias) y los pueden escribir los dos (se guardan en /api/album/nota). */
    const A = { pestana: 'recuerdos', tabs: null, acciones: null, cab: null, autor: '', armada: false, cuerpo: null, firma: '', filtro: null, srv: { fotos: [], notas: {} }, cargado: false, quieto: false, entrada: null };
    const LIM_TIT_ALBUM = 60, LIM_DESC_ALBUM = 1200;
    /* [v4.4.0] TÍTULO DE LA FOTO SIN "…": el texto siempre entra en 2 líneas del marco, igual en la foto chica y en la grande.
       Cómo: el tamaño de la letra se mide como un % del ancho de la imagen (unidad cqw) y el mismo tamaño se usa en las dos vistas, así corta las líneas en los mismos lugares.
       ajusteTitulo() prueba de la letra más grande a la más chica y devuelve la primera que entra en 2 líneas; si ni la más chica alcanza (cabe = false), al escribir no se deja agregar más letras. */
    const TIT_ESC = { max: 7.2, min: 5.0, paso: 0.2 };
    const cacheTit = new Map(); let medidorTit = null;
    function ajusteTitulo(texto) {
      const t = String(texto || ''); if (!t) return { esc: TIT_ESC.max, cabe: true };
      if (cacheTit.has(t)) return cacheTit.get(t);
      if (!medidorTit) { medidorTit = h('div', { class: 'pol-medidor', 'aria-hidden': 'true' }); document.body.append(medidorTit); }   // caja invisible de 300 px de ancho donde se mide
      medidorTit.textContent = t;
      let esc = TIT_ESC.max, cabe = false;
      for (; esc >= TIT_ESC.min - 0.001; esc -= TIT_ESC.paso) {
        medidorTit.style.fontSize = esc * 3 + 'px';                                     // 300 px de ancho: 1 % = 3 px
        if (medidorTit.scrollHeight <= esc * 3 * 1.2 * 2 + 1) { cabe = true; break; }   // 2 renglones de alto 1,2
      }
      const r = { esc: Math.round((cabe ? esc : TIT_ESC.min) * 10) / 10, cabe };
      if (cacheTit.size > 300) cacheTit.clear(); cacheTit.set(t, r);
      return r;
    }
    /* Cuando termina de cargar la tipografía las medidas cambian: se vuelven a calcular los títulos que ya están en pantalla */
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { cacheTit.clear(); document.querySelectorAll('.pol__titulo, .pol-titulo').forEach((e) => e.style.setProperty('--esc', ajusteTitulo(e.value !== undefined ? e.value : e.textContent).esc)); });
    const quitarMarcas = (t) => String(t || '').replace(/[*_~`#>]/g, '').replace(/\s+/g, ' ').trim();
    const notaDe = (k) => (P && P.previa && P.k === k ? P.nota : A.srv.notas[k]) || { titulo: '', descripcion: '', fecha: '' };   // [v4.5.0] en la vista previa (foto aún sin agregar) el título / descripción / día son un borrador local
    /* [v4.2.0] Día de la foto: el que se le puso a mano o, si no, el día en que se subió (AAAA-MM-DD). Se ve abajo a la izquierda, en la parte blanca. */
    const fechaDeFoto = (f) => notaDe(f.k).fecha || aLocal(f.creado);
    /* Ángulo fijo de cada foto (de -3° a 3°, siempre el mismo para la misma foto) */
    const giroDe = (k) => { let n = 0; for (const c of String(k)) n = (n * 31 + c.charCodeAt(0)) | 0; return ((Math.abs(n) % 61) - 30) / 10; };
    const factorAnim = () => ({ completas: 1, reducidas: 0.55, ninguna: 0 }[M.anim()] ?? 1);   // misma regla que animaciones.js: reducidas = más rápidas, ninguna = sin movimiento
    const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
    function fotosDelAlbum() {
      const lista = [];
      M.posts().filter((p) => p.imagen).forEach((p) => lista.push({ k: 'p' + p.id, src: M.srcFoto(p), autor: p.autor, creado: p.creado, pie: quitarMarcas(p.titulo || p.texto).slice(0, LIM_TIT_ALBUM) }));
      M.fotosPerfil().forEach((i) => lista.push({ ...i, pie: quitarMarcas(i.pie).slice(0, LIM_TIT_ALBUM) }));
      A.srv.fotos.forEach((f) => lista.push({ k: 'a' + f.id, id: f.id, propia: true, src: f._src || `/api/album/imagen/${f.id}`, srcOrig: f._srcOrig || `/api/album/imagen/${f.id}?v=original`, autor: f.autor, creado: f.creado, pie: '' }));
      return lista.sort((a, b) => (fechaDeFoto(a) < fechaDeFoto(b) ? 1 : fechaDeFoto(a) > fechaDeFoto(b) ? -1 : b.creado - a.creado));   // [v4.2.0] ordenadas por el día de la foto (si se cambia, se mueve)
    }
    /* Pide al servidor las fotos propias del álbum y los títulos / descripciones. Lo que está guardándose todavía (foto recién agregada, texto recién escrito) no se pisa. */
    async function cargarAlbumServidor() {
      try {
        const r = await M.api('/album');
        const pend = A.srv.fotos.filter((f) => f._pend && !r.fotos.some((x) => x.id === f.id));
        A.srv.fotos = [...pend, ...r.fotos];
        const notas = { ...r.notas }; (A.notasPend || new Set()).forEach((k) => { if (A.srv.notas[k]) notas[k] = A.srv.notas[k]; });
        A.srv.notas = notas; A.cargado = true; if (actual === 'album') pintarAlbum();
      } catch (e) { /* sin conexión: se vuelve a intentar con el próximo refresco */ }
    }
    A.notasPend = new Set();
    function armarAlbum() {
      if (A.armada) return; A.armada = true;
      A.filtro = h('div', { class: 'segmento xs-periodo', role: 'radiogroup', 'aria-label': 'Filtrar por persona' }, [['', 'Todas'], ['M', nombreDe('M')], ['xB', nombreDe('xB')]].map(([id, txt]) =>
        h('button', { class: 'segmento__btn' + (id === A.autor ? ' segmento__btn--activo' : ''), type: 'button', role: 'radio', 'aria-checked': String(id === A.autor), 'data-a': id, text: txt, onclick: () => { A.autor = id; A.firma = ''; pintarAlbum(); } })));
      A.cuerpo = h('div', { class: 'alb' });
      A.entrada = h('input', { id: 'albEntrada', type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: (e) => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) agregarFotos(fs); } });
      /* [v4.3.0] Es un <label> del campo de archivos: el navegador abre el selector de fotos al instante (antes pasaba por JavaScript y se sentía con retraso) */
      const agregar = h('label', { class: 'btn btn--yo alb__agregar', for: 'albEntrada', role: 'button', tabindex: '0' }, icono('add_a_photo'), h('span', { text: 'Agregar foto' }));
      /* [v4.7.0] Dos pestañas: "Recuerdos" (el álbum de siempre, con todo) y "Muro" (solo las imágenes que se subieron en publicaciones del muro, que suelen ser de planes y no de recuerdos) */
      A.tabs = h('div', { class: 'segmento xs-periodo alb__pestanas', role: 'radiogroup', 'aria-label': 'Qué ver en el álbum' }, [['recuerdos', 'photo_library', 'Recuerdos'], ['muro', 'dashboard', 'Muro']].map(([id, ic, txt]) =>
        h('button', { class: 'segmento__btn' + (id === A.pestana ? ' segmento__btn--activo' : ''), type: 'button', role: 'radio', 'aria-checked': String(id === A.pestana), 'data-p': id, onclick: () => { A.pestana = id; A.firma = ''; A.quieto = false; pintarAlbum(); } }, icono(ic), h('span', { text: txt }))));
      A.acciones = h('div', { class: 'alb__acciones' }, agregar, A.entrada);
      A.cab = cabecera('photo_library', 'Álbum de fotos', SUB_ALBUM.recuerdos);
      vistas.album.replaceChildren(A.cab, h('div', { class: 'xs-selector' }, A.tabs),
        h('div', { class: 'xs-selector' }, A.filtro), A.acciones, A.cuerpo);
    }
    const SUB_ALBUM = { recuerdos: 'Las fotos del muro y de los perfiles, más las que agregues acá. Toca una para verla de cerca, ponerle título y escribirle una descripción.',
      muro: 'Las imágenes que se subieron en las publicaciones del muro (notas, listas, planes…). Toca una para verla en grande o el botón de la esquina para ir a su publicación.' };   // [v4.7.0]
    const ICONO_TIPO_IMG = { nota: 'sticky_note_2', lista: 'checklist', encuesta: 'ballot', foto: 'photo_camera', link: 'link', plan: 'event' };
    /* [v4.7.0] Pestaña "Muro" del álbum: una grilla cuadrada por mes con TODAS las imágenes de las publicaciones (las de tipo foto y las que llevan los demás tipos).
       Cada imagen muestra el color de quien la subió, el tipo de publicación y su título; tocarla la abre en grande y el botón de la esquina lleva a la publicación. */
    function pintarMuro() {
      const todas = (M.imagenesMuro ? M.imagenesMuro() : []), lista = todas.filter((i) => !A.autor || i.autor === A.autor);
      const firma = 'muro' + JSON.stringify([A.autor, lista.map((i) => i.k)]);
      if (firma === A.firma) return; A.firma = firma;
      A.cuerpo.classList.remove('alb--quieto');
      if (!lista.length) { A.cuerpo.replaceChildren(vacioMsg('dashboard', todas.length ? 'No hay imágenes de esta persona.' : 'Todavía no hay imágenes en el muro. Las que subas en una publicación (nota, lista, plan…) aparecen acá.')); return; }
      const grupos = new Map();
      lista.forEach((i) => { const k = aLocal(i.creado).slice(0, 7); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(i); });
      A.cuerpo.replaceChildren(h('p', { class: 'alb__cuenta', text: `${lista.length} ${lista.length === 1 ? 'imagen' : 'imágenes'}` }),
        ...[...grupos].map(([k, is]) => { const [a, m] = k.split('-').map(Number);
          return h('section', { class: 'alb__mes' }, h('h3', { class: 'alb__mes-tit', text: `${MESES_LARGOS[m - 1]} ${a}` }), h('div', { class: 'mur__grilla' }, is.map((i, n) => {
            const titulo = quitarMarcas(i.pie).slice(0, 80);
            return h('div', { class: 'mur__item', 'data-autor': i.autor, style: `--i:${Math.min(n, 12)}` },
              h('button', { class: 'mur__img', type: 'button', 'aria-label': `Imagen de ${nombreDe(i.autor)}${titulo ? ': ' + titulo : ''}. Ver en grande`, onclick: () => M.abrirVisor(i.src, `${titulo ? titulo + ' · ' : ''}${nombreDe(i.autor)} · ${fmtFecha(aLocal(i.creado))}`) },
                h('img', { src: i.src, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' }),
                h('span', { class: 'mur__tipo', 'aria-hidden': 'true' }, icono(ICONO_TIPO_IMG[i.tipo] || 'image')),
                titulo ? h('span', { class: 'mur__pie', text: titulo }) : null),
              h('button', { class: 'btn-icono mur__ir', type: 'button', title: 'Ir a la publicación', 'aria-label': 'Ir a la publicación', onclick: () => M.irAPost(i.post) }, icono('open_in_new')));
          }))); }));
    }
    /* Una foto del álbum (la tarjeta chica): marco de papel, imagen, título (o la fecha si no tiene) y, si tiene descripción, una notita en la esquina */
    function tarjetaFoto(f, i) {
      const n = notaDe(f.k), titulo = n.titulo || f.pie;
      return h('button', { class: `pol pol--${f.autor}`, type: 'button', 'data-k': f.k, style: `--giro:${giroDe(f.k)}deg;--i:${Math.min(i, 12)}`,
        'aria-label': `Foto de ${nombreDe(f.autor)}, ${fmtFecha(fechaDeFoto(f))}${titulo ? ', ' + titulo : ''}`, onclick: (e) => abrirPolaroid(f, e.currentTarget) },
        h('span', { class: 'pol__foto' }, h('img', { onload: (e) => e.currentTarget.parentNode.setAttribute('data-listo', '1'), onerror: (e) => e.currentTarget.parentNode.setAttribute('data-listo', '1'), src: f.src, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' })),
        h('span', { class: 'pol__pie' }, h('span', { class: 'pol__titulo', text: titulo, style: `--esc:${ajusteTitulo(titulo).esc}` }), h('span', { class: 'pol__fecha', text: fmtFecha(fechaDeFoto(f)) })),   // [v4.2.0] el título al centro y la fecha abajo a la izquierda
        h('span', { class: 'pol__nota', title: 'Tiene descripción', hidden: !n.descripcion }, icono('notes')));
    }
    /* Actualiza el título / la notita de UNA tarjeta sin volver a dibujar todo el álbum (así la foto abierta sigue sabiendo de dónde salió) */
    function refrescarTarjeta(k) {
      const t = A.cuerpo && A.cuerpo.querySelector(`.pol[data-k="${CSS.escape(k)}"]`); if (!t) return;
      const f = fotosDelAlbum().find((x) => x.k === k), n = notaDe(k), titulo = n.titulo || (f ? f.pie : '');
      const el = t.querySelector('.pol__titulo'); el.textContent = titulo; el.style.setProperty('--esc', ajusteTitulo(titulo).esc);   // [v4.4.0] letra del tamaño justo para que entre
      if (f) t.querySelector('.pol__fecha').textContent = fmtFecha(fechaDeFoto(f));   // [v4.2.0] + la fecha (v4.5.0: estaba pegada al comentario de arriba y no se ejecutaba)
      t.querySelector('.pol__nota').hidden = !n.descripcion;
    }
    function pintarAlbum() {
      A.filtro.querySelectorAll('.segmento__btn').forEach((b) => { const a = b.dataset.a === A.autor; b.classList.toggle('segmento__btn--activo', a); b.setAttribute('aria-checked', String(a)); });
      A.tabs.querySelectorAll('.segmento__btn').forEach((b) => { const a = b.dataset.p === A.pestana; b.classList.toggle('segmento__btn--activo', a); b.setAttribute('aria-checked', String(a)); });   // [v4.7.0] pestaña elegida
      A.acciones.hidden = A.pestana === 'muro';                          // "Agregar foto" es solo de Recuerdos
      A.cab.querySelector('.calv__sub').textContent = SUB_ALBUM[A.pestana];
      if (A.pestana === 'muro') return pintarMuro();                      // [v4.7.0] la otra pestaña tiene su propio dibujo
      if (P) return;                                                      // con una foto abierta no se vuelve a dibujar (se pintará al cerrarla si hace falta)
      const todas = fotosDelAlbum(), lista = todas.filter((f) => !A.autor || f.autor === A.autor);
      const firma = JSON.stringify([A.autor, lista.map((f) => [f.k, notaDe(f.k).titulo, !!notaDe(f.k).descripcion, fechaDeFoto(f)])]);   // [v4.2.0] + el día de la foto
      if (firma === A.firma) return; A.firma = firma;
      if (!lista.length) { A.cuerpo.replaceChildren(vacioMsg('photo_library', todas.length ? 'No hay fotos de esta persona.' : 'Todavía no hay fotos. Las que subas al muro, a un perfil o con "Agregar foto" aparecen acá.')); return; }
      const grupos = new Map();
      lista.forEach((f) => { const k = fechaDeFoto(f).slice(0, 7); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(f); });   // [v4.2.0] el mes sale del día de la foto
      A.cuerpo.classList.toggle('alb--quieto', A.quieto);                  // desde la segunda vez que se dibuja en esta visita las fotos no vuelven a "entrar"
      A.cuerpo.replaceChildren(h('p', { class: 'alb__cuenta', text: `${lista.length} ${lista.length === 1 ? 'foto' : 'fotos'}` }),
        ...[...grupos].map(([k, fs]) => { const [a, m] = k.split('-').map(Number);
          return h('section', { class: 'alb__mes' }, h('h3', { class: 'alb__mes-tit', text: `${MESES_LARGOS[m - 1]} ${a}` }), h('div', { class: 'alb__grilla' }, fs.map((f, i) => tarjetaFoto(f, i)))); }));
      A.quieto = true;
    }
    function mostrarAlbum() {
      armarAlbum(); A.firma = ''; A.quieto = false; pintarAlbum();
      cargarAlbumServidor();
      /* [v3.4.1] las fotos de los perfiles llegan después de pedirlas: cuando llegan se vuelve a pintar el álbum (antes quedaban afuera hasta tocar un filtro) */
      Promise.resolve(M.cargarPerfiles()).then(() => { if (actual === 'album') pintarAlbum(); });
      programarRefresco(() => { M.cargarPerfiles(); cargarAlbumServidor(); pintarAlbum(); }, 8000);
    }

    /* Agrega fotos desde el álbum. Para cada una: 1) el editor de imágenes directo en RECORTAR; 2) [v4.5.0] una VISTA PREVIA de la foto (como se verá en el álbum) donde se puede poner
       título, día y descripción, con el botón "Añadir al Álbum" debajo; recién ahí se guarda (la recortada y la original completa). Cerrar la vista previa descarta esa foto.
       Al añadirla aparece al instante y se manda al servidor en segundo plano; si lo rechaza, desaparece con un aviso. */
    async function agregarFotos(archivos) {
      const lista = archivos.filter((a) => a.type.startsWith('image/')).slice(0, 10);
      if (!lista.length) return void M.avisar('Elige una imagen.', 'error');
      for (let k = 0; k < lista.length; k++) {
        const cont = lista.length > 1 ? `${k + 1} de ${lista.length}` : '';
        let editada;
        try { editada = await window.EditorImagen.abrir(lista[k], { modo: 'recortar', proporcion: '1:1', ...(cont ? { contador: cont } : {}) }); } catch (e) { editada = lista[k]; }
        if (!editada) continue;                                             // la canceló: se sigue con la próxima
        try {
          const [rec, ori] = await Promise.all([M.comprimir(editada, { lado: 1280, maxChars: 1000000 }), M.comprimir(lista[k], { lado: 1600, maxChars: 1100000 })]);
          const id = M.uuid(), creado = Date.now();
          /* Vista previa: espera a que se toque "Añadir al Álbum" (devuelve el borrador) o se descarte (null) */
          const nota = await abrirPolaroid({ k: 'a' + id, id, propia: true, src: rec.dataUrl, srcOrig: ori.dataUrl, autor: M.yo(), creado, pie: '' }, null, true, true, cont);
          if (!nota) continue;
          const f = { id, autor: M.yo(), creado, w: rec.w, h: rec.h, recortada: true, _src: rec.dataUrl, _srcOrig: ori.dataUrl, _pend: true };
          const tiene = nota.titulo || nota.descripcion || nota.fecha;
          if (tiene) { A.srv.notas['a' + id] = { titulo: nota.titulo || '', descripcion: nota.descripcion || '', fecha: nota.fecha || '', por: M.yo(), t: Date.now() }; A.notasPend.add('a' + id); }
          A.srv.fotos.unshift(f); A.firma = ''; A.quieto = true; pintarAlbum();
          M.api('/album', { metodo: 'POST', cuerpo: { id, recorte: rec.dataUrl, original: ori.dataUrl, w: rec.w, h: rec.h } })
            .then(() => { delete f._pend; if (!tiene) return; return M.api('/album/nota', { metodo: 'POST', cuerpo: { k: 'a' + id, titulo: nota.titulo || '', descripcion: nota.descripcion || '', fecha: nota.fecha || '' } }).then(() => { A.notasPend.delete('a' + id); }).catch((e) => M.avisar(e.message || 'La foto se añadió, pero no se pudo guardar su título.', 'error')); })
            .catch((e) => { A.srv.fotos = A.srv.fotos.filter((x) => x !== f); delete A.srv.notas['a' + id]; A.notasPend.delete('a' + id); A.firma = ''; if (P && P.k === 'a' + id) cerrarPolaroid(); pintarAlbum(); M.avisar(e.message || 'No se pudo agregar la foto.', 'error'); });
        } catch (e) { M.avisar(e.message || 'No se pudo agregar la foto.', 'error'); }
      }
    }

    /* ---- Foto en primer plano ---- */
    let P = null;   // foto abierta: { k, el, cerrando, … }
    /* [v4.5.0] previa = true: la foto todavía NO está en el álbum. Se ve igual que una foto del álbum (título, día, descripción en el dorso) pero con un botón "Añadir al Álbum" debajo;
       nada se sube hasta tocarlo, y cerrar la ventana la descarta. Devuelve una promesa que se cumple con true (se añadió) o false (se descartó). */
    function abrirPolaroid(f, origen, nueva = false, previa = false, contador = '') {
      if (P) return Promise.resolve(false);
      const k = factorAnim(), n0 = notaDe(f.k), yoMismo = M.yo(), giro = giroDe(f.k);
      P = { k: f.k, cerrando: false, previa, nota: { titulo: '', descripcion: '', fecha: '' }, fin: null };
      const promesa = new Promise((ok) => { P.fin = ok; }), esPrevia = previa;
      const el = h('div', { class: 'modal-fondo pol-foco', id: 'modalPolaroid', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Foto del álbum' });
      /* [v4.3.0] El título es un cuadro de hasta DOS líneas: no deja escribir más cuando ya no entra en la parte blanca del marco (ver ajustarTitulo) */
      const titulo = h('textarea', { class: 'pol-titulo', rows: '1', maxlength: String(LIM_TIT_ALBUM), placeholder: f.pie || 'Escribe un título…', 'aria-label': 'Título de la foto', autocomplete: 'off', enterkeyhint: 'done', spellcheck: 'false' });
      titulo.value = n0.titulo;
      const desc = h('textarea', { class: 'pol-desc', maxlength: String(LIM_DESC_ALBUM), placeholder: 'Escribe una descripción…', 'aria-label': 'Descripción de la foto', rows: 7 });   // [v4.3.0] este texto se ve mientras no hay descripción
      desc.value = n0.descripcion;
      /* Imagen: la de arriba es lo que se ve en el álbum (recortada); la de abajo, la foto original completa (se descarga recién al pedirla, si es una foto del álbum) */
      const imgRec = h('img', { class: 'pol-img pol-img--recorte', src: f.src, alt: '', draggable: 'false' });
      const imgCom = h('img', { class: 'pol-img pol-img--completa', alt: '', draggable: 'false' });
      const chipIc = icono('fullscreen'), chipTx = h('span', { text: 'Ver completa' });
      let completa = false;
      const marco = h('button', { class: 'pol-marco', type: 'button', 'aria-pressed': 'false', 'aria-label': 'Alternar entre la foto recortada y la foto original completa', onclick: () => {
        completa = !completa; if (completa && !imgCom.getAttribute('src')) imgCom.src = f.propia ? f.srcOrig : f.src;
        marco.classList.toggle('pol-marco--completa', completa); marco.setAttribute('aria-pressed', String(completa)); chipIc.textContent = completa ? 'crop' : 'fullscreen'; chipTx.textContent = completa ? 'Ver recorte' : 'Ver completa';
      } }, imgCom, imgRec, h('span', { class: 'pol-chip' }, chipIc, chipTx));
      const btnDesc = h('button', { class: 'pol-btn', type: 'button', onclick: () => girar(true) }, icono('flip_to_back'), h('span', { text: 'Voltear' }));   // [v4.3.0] "Voltear" (antes "Descripción")
      const btnVolver = h('button', { class: 'pol-btn', type: 'button', onclick: () => girar(false) }, icono('flip_to_front'), h('span', { text: 'Voltear' }));
      /* [v4.2.0] Fecha abajo a la izquierda: se pone sola (el día en que se subió la foto) y se puede cambiar a otro día tocándola (calendario del teléfono); el botón de al lado vuelve al día automático */
      const fechaTx = h('span', { class: 'pol-fecha__txt' }), fechaAuto = f.creado ? aLocal(f.creado) : '';
      const btnFecha = h('button', { class: 'pol-fecha', type: 'button', title: 'Cambiar el día de la foto', 'aria-label': 'Cambiar el día de la foto', onclick: async () => {   // [v4.4.0] el día se elige con el calendario de la aplicación (selectores.js), no con el del celular
        const v = M.selectores ? await M.selectores.fecha({ valor: fechaDeFoto(f), titulo: 'Día de la foto', min: '1900-01-01', max: '2100-12-31' }) : undefined;
        if (v) ponerFecha(v);
      } }, icono('calendar_month'), fechaTx);
      const btnFechaAuto = h('button', { class: 'pol-fecha__auto', type: 'button', title: 'Volver al día en que se subió', 'aria-label': 'Volver al día en que se subió la foto', onclick: () => ponerFecha('') }, icono('restart_alt'));
      const pintarFecha = () => { const fe = fechaDeFoto(f); fechaTx.textContent = fmtFecha(fe); btnFechaAuto.hidden = !notaDe(f.k).fecha || notaDe(f.k).fecha === fechaAuto; };
      pintarFecha();
      const frente = h('div', { class: 'pol-cara pol-frente' }, marco, h('div', { class: 'pol-pie' }, titulo, h('div', { class: 'pol-pie__fila' }, h('div', { class: 'pol-fecha-caja' }, btnFecha, btnFechaAuto), btnDesc)));
      const dorso = h('div', { class: 'pol-cara pol-dorso', inert: true }, h('p', { class: 'pol-dorso__tit' }, icono('edit_note'), h('span', { text: 'Descripción' })), desc,
        h('div', { class: 'pol-dorso__pie' }, h('span', { class: 'pol-dorso__firma', text: '' }), btnVolver));
      const card = h('div', { class: 'pol-card' }, frente, dorso), volando = h('div', { class: 'pol-flip' }, card);
      const info = h('div', { class: 'pol-info' }, h('span', { class: `pol-info__quien pol-info__quien--${f.autor}`, text: nombreDe(f.autor) }), h('span', { text: previa ? ` · vista previa${contador ? ' · ' + contador : ''}` : ` · subida el ${fmtFecha(aLocal(f.creado))}` }));   // [v4.2.0] la fecha de abajo del marco es la de la foto (editable); acá queda la de subida
      if (!previa && f.propia && f.autor === yoMismo) info.append(h('button', { class: 'pol-info__borrar', type: 'button', onclick: borrar }, icono('delete'), h('span', { text: 'Borrar' })));
      const cerrarBtn = h('button', { class: 'pol-cerrar', type: 'button', 'aria-label': 'Cerrar', onclick: () => cerrarPolaroid() }, icono('close'));
      const btnAnadir = previa ? h('button', { class: 'btn btn--yo btn--bloque pol-anadir', type: 'button', onclick: () => P && P.anadir && P.anadir() }, icono('add_photo_alternate'), h('span', { text: 'Añadir al Álbum' })) : null;   // [v4.5.0] solo en la vista previa
      if (previa) el.classList.add('pol-foco--previa');
      el.append(h('div', { class: 'pol-foco__escena' }, volando, info, btnAnadir), cerrarBtn);
      Object.assign(P, { el, volando, card, origen, giro, titulo, desc, frente, dorso, k: f.k, f });
      /* Guardado del título / la descripción: se manda 0,7 s después de dejar de escribir (y al cerrar); se ve al instante */
      const timers = {}, guardar = (campo) => {
        const valor = (campo === 'titulo' ? titulo : desc).value.trim(); clearTimeout(timers[campo]); delete timers[campo];
        if (previa) { P.nota = { ...P.nota, [campo]: valor, por: yoMismo, t: Date.now() }; return; }   // [v4.5.0] vista previa: queda en el borrador, no se manda al servidor
        A.srv.notas[f.k] = { ...notaDe(f.k), [campo]: valor, por: yoMismo, t: Date.now() }; if (!A.srv.notas[f.k].titulo && !A.srv.notas[f.k].descripcion && !A.srv.notas[f.k].fecha) delete A.srv.notas[f.k];   // [v4.2.0] con un día puesto a mano la nota se conserva
        A.notasPend.add(f.k); refrescarTarjeta(f.k);
        M.api('/album/nota', { metodo: 'POST', cuerpo: { k: f.k, [campo]: valor } }).then(() => { if (!Object.keys(timers).length) A.notasPend.delete(f.k); }).catch((e) => M.avisar(e.message || 'No se pudo guardar.', 'error'));
      };
      const alEscribir = (campo) => () => { clearTimeout(timers[campo]); timers[campo] = setTimeout(() => guardar(campo), 700); };
/* [v4.4.0] Título: se escribe con la misma letra (en % del ancho de la imagen) que se verá en la foto chica. Si lo escrito no entra en 2 líneas se achica la letra y,
         si ni así entra, no se deja agregar más. El cuadro crece hasta 2 líneas. */
      const altoMax = () => { const cs = getComputedStyle(titulo), lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2; return lh * 2 + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth); };
      const cabeTitulo = () => { titulo.style.height = 'auto'; const h0 = titulo.scrollHeight + titulo.offsetHeight - titulo.clientHeight; titulo.style.height = Math.min(h0, altoMax()) + 'px'; };
      const ponerEsc = (a) => { titulo.style.setProperty('--esc', a.esc); cabeTitulo(); };
      P.ajustarTitulo = () => { let v = titulo.value.replace(/\s*\n+\s*/g, ' '), a = ajusteTitulo(v); while (!a.cabe && v.length) { v = v.slice(0, -1); a = ajusteTitulo(v); } if (v !== titulo.value) titulo.value = v; ponerEsc(a); };
      ponerEsc(ajusteTitulo(titulo.value));   // al abrir solo se ajusta el tamaño (no se recorta lo que ya estaba guardado)
      titulo.addEventListener('input', (e) => { if (!e.isComposing) P.ajustarTitulo(); alEscribir('titulo')(); });
      titulo.addEventListener('compositionend', () => P.ajustarTitulo());
      desc.addEventListener('input', alEscribir('descripcion'));
      titulo.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); titulo.blur(); } });
      P.vaciar = () => Object.keys(timers).forEach((c) => guardar(c));
      /* [v4.2.0] Cambiar el día: se ve al instante y se guarda enseguida. '' (o el mismo día en que se subió) = vuelve al día automático. */
      function ponerFecha(valor) {
        if (valor === fechaAuto) valor = '';
        if (esPrevia) { P.nota = { ...P.nota, fecha: valor }; pintarFecha(); return; }   // [v4.5.0] vista previa: solo el borrador
        const previa = notaDe(f.k);
        A.srv.notas[f.k] = { ...previa, fecha: valor }; if (!A.srv.notas[f.k].titulo && !A.srv.notas[f.k].descripcion && !valor) delete A.srv.notas[f.k];
        A.notasPend.add(f.k); pintarFecha(); refrescarTarjeta(f.k); A.firma = '';
        M.api('/album/nota', { metodo: 'POST', cuerpo: { k: f.k, fecha: valor } }).then(() => { if (!Object.keys(timers).length) A.notasPend.delete(f.k); })
          .catch((e) => { A.srv.notas[f.k] = previa; if (!previa.titulo && !previa.descripcion && !previa.fecha) delete A.srv.notas[f.k]; pintarFecha(); refrescarTarjeta(f.k); A.firma = ''; M.avisar(e.message || 'No se pudo guardar la fecha.', 'error'); });
      }
      /* Firma del dorso: quién escribió la descripción y cuándo */
      P.firmar = () => { const nn = notaDe(f.k); dorso.querySelector('.pol-dorso__firma').textContent = nn.descripcion && nn.por ? `Escrito por ${nombreDe(nn.por)}` : ''; };
      P.firmar();
      function girar(atras) {
        P.vaciar(); P.atras = atras; card.classList.toggle('pol-card--girada', atras); frente.inert = atras; dorso.inert = !atras; if (atras) P.firmar();
        /* [v4.3.0] Al dar vuelta la foto ya NO se selecciona la descripción sola: se ve "Escribe una descripción…" y se escribe tocando el dorso */
      }
      async function borrar() {
        if (!(await M.confirmar({ titulo: '¿Borrar esta foto del álbum?', texto: 'Se borra la foto, su título y su descripción. No se puede deshacer.', boton: 'Borrar', icono: 'hide_image' }))) return;
        const id = f.id, antes = A.srv.fotos;
        A.srv.fotos = A.srv.fotos.filter((x) => x.id !== id); delete A.srv.notas['a' + id]; A.firma = '';
        await cortarPolaroid();   // [v4.3.0] la foto se corta en tiras y se desvanece antes de cerrar
        await cerrarPolaroid(true);
        pintarAlbum();
        try { await M.api('/album/' + id, { metodo: 'DELETE' }); } catch (e) { A.srv.fotos = antes; A.firma = ''; pintarAlbum(); M.avisar(e.message || 'No se pudo borrar la foto.', 'error'); }
      }
      /* Abre: se agrega, se esconde la foto chica y la grande sale volando desde su lugar (FLIP: se mide dónde estaba y dónde queda, y se anima la diferencia) */
      document.body.append(el); M.abrirModal(el);
      const r0 = origen && origen.isConnected ? origen.getBoundingClientRect() : null, r1 = volando.getBoundingClientRect();
      if (origen && origen.isConnected) origen.style.visibility = 'hidden';
      if (k && r0) {
        volando.style.transition = 'none';
        volando.style.transform = `translate(${r0.left + r0.width / 2 - (r1.left + r1.width / 2)}px, ${r0.top + r0.height / 2 - (r1.top + r1.height / 2)}px) scale(${r0.width / r1.width}) rotate(${giro}deg)`;
        void volando.offsetWidth;
        /* [v4.3.0] Antes de arrancar se espera (máx. 120 ms) a que la imagen esté decodificada: así la animación no se traba en los primeros cuadros */
        Promise.race([imgRec.decode ? imgRec.decode().catch(() => {}) : Promise.resolve(), espera(120)]).then(() => { if (!P || P.el !== el) return; volando.style.transition = `transform ${Math.round(440 * k)}ms var(--ease-rebote)`; volando.style.transform = ''; });
      } else if (k) { volando.classList.add('pol-flip--entra'); }
      requestAnimationFrame(() => el.classList.add('pol-foco--on'));
      /* Si el botón "atrás" del celular cierra la ventana (lo hace script.js), se limpia todo igual */
      P.obs = new MutationObserver(() => { if (el.hidden && P && P.el === el) limpiarPolaroid(); }); P.obs.observe(el, { attributes: true, attributeFilter: ['hidden'] });
      P.teclas = (e) => { if (e.key === 'Escape' && P && !P.cerrando) { e.preventDefault(); e.stopPropagation(); cerrarPolaroid(); } };
      document.addEventListener('keydown', P.teclas, true);
      el.addEventListener('mousedown', (e) => { if (e.target === el || e.target.classList.contains('pol-foco__escena')) cerrarPolaroid(); });
      if (nueva) setTimeout(() => { if (P && P.el === el) titulo.focus({ preventScroll: true }); }, 700 * k + 50);
      /* [v4.5.0] "Añadir al Álbum" (solo vista previa): se cierra la ventana y la promesa se cumple con el borrador (título, descripción, día) para que quien llamó suba la foto */
      P.anadir = () => { if (!P || P.cerrando) return; P.vaciar(); P.anadido = true; cerrarPolaroid(true); };
      return promesa;
    }
    /* [v4.5.0] Animación de borrado "a la fuerza": alguien enojado agarra la foto, la sacude y la RASGA por una línea irregular (de arriba hacia abajo, abriéndose en V);
       cada mitad vuelve a rasgarse por otra línea dentada y los pedazos salen disparados / caen girando. Nada se corta limpio: todos los bordes son zigzag y llevan
       una fibra blanca de papel arrancado. Cada pedazo es una copia de la cara de la foto con dos recortes (clip-path) estáticos; solo se animan transform y opacity
       (baratos para el teléfono). Con animaciones apagadas no hace nada. Mantiene el contrato con cerrarPolaroid: P.cortada = true y ~1 s * factor de espera. */
    async function cortarPolaroid() {
      const k = factorAnim(); if (!P || !k) return;
      const { card, frente, volando } = P;
      if (P.atras) { P.atras = false; card.classList.remove('pol-card--girada'); frente.inert = false; await espera(330 * k); }
      const R = (a, b) => a + Math.random() * (b - a), r1 = (v) => Math.round(v * 10) / 10;
      /* [v4.5.1] Líneas de rasgado más naturales: muchos puntos con una ondulación lenta (la mano que tira) más un temblor fino (las fibras que se cortan),
         en vez de unos pocos dientes grandes que parecían rayos. t va de 0 a 100 a lo largo de la línea y "dev" es cuánto se aparta de la recta, en %. */
      const rasgar = (n, ini, fin, ondaMax, ruido) => { const f1 = R(0.9, 1.6), f2 = R(2.2, 3.6), a1 = R(0.5, 1) * ondaMax, a2 = R(0.2, 0.5) * ondaMax, p1 = R(0, 6.3), p2 = R(0, 6.3);
        return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, borde = i === 0 || i === n ? 0.4 : 1; return [t * 100, (ini + (fin - ini) * t + (Math.sin(t * 6.283 * f1 + p1) * a1 + Math.sin(t * 6.283 * f2 + p2) * a2 + R(-ruido, ruido)) * borde)]; }); };
      const rasgo1 = rasgar(40, R(44, 50), R(50, 56), 5, 1.3).map(([y, x]) => [r1(x), r1(y)]);         // de arriba a abajo: [x, y]
      const rasgo2 = () => rasgar(34, R(40, 58), R(40, 58), 4, 0.9).map(([x, y]) => [r1(x), r1(y)]);   // de lado a lado: [x, y]
      const lista = (pts) => pts.map(([x, y]) => `${x}% ${y}%`).join(', '), inv = (pts) => pts.slice().reverse();
      const poli = (pts) => pts.map(([x, y]) => `${x},${y}`).join(' ');
      const clon = () => { const c = frente.cloneNode(true); c.removeAttribute('inert'); c.setAttribute('aria-hidden', 'true'); c.querySelectorAll('button,textarea,input').forEach((x) => { x.tabIndex = -1; x.disabled = true; }); return c; };
      /* Borde de papel arrancado: franja blanca (con una segunda más ancha, translúcida y entrecortada que imita las fibras) que sigue EXACTAMENTE la línea de rasgado. Va DENTRO de los recortes
         del pedazo, así solo se ve la mitad de la franja que cae del lado del pedazo y nunca queda una línea suelta flotando donde ya no hay papel. */
      const fibra = (...lineas) => { const f = h('div', { class: 'pol-fibras' }); f.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none">${lineas.map(([pts, cls]) => `<polyline class="pol-fibra-ancha ${cls}" points="${poli(pts)}"/><polyline class="${cls}" points="${poli(pts)}"/>`).join('')}</svg>`; return f; };
      const mitad = (lado) => {
        const izq = lado === 'a', r2 = rasgo2(), dir = izq ? -1 : 1;
        const c1 = `polygon(${izq ? '0% 0%' : '100% 0%'}, ${lista(rasgo1)}, ${izq ? '0% 100%' : '100% 100%'})`;   // la mitad (izquierda o derecha) de la línea 1
        const arriba = `polygon(0% 0%, 100% 0%, ${lista(inv(r2))})`, abajo = `polygon(0% 100%, 100% 100%, ${lista(inv(r2))})`;   // antes / después de la línea 2
        const dentro = (rasgo2Poly) => h('div', { class: 'pol-rasga__c1', style: `clip-path:${c1}` }, h('div', { class: 'pol-rasga__c2', style: `clip-path:${rasgo2Poly}` }, clon(), fibra([rasgo1, 'pol-fibra--1'], [r2, 'pol-fibra--2'])));
        const trozo = (esArriba) => h('div', { class: 'pol-rasga__trozo pol-rasga__trozo--' + (esArriba ? 'arriba' : 'abajo'),
          style: `--tx:${r1(dir * (esArriba ? R(70, 120) : R(10, 50)))}px; --ty:${r1(esArriba ? R(-30, 10) : R(150, 230))}px; --tr:${r1(dir * (esArriba ? R(18, 40) : R(-30, 30)))}deg;` },
          dentro(esArriba ? arriba : abajo));
        return h('div', { class: 'pol-rasga__mitad pol-rasga__mitad--' + lado, style: `--dx:${r1(dir * R(26, 44))}px; --dy:${r1(R(-8, 12))}px; --rot:${r1(dir * R(10, 17))}deg; --sac:${r1(R(2, 4))}px;` }, trozo(true), trozo(false));
      };
      const capa = h('div', { class: 'pol-rasga', 'aria-hidden': 'true', style: `--rasga-ms:${Math.round(1100 * k)}ms` }, mitad('a'), mitad('b'));
      volando.append(capa); card.style.visibility = 'hidden'; P.el.querySelector('.pol-info').style.opacity = '0'; P.cortada = true;
      await espera(1050 * k);
    }
    function limpiarPolaroid() {
      if (!P) return; const { el, origen, obs, teclas } = P;
      if (obs) obs.disconnect(); document.removeEventListener('keydown', teclas, true);
      if (origen && origen.isConnected) origen.style.visibility = '';
      const { fin, anadido, nota } = P; el.remove(); P = null;
      if (fin) fin(anadido ? nota : null);   // [v4.5.0] vista previa: devuelve el borrador si se añadió, o null si se descartó
      if (actual === 'album') pintarAlbum();
    }
    /* Cierra: si estaba dada vuelta se endereza; la foto vuelve volando a su lugar en el álbum (o se achica y se va si ya no está) y el fondo se aclara */
    async function cerrarPolaroid(sinVolver = false) {
      if (!P || P.cerrando) return;
      /* [v4.5.0] Vista previa con algo escrito: antes de descartarla se pregunta (así un toque afuera no borra lo escrito) */
      if (P.previa && !P.anadido) { P.vaciar(); if ((P.nota.titulo || P.nota.descripcion) && !(await M.confirmar({ titulo: '¿Descartar esta foto?', texto: 'Todavía no se agregó al álbum: se pierde la foto y lo que escribiste.', boton: 'Descartar', icono: 'delete' }))) return; if (!P || P.cerrando) return; }
      P.cerrando = true;
      const { el, volando, card, origen, giro, k: clave } = P, k = factorAnim();
      P.vaciar();
      if (P.atras) { card.classList.remove('pol-card--girada'); P.frente.inert = false; await espera(330 * k); }
      el.classList.remove('pol-foco--on');
      const destino = !sinVolver && origen && origen.isConnected ? origen : (!sinVolver ? A.cuerpo && A.cuerpo.querySelector(`.pol[data-k="${CSS.escape(clave)}"]`) : null);
      if (k && P.cortada) { await espera(300 * k); }   // [v4.3.0] la foto ya se deshizo (ver cortarPolaroid): solo falta que se aclare el fondo
      else if (k) {
        const r1 = volando.getBoundingClientRect(), r0 = destino ? destino.getBoundingClientRect() : null;
        volando.style.transition = `transform ${Math.round(380 * k)}ms var(--ease-entrada), opacity ${Math.round(380 * k)}ms var(--ease-suave)`;
        if (r0) { volando.style.transform = `translate(${r0.left + r0.width / 2 - (r1.left + r1.width / 2)}px, ${r0.top + r0.height / 2 - (r1.top + r1.height / 2)}px) scale(${r0.width / r1.width}) rotate(${giro}deg)`; volando.style.opacity = '0.2'; }
        else { volando.style.transform = 'translateY(40px) scale(.8)'; volando.style.opacity = '0'; }
        await espera(400 * k);
      }
      if (P && P.el === el) { M.cerrarModal(el); limpiarPolaroid(); }
    }

    /* ----------------------------------------- IDEAS ("¿Qué hacemos hoy?") ----------------------------------------- */
    const I = { vistos: new Set(), firma: '', recien: null, ideas: [], armada: false, filtro: 'pendientes', campo: null, lista: null, sorteo: null, cargada: false, cargando: false, pendIds: new Set() };
    const LIM_IDEA = 120;
    function armarIdeas() {
      if (I.armada) return; I.armada = true;
      I.campo = h('input', { class: 'campo__entrada', type: 'text', maxlength: String(LIM_IDEA), placeholder: 'Una idea para hacer juntos…', 'aria-label': 'Nueva idea', autocomplete: 'off', enterkeyhint: 'done' });
      I.campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); agregarIdea(); } });
      I.sorteo = h('div', { class: 'idea-sorteo', 'aria-live': 'polite' });
      I.lista = h('ul', { class: 'ideas' });
      I.selector = h('div', { class: 'segmento xs-periodo', role: 'radiogroup', 'aria-label': 'Filtrar ideas' }, [['pendientes', 'Pendientes'], ['hechas', 'Hechas'], ['todas', 'Todas']].map(([id, txt]) =>
        h('button', { class: 'segmento__btn' + (id === I.filtro ? ' segmento__btn--activo' : ''), type: 'button', role: 'radio', 'aria-checked': String(id === I.filtro), 'data-f': id, text: txt, onclick: () => { I.filtro = id; I.vistos.clear(); pintarIdeas(true); } })));
      vistas.ideas.replaceChildren(cabecera('lightbulb', '¿Qué hacemos hoy?', 'Anotá ideas para hacer juntos y, cuando no sepan qué elegir, sorteá una.'),
        h('div', { class: 'tarjeta idea-nueva' }, h('div', { class: 'idea-nueva__fila' }, I.campo, h('button', { class: 'btn btn--identidad', type: 'button', onclick: agregarIdea, 'aria-label': 'Agregar idea' }, icono('add'))),
          h('button', { class: 'btn btn--fantasma btn--bloque idea-sortear', type: 'button', onclick: sortearIdea }, icono('casino'), 'Sortear una idea')),
        I.sorteo, h('div', { class: 'xs-selector' }, I.selector), I.lista);
    }
    /* Pinta la lista. [v3.4.1] Solo se vuelve a dibujar si algo cambió, y solo las ideas NUEVAS en pantalla entran con animación (el refresco automático ya no las repite).
       I.vistos = ids que ya se mostraron; I.recien = idea que se acaba de tildar (su casilla hace "pop"). */
    function pintarIdeas(forzar) {
      I.selector.querySelectorAll('.segmento__btn').forEach((b) => { const a = b.dataset.f === I.filtro; b.classList.toggle('segmento__btn--activo', a); b.setAttribute('aria-checked', String(a)); });
      const lista = I.ideas.filter((x) => (I.filtro === 'todas' ? true : I.filtro === 'hechas' ? x.hecha : !x.hecha)).sort((a, b) => b.creado - a.creado);
      const firma = JSON.stringify([I.filtro, I.cargada, lista.map((x) => [x.id, x.texto, x.hecha, x.hechaPor])]);
      if (firma === I.firma && !forzar && !I.recien) return;
      I.firma = firma;
      if (!lista.length) { I.lista.replaceChildren(h('li', { class: 'idea-vacia' }, vacioMsg('lightbulb', !I.cargada ? 'Cargando…' : I.filtro === 'hechas' ? 'Todavía no hicieron ninguna idea.' : 'No hay ideas pendientes. ¡Anotá la primera!'))); return; }
      let n = 0;
      I.lista.replaceChildren(...lista.map((x) => {
        const nueva = !I.vistos.has(x.id); I.vistos.add(x.id);
        const pop = I.recien === x.id;
        return h('li', { class: `idea idea--${x.autor}` + (x.hecha ? ' idea--hecha' : '') + (nueva ? ' idea--entra' : '') + (pop ? ' idea--pop' : ''), 'data-id': x.id, style: idx(nueva ? n++ : 0, 10) },
          h('button', { class: 'idea__check', type: 'button', role: 'checkbox', 'aria-checked': String(x.hecha), 'aria-label': x.hecha ? 'Marcar como pendiente' : 'Marcar como hecha', onclick: () => alternarIdea(x) }, icono(x.hecha ? 'check_circle' : 'radio_button_unchecked', x.hecha)),
          h('span', { class: 'idea__cuerpo' }, h('span', { class: 'idea__texto', text: x.texto }),
            h('span', { class: 'idea__meta' }, avatar(x.autor, 'avatar--mini'), h('span', { text: x.hecha ? `Hecha${x.hechaPor ? ' por ' + nombreDe(x.hechaPor) : ''}` : `de ${nombreDe(x.autor)}` }))),
          h('button', { class: 'btn-icono idea__borrar', type: 'button', 'aria-label': 'Borrar la idea', onclick: () => borrarIdea(x) }, icono('delete')));
      }));
      I.recien = null;
    }
    /* Hace desaparecer una idea con animación (se desliza y se achica) antes de sacarla de la lista; con animaciones apagadas es inmediato */
    function salirIdea(id) {
      const li = I.lista.querySelector(`.idea[data-id="${id}"]`);
      if (!li || M.anim() === 'ninguna') return Promise.resolve();
      li.classList.add('idea--sale');
      return new Promise((ok) => setTimeout(ok, M.anim() === 'reducidas' ? 120 : 300));
    }
    async function cargarIdeas() {
      if (I.cargando || !quien()) return; I.cargando = true;
      try {
        const r = await api('/ideas');
        const local = I.ideas.filter((x) => I.pendIds.has(x.id));                       // lo que todavía no confirmó el servidor se conserva tal cual
        I.ideas = [...r.ideas.filter((x) => !I.pendIds.has(x.id)), ...local]; I.cargada = true; pintarIdeas();
      } catch (e) { /* sin conexión: se reintenta */ } finally { I.cargando = false; }
    }
    async function agregarIdea() {
      const texto = I.campo.value.trim().slice(0, LIM_IDEA); if (!texto) return void M.falta(I.campo, 'Escribe una idea.');   // [v4.0.0] lleva al campo, tiembla y se pone rojo
      const id = M.uuid(), idea = { id, autor: quien(), texto, hecha: false, hechaPor: '', hechaEn: 0, creado: Date.now() };
      I.campo.value = ''; I.ideas.push(idea); I.pendIds.add(id); if (I.filtro === 'hechas') { I.filtro = 'pendientes'; I.vistos.clear(); } pintarIdeas();
      try { const r = await api('/ideas', { metodo: 'POST', cuerpo: { id, texto } }); const k = I.ideas.findIndex((x) => x.id === id); if (k >= 0) I.ideas[k] = r.idea; }
      catch (e) { I.ideas = I.ideas.filter((x) => x.id !== id); I.campo.value = texto; avisar(e.message || 'No se pudo guardar la idea.', 'error'); }
      finally { I.pendIds.delete(id); pintarIdeas(); }
    }
    async function alternarIdea(x) {
      x = I.ideas.find((y) => y.id === x.id) || x;                                     // [v3.4.1] siempre la copia actual (el refresco automático puede haber cambiado el objeto)
      const antes = { hecha: x.hecha, hechaPor: x.hechaPor }, nueva = !x.hecha;
      if (I.filtro !== 'todas') await salirIdea(x.id);                                  // en "Pendientes" / "Hechas" la idea se va con animación; en "Todas" se queda y hace "pop"
      x.hecha = nueva; x.hechaPor = nueva ? quien() : ''; I.pendIds.add(x.id); I.recien = x.id; pintarIdeas();
      try { const r = await api('/ideas/' + x.id, { metodo: 'PATCH', cuerpo: { hecha: nueva } }); Object.assign(x, r.idea); }
      catch (e) { Object.assign(x, antes); avisar(e.status === 404 ? 'Esa idea ya no existe.' : (e.message || 'No se pudo guardar el cambio.'), 'error'); if (e.status === 404) I.ideas = I.ideas.filter((y) => y.id !== x.id); I.vistos.delete(x.id); }
      finally { I.pendIds.delete(x.id); pintarIdeas(); }
    }
    async function borrarIdea(x) {
      if (!(await M.confirmar({ titulo: 'Borrar la idea', texto: `¿Borrar «${x.texto}»?`, boton: 'Borrar', icono: 'delete' }))) return;
      await salirIdea(x.id);
      const copia = I.ideas; I.ideas = I.ideas.filter((y) => y.id !== x.id); pintarIdeas();
      try { await api('/ideas/' + x.id, { metodo: 'DELETE' }); } catch (e) { I.ideas = copia; I.vistos.delete(x.id); pintarIdeas(); avisar(e.message || 'No se pudo borrar la idea.', 'error'); }
    }
    /* Sorteo: las ideas pendientes pasan rápido (cada una "cae" en su lugar) y se frena en una con rebote y confeti; después se puede dar por hecha o sortear otra */
    let sorteando = false;
    function sortearIdea() {
      if (sorteando) return;
      const pend = I.ideas.filter((x) => !x.hecha);
      if (pend.length) evento('sorteo');   // [v3.5] logro "Al azar": usar Sortear una idea (solo cuenta si había ideas para sortear)
      if (!pend.length) { I.sorteo.replaceChildren(h('div', { class: 'tarjeta idea-res idea-res--vacio' }, icono('lightbulb'), h('p', { text: 'No hay ideas pendientes para sortear. ¡Anotá alguna arriba!' }))); return; }
      sorteando = true;
      const elegida = pend[Math.floor(Math.random() * pend.length)], texto = h('p', { class: 'idea-res__texto' }, h('span', { class: 'idea-res__tic', text: '…' }));
      I.sorteo.replaceChildren(h('div', { class: 'tarjeta idea-res idea-res--girando' }, icono('casino', true), texto));
      const pasos = pend.length > 1 && M.anim() !== 'ninguna' ? (M.anim() === 'reducidas' ? 6 : 14) : 0;
      let n = 0;
      const paso = () => {
        if (n < pasos) { texto.replaceChildren(h('span', { class: 'idea-res__tic', text: pend[Math.floor(Math.random() * pend.length)].texto })); n++; setTimeout(paso, 60 + n * 14); return; }
        sorteando = false;
        const confeti = M.anim() === 'completas' ? Array.from({ length: 12 }, (_, i) => { const ang = (i / 12) * Math.PI * 2, d = 90 + (i % 3) * 30;
          return h('span', { class: 'idea-res__confeti', style: `--dx:${Math.round(Math.cos(ang) * d)}px;--dy:${Math.round(Math.sin(ang) * d)}px;--ret:${i * 25}ms`, 'aria-hidden': 'true' }, icono(i % 2 ? 'auto_awesome' : 'celebration', true)); }) : [];
        I.sorteo.replaceChildren(h('div', { class: `tarjeta idea-res idea-res--lista idea-res--${elegida.autor}` }, h('div', { class: 'idea-res__fx' }, ...confeti), icono('celebration', true), h('p', { class: 'idea-res__label', text: 'Hoy toca…' }), h('p', { class: 'idea-res__texto idea-res__texto--final', text: elegida.texto }),
          h('div', { class: 'idea-res__acc' },
            h('button', { class: 'btn btn--identidad', type: 'button', onclick: () => { alternarIdea(elegida); I.sorteo.replaceChildren(); } }, icono('check'), '¡Hecho!'),
            h('button', { class: 'btn btn--fantasma', type: 'button', onclick: sortearIdea }, icono('refresh'), 'Otra'))));
      };
      paso();
    }
    function mostrarIdeas() { armarIdeas(); I.vistos.clear(); pintarIdeas(true); cargarIdeas(); programarRefresco(cargarIdeas, 12000); }

    /* ---------- Entrada / salida de las vistas ---------- */

    /* =========================================================================================================
       LOGROS  [NUEVO v3.5]
       Qué hace:
       - Pantalla "Logros": los logros de este año de una persona (los propios o los de la otra), desbloqueados primero, con barra de avance y fecha. Los logros OCULTOS
         se ven como "Logro oculto" (sin nombre ni qué hay que hacer) hasta que se desbloquean; ahí aparecen con su nombre y su descripción.
       - Contenedor de progreso y racha para el perfil (cajaLogros / insigniaRacha): se actualizan solos cuando llegan datos nuevos.
       - Aviso de logro desbloqueado (v3.5.1, del color de quien lo ve): baja desde arriba un cuadradito redondeado con un trofeo → se abre a todo el ancho y dice
         "Logro desbloqueado" → el trofeo cambia por el ícono del logro y el texto por su nombre y descripción (3,5 s) → se cierra, vuelve el trofeo y muestra
         "desbloqueados / totales" → todo sube y desaparece. Suena /sounds/logro.mp3. Si se desbloquean varios, se muestran uno tras otro en la misma caja.
       Los logros los decide el servidor: acá solo se pregunta (después de cada acción y cada minuto) y se muestra lo nuevo.
       ========================================================================================================= */
    const L = { de: '', datos: { M: null, xB: null }, pedido: { M: 0, xB: 0 }, armada: false, cab: null, selector: null, resumen: null, cuerpo: null, firma: '', animar: true,
      vivos: [], cola: [], conteo: null, mostrando: false, tRevisar: 0, tPoll: 0, eventos: new Set() };
    const fmtLogro = (l, n) => (l.meta >= 3600 ? fmtTiempo(n) : String(n));
    /* [v3.8.0] Coronas: C.datos = { total: {M, xB}, ultima: { mes, quien } | null, aviso, resumen } (lo que devuelve GET /api/coronas) */
    const C = { datos: null, pedido: 0 };
    const nombreMes = (m) => MESES_LARGOS[Number(String(m).slice(5, 7)) - 1] || '';   // "2026-11" → "Noviembre"
    async function cargarCoronas() {
      if (!quien()) return;
      C.pedido = Date.now();
      try {
        const r = await api('/coronas'); if (!quien()) return;
        C.datos = r; refrescarVivos();
        /* Si ganaste el mes que terminó y todavía no lo festejaste: animación con corona y confeti (una sola vez) */
        if (r.aviso && window.Anim) {
          const mes = r.aviso; api('/coronas', { metodo: 'POST', cuerpo: { mes } }).catch(() => {});   // se marca como visto ya, para que no vuelva a salir
          window.Anim.ganador({ mes: nombreMes(mes), otro: nombreDe(quien() === 'M' ? 'xB' : 'M'), mios: r.resumen ? r.resumen.mios : 0, suyos: r.resumen ? r.resumen.suyos : 0 });
        }
      } catch (e) { /* se reintenta en la próxima revisión */ }
    }

    async function cargarLogros(de) {
      if (!quien() || (de !== 'M' && de !== 'xB')) return null;
      L.pedido[de] = Date.now();
      try {
        const r = await api('/logros?de=' + de);
        if (!quien()) return null;
        L.datos[de] = r;
        if (de === quien() && r.rachaPerdida && window.Anim) window.Anim.llama(r.rachaPerdida.dias);   // [v3.8.0] entró después de perder la racha: la llama se apaga
        if (de === quien() && r.nuevos && r.nuevos.length) encolarTrofeos(r.nuevos, r);
        refrescarVivos(); if (actual === 'logros') pintarLogros();
        return r;
      } catch (e) { return null; }
    }
    /* Después de cualquier cosa que haga la persona: se pregunta (con una pequeña espera para juntar varias acciones seguidas) si desbloqueó algo */
    function revisarLogros() { clearTimeout(L.tRevisar); L.tRevisar = setTimeout(() => { if (quien()) cargarLogros(quien()); }, 700); }
    /* Eventos que solo pasan en el navegador (tema claro, abrir Novedades, sortear): se avisan una sola vez por sesión */
    async function evento(nombre) {
      if (!quien() || L.eventos.has(nombre)) return;
      L.eventos.add(nombre);
      try { await api('/logros', { metodo: 'POST', cuerpo: { evento: nombre } }); } catch (e) { L.eventos.delete(nombre); }
      revisarLogros();
    }

    /* ----- Contenedores del perfil ----- */
    function pintarVivo(v) {
      const d = L.datos[v.q];
      if (v.tipo === 'racha') {
        v.num.textContent = d ? String(d.racha) : '–'; v.txt.textContent = d && d.racha === 1 ? 'día' : 'días';
        v.el.classList.toggle('perfil__racha--cero', !!d && !d.racha); v.el.title = d ? `Racha: ${d.racha} ${d.racha === 1 ? 'día' : 'días'} seguidos entrando a la app` : 'Racha de días seguidos';
      } else if (v.tipo === 'corona') {
        /* [v3.8.0] corona del color de quien ganó el último mes terminado (hasta que se defina el mes siguiente) */
        const u = C.datos && C.datos.ultima, gana = !!u && u.quien === v.q;
        v.el.hidden = !gana; v.el.title = gana ? `Ganó ${nombreMes(u.mes).toLowerCase()}: tuvo más récords del mes` : '';
      } else {
        v.tit.textContent = (v.q === quien() ? 'Tus logros ' : 'Logros ') + (d ? d.anio : new Date().getFullYear());
        v.barra.style.setProperty('--v', d ? (d.hechos / d.total).toFixed(4) : '0'); v.num.textContent = d ? `${d.hechos} de ${d.total}` : '– de –';
        v.el.classList.toggle('lg-dorado', !!d && d.total > 0 && d.hechos >= d.total);   // [v3.8.0] 100 % de los logros (sin contar los ocultos): contenedor dorado
      }
    }
    /* (los elementos de la lista se limpian acá y no al crearlos: al crearlos todavía no están en la página y se descartarían por error) */
    function refrescarVivos() { L.vivos = L.vivos.filter((v) => v.el.isConnected); L.vivos.forEach(pintarVivo); }
    /* Si no hay datos del perfil que se está mirando (o son viejos) se piden */
    function asegurarDatos(q) { if (!L.datos[q] || Date.now() - L.pedido[q] > 20000) cargarLogros(q); }
    /* Contenedor con la barra de logros de este perfil: tocarlo (en cualquier lado) abre la pantalla de logros de esa persona */
    function cajaLogros(q) {
      const tit = h('span', { class: 'perfil__logros-tit' }), num = h('span', { class: 'perfil__logros-num' }), barra = h('span', { class: 'perfil__logros-barra' });
      const el = h('button', { class: 'perfil__logros', type: 'button', 'aria-label': q === quien() ? 'Ver mis logros' : `Ver los logros de ${nombreDe(q)}`, onclick: () => { L.de = q; M.ir('logros'); } },
        h('span', { class: 'perfil__logros-ic' }, icono('emoji_events', true)),
        h('span', { class: 'perfil__logros-datos' }, tit, h('span', { class: 'perfil__logros-riel', 'aria-hidden': 'true' }, barra)),
        num, icono('chevron_right'));
      const v = { el, q, tipo: 'logros', tit, num, barra }; L.vivos.push(v); pintarVivo(v); asegurarDatos(q);
      return el;
    }
    /* [v3.8.0] Corona junto al nombre del perfil: solo se ve en quien ganó el último mes (ver pintarVivo › 'corona') */
    function coronaPerfil(q) {
      const el = h('span', { class: 'corona-perfil', 'data-q': q, role: 'img', 'aria-label': 'Ganó el último mes', hidden: true }, icono('crown', true));
      const v = { el, q, tipo: 'corona' }; L.vivos.push(v); pintarVivo(v); if (!C.datos || Date.now() - C.pedido > 20000) cargarCoronas();
      return el;
    }
    /* Insignia de racha (fuego + días seguidos) para la esquina del nombre del perfil */
    function insigniaRacha(q) {
      const num = h('b', { class: 'perfil__racha-num' }), txt = h('span', { class: 'perfil__racha-txt' });
      const el = h('span', { class: 'perfil__racha', role: 'status' }, icono('local_fire_department', true), num, txt);
      const v = { el, q, tipo: 'racha', num, txt }; L.vivos.push(v); pintarVivo(v); asegurarDatos(q);
      return el;
    }

    /* ----- Pantalla "Logros" ----- */
    function armarLogros() {
      if (L.armada) return; L.armada = true;
      L.cab = cabecera('emoji_events', 'Logros', '');
      L.selector = h('div', { class: 'segmento xs-periodo', role: 'radiogroup', 'aria-label': 'Logros de' }, ['M', 'xB'].map((q) =>
        h('button', { class: 'segmento__btn', type: 'button', role: 'radio', 'data-q': q, text: nombreDe(q), onclick: () => { L.de = q; L.firma = ''; L.animar = true; marcarLogros(); pintarLogros(); cargarLogros(q); } })));
      L.resumen = h('div', { class: 'tarjeta lg-resumen' });
      L.cuerpo = h('div', { class: 'lg-cuerpo' });
      vistas.logros.replaceChildren(L.cab, h('div', { class: 'xs-selector' }, L.selector), L.resumen, L.cuerpo);
    }
    function marcarLogros() { L.selector.querySelectorAll('.segmento__btn').forEach((b) => { const a = b.dataset.q === L.de; b.classList.toggle('segmento__btn--activo', a); b.setAttribute('aria-checked', String(a)); }); }
    function pintarLogros() {
      const d = L.datos[L.de]; if (!d) { L.resumen.replaceChildren(); L.cuerpo.replaceChildren(vacioMsg('hourglass_empty', 'Cargando logros…')); L.firma = ''; return; }
      const firma = JSON.stringify([L.de, d.anio, d.logros]); if (firma === L.firma) return; L.firma = firma;
      const mio = L.de === quien(), anim = L.animar; L.animar = false;
      L.cab.querySelector('.calv__titulo').textContent = mio ? `Mis logros ${d.anio}` : `Logros de ${nombreDe(L.de)} ${d.anio}`;
      L.cab.querySelector('.calv__sub').textContent = 'Se reinician todos los 1 de enero. Los logros ocultos se revelan al desbloquearlos y no cuentan para el porcentaje.'   // [v3.6.0] aclaración de que los ocultos no cuentan;
      const num = h('strong', { class: 'lg-resumen__num', text: String(d.hechos) });
      if (anim) contar(num, d.hechos, String, 900);
      vistas.logros.dataset.quien = L.de;                                                  // [v3.5.1] el CSS pinta la pantalla del color de la persona de quien son los logros
      L.resumen.className = 'tarjeta lg-resumen' + (anim ? ' lg--anim' : '') + (d.total > 0 && d.hechos >= d.total ? ' lg-dorado' : '');   // [v3.8.0] dorado al llegar al 100 %
      L.resumen.replaceChildren(icono('emoji_events', true), h('div', { class: 'lg-resumen__datos' }, h('div', { class: 'lg-resumen__linea' }, num, h('span', { text: ` de ${d.total} logros` })),
        h('span', { class: 'perfil__logros-riel lg-resumen__riel', 'aria-hidden': 'true' }, h('span', { class: 'perfil__logros-barra', style: `--v:${(d.hechos / d.total).toFixed(4)}` }))));
      let n = 0;
      /* [v3.5.1] Lista estilo Steam: una fila por logro, una debajo de otra. Izquierda: ícono cuadrado; centro: nombre, descripción y (si lleva) barra de avance;
         derecha: "Desbloqueado" y la fecha, o lo que lleva (6 / 10). Los desbloqueados van del color de la persona en tono claro. */
      const fila = (l) => {
        const lado = l.logrado
          ? [h('span', { class: 'lg-fila__estado' }, icono('check_circle', true), h('span', { text: 'Desbloqueado' })), h('span', { class: 'lg-fila__fecha', text: fmtFecha(aLocal(l.fecha)) }), l.oculto ? h('span', { class: 'lg-fila__oculto' }, icono('visibility_off'), h('span', { text: 'Era oculto' })) : null]
          : l.barra ? [h('span', { class: 'lg-fila__num', text: `${fmtLogro(l, l.actual)} / ${fmtLogro(l, l.meta)}` })]
            : l.oculto ? [h('span', { class: 'lg-fila__oculto' }, icono('visibility_off'), h('span', { text: 'Oculto' }))] : [];
        return h('li', { class: 'lg-fila' + (l.logrado ? ' lg-fila--si' : '') + (l.oculto && !l.logrado ? ' lg-fila--oculto' : ''), style: idx(n++, 14) },
          h('span', { class: 'lg-fila__ic' }, icono(l.logrado ? l.icono : l.oculto ? 'visibility_off' : 'lock', l.logrado)),
          h('div', { class: 'lg-fila__cuerpo' }, h('span', { class: 'lg-fila__tit', text: l.titulo }), h('span', { class: 'lg-fila__desc', text: l.desc }),
            l.barra ? h('span', { class: 'lg-fila__riel', 'aria-hidden': 'true' }, h('span', { class: 'lg-fila__barra', style: `--v:${(l.actual / l.meta).toFixed(4)}` })) : null),
          h('div', { class: 'lg-fila__lado' }, lado));
      };
      const hechos = d.logros.filter((l) => l.logrado).sort((a, b) => b.fecha - a.fecha);
      const faltan = d.logros.filter((l) => !l.logrado && !l.oculto), ocultos = d.logros.filter((l) => !l.logrado && l.oculto);   // [v3.6.0] los ocultos sin desbloquear van en su propia sección (no cuentan para el porcentaje)
      L.cuerpo.className = 'lg-cuerpo' + (anim ? ' lg--anim' : '');
      // v3.5.1: replaceChildren() convertía los `null` en el texto "null" (se veía "nullnull" con 0 logros);
      // ahora se filtran los nulos antes de insertar para que no aparezca texto suelto.
      L.cuerpo.replaceChildren(...[
        hechos.length ? h('h4', { class: 'xs-sub', text: `Desbloqueados (${hechos.length})` }) : null, hechos.length ? h('ul', { class: 'lg-lista' }, hechos.map(fila)) : null,
        faltan.length ? h('h4', { class: 'xs-sub', text: `Por desbloquear (${faltan.length})` }) : null, faltan.length ? h('ul', { class: 'lg-lista' }, faltan.map(fila)) : null,
        ocultos.length ? h('h4', { class: 'xs-sub', text: `Ocultos (${ocultos.length})` }) : null, ocultos.length ? h('ul', { class: 'lg-lista' }, ocultos.map(fila)) : null].filter(Boolean));
      /* [v4.7.0] La animación de las filas (y el destello de los desbloqueados) ahora arranca CUANDO CADA FILA ENTRA EN PANTALLA y no todas juntas al abrir:
         antes corría de golpe en toda la lista y las filas de más abajo ya la habían terminado sin que nadie las viera, por eso solo se notaba en las primeras.
         Las filas esperan ocultas (CSS .lg--anim .lg-fila:not(.lg-fila--ve)); al aparecer se les pone .lg-fila--ve con un pequeño escalón (--d) entre las que entran a la vez. */
      if (anim) {
        const filas = [...L.cuerpo.querySelectorAll('.lg-fila')];
        const revelar = (el, k) => { el.style.setProperty('--d', `${Math.min(k, 8) * 55}ms`); el.classList.add('lg-fila--ve'); };
        if (!('IntersectionObserver' in window)) filas.forEach((el, k) => revelar(el, k));
        else {
          const obs = new IntersectionObserver((entradas) => {
            let k = 0;
            entradas.filter((e) => e.isIntersecting).forEach((e) => { revelar(e.target, k++); obs.unobserve(e.target); });
          }, { rootMargin: '0px 0px -6% 0px', threshold: 0.12 });
          filas.forEach((el) => obs.observe(el));
        }
      }
    }
    function mostrarLogros() {
      armarLogros(); if (!L.de) L.de = quien(); L.animar = true; L.firma = '';
      marcarLogros(); pintarLogros(); cargarLogros(L.de);
      programarRefresco(() => cargarLogros(L.de), 15000);
    }

    /* ----- Aviso de logro desbloqueado (del color de quien lo ve) -----
       Fases (atributo data-fase, el CSS hace los movimientos): entra (baja el cuadradito con el trofeo) → abre (se estira a todo el ancho: "Logro desbloqueado") →
       info (ícono y texto del logro, 3,5 s; si hay más logros en espera se cambian en la misma caja) → cuenta (se cierra, vuelve el trofeo y "desbloqueados / totales")
       → sale (sube y desaparece). Tocarlo lo salta. */
    const T_ABRE = 650, T_AVISO = 1700, T_INFO = 3500, T_CUENTA = 2300;     // ms: cuándo se abre, cuánto se ve "Logro desbloqueado", cuánto cada logro y cuánto el contador
    // [v3.7.0] el aviso muestra desbloqueados / TOTALES (antes mostraba los que faltaban)
    function encolarTrofeos(lista, r) { L.cola.push(...lista); if (r) L.conteo = { hechos: r.hechos, total: r.total }; if (!L.mostrando) siguienteTrofeo(); }
    /* [v3.8.0] Antes de mostrar el aviso: si el logro es OCULTO sale primero la animación del ojo; además se espera a que terminen otras animaciones de pantalla completa */
    function siguienteTrofeo() {
      if (!quien() || !L.cola.length) { L.mostrando = false; return; }
      L.mostrando = true;
      const A = window.Anim, previa = A ? (L.cola[0].oculto ? A.ojo() : Promise.resolve()).then(() => A.libre()) : Promise.resolve();
      previa.then(() => { if (!quien() || !L.cola.length) { L.mostrando = false; return; } mostrarTrofeo(); });
    }
    function mostrarTrofeo() {
      const icLogro = h('span', { class: 'trofeo__ic trofeo__ic--logro' }, icono('emoji_events', true));
      const nombre = h('strong', { class: 'trofeo__nombre' }), desc = h('span', { class: 'trofeo__desc' });
      const cuentaNum = h('strong', { class: 'trofeo__cuenta-num' });
      const cuentaIn = h('span', { class: 'trofeo__cuenta-in' }, cuentaNum, h('span', { class: 'trofeo__cuenta-txt', text: 'desbloqueados / totales' }));
      const el = h('div', { class: 'trofeo', role: 'status', 'aria-live': 'polite', 'data-fase': '' },
        h('div', { class: 'trofeo__caja' },
          h('span', { class: 'trofeo__icono' }, h('span', { class: 'trofeo__ic trofeo__ic--trofeo' }, icono('emoji_events', true)), icLogro),
          h('span', { class: 'trofeo__textos' },
            h('span', { class: 'trofeo__t trofeo__t--aviso' }, h('strong', { text: 'Logro desbloqueado' })),
            h('span', { class: 'trofeo__t trofeo__t--info' }, nombre, desc),
            h('span', { class: 'trofeo__t trofeo__t--cuenta' }, cuentaIn))));
      const fase = (f) => { el.dataset.fase = f; };
      const mostrarLogro = (l) => {       // pone el ícono y el texto del logro (y repite el destello si ya se estaba mostrando otro)
        icLogro.replaceChildren(icono(l.icono, true)); nombre.textContent = l.titulo; desc.textContent = l.desc;
        el.classList.remove('trofeo--pulso'); void el.offsetWidth; el.classList.add('trofeo--pulso');
      };
      const c = L.conteo || { hechos: 0, total: 0 };
      cuentaNum.textContent = `${c.hechos} / ${c.total}`;   // [v3.7.0] desbloqueados / totales
      document.body.append(el);
      /* ancho del cuadro compacto del contador: ícono + texto medido (se mide acá porque el texto está tapado y no cambia de tamaño) */
      el.style.setProperty('--trofeo-ancho-cuenta', `${Math.ceil(cuentaIn.getBoundingClientRect().width) + 4 + 48 + 12 + 20}px`);
      M.sonar('logro');
      const timers = []; const en = (ms, fn) => { timers.push(setTimeout(fn, ms)); };
      let cerrado = false, completando = false, mostrados = 0;
      const salir = () => {
        if (cerrado) return; cerrado = true; timers.forEach(clearTimeout); fase('sale');
        setTimeout(() => { el.remove(); setTimeout(siguienteTrofeo, 250); }, 600);
      };
      const mostrarCuenta = () => { timers.forEach(clearTimeout); fase('cuenta'); en(T_CUENTA, salir); };
      const revelar = () => {              // muestra el siguiente logro en espera; cuando no quedan, pasa al contador
        const l = L.cola[0];
        if (!l) return mostrarCuenta();
        if (l.oculto && mostrados > 0) return mostrarCuenta();   // [v3.8.0] un logro oculto va en su propio aviso (precedido por la animación del ojo)
        L.cola.shift(); mostrados++;
        fase('info'); mostrarLogro(l);
        if (l.oculto && window.Anim) window.Anim.confetiOculto();   // [v3.8.0] logro oculto: confeti del color de quien lo desbloqueó
        if (l.id === 'completista' && window.Anim && window.Anim.nivel() !== 'ninguna') {
          /* [v3.8.0] Completista: el aviso se frena en el nombre, se cierra horizontalmente y todo se vuelve dorado con confeti amarillo (ver animaciones.js) */
          completando = true; timers.forEach(clearTimeout);
          window.Anim.completista({ el, logro: l }).catch(() => {}).then(() => { completando = false; salir(); });
          return;
        }
        en(T_INFO, () => { if (L.cola.length && !L.cola[0].oculto) { M.sonar('logro'); revelar(); } else mostrarCuenta(); });   // si lo que sigue es un oculto, primero se cierra este aviso
      };
      el.querySelector('.trofeo__caja').addEventListener('click', () => { if (completando) return; if (el.dataset.fase === 'cuenta' || el.dataset.fase === 'sale') salir(); else { L.cola.length = 0; mostrarCuenta(); } });
      requestAnimationFrame(() => requestAnimationFrame(() => fase('entra')));
      en(T_ABRE, () => fase('abre'));
      en(T_ABRE + T_AVISO, revelar);
    }

    function mostrar(v) {
      actual = v;
      Object.entries(vistas).forEach(([k, el]) => { el.hidden = k !== v; });
      if (v === 'estadisticas') mostrarEstadisticas(); else if (v === 'album') mostrarAlbum(); else if (v === 'ideas') mostrarIdeas(); else if (v === 'logros') mostrarLogros();
      window.scrollTo({ top: 0 });
    }
    function ocultar() { actual = null; clearInterval(timerVista); Object.values(vistas).forEach((el) => { el.hidden = true; }); }

    return {
      mostrar, ocultar,
      /* Un publicación del muro o las fechas del calendario cambiaron: se actualizan los avisos de arriba */
      alCambiarPosts() { pintarHoy(); if (actual === 'album') pintarAlbum(); },
      alCambiarDias() { pintarBanner(); },
      alIniciarSesion() {
        Uso.iniciar(); programarCumple(); pintarBanner(); pintarHoy();
        L.datos = { M: null, xB: null }; L.eventos.clear(); L.cola.length = 0; C.datos = null; cargarLogros(quien()); cargarCoronas();                                  // [v3.5] logros de esta sesión
        clearInterval(L.tPoll); L.tPoll = setInterval(() => { if (document.visibilityState === 'visible') { cargarLogros(quien()); cargarCoronas(); } }, 60000);   // y se revisan cada minuto (racha, horas en la app…)
      },
      alCerrarSesion() {
        Uso.parar(); ocultar(); clearInterval(L.tPoll); clearTimeout(L.tRevisar); L.datos = { M: null, xB: null }; L.cola.length = 0; L.mostrando = false; L.firma = ''; L.de = ''; L.vivos = [];   // [v3.5]
        document.querySelectorAll('.trofeo').forEach((x) => x.remove());
        C.datos = null; E.datos = null; E.firma = ''; I.ideas = []; I.cargada = false; I.vistos.clear(); I.firma = ''; A.firma = ''; cumpleMostrado = false;
        if (caja) { caja.hidden = true; caja.replaceChildren(); caja._firma = ''; } if (cajaHoy) { cajaHoy.hidden = true; cajaHoy._firma = ''; }
        document.querySelectorAll('.cumple').forEach((x) => x.remove());
      },
      /* [v3.5] logros: contenedor y racha del perfil, avisos de eventos del navegador y revisión después de cada acción */
      cajaLogros, insigniaRacha, coronaPerfil, evento, revisarLogros,
      nuevaIdea() { if (I.campo) { I.campo.focus(); I.campo.scrollIntoView({ block: 'center', behavior: 'smooth' }); } },
      LIM_FIJADAS,
    };
  }

  window.Extras = { iniciar };
})();
