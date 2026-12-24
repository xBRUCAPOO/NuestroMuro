/* ============================================================
   offline.js — Modo sin conexión (como WhatsApp)   [NUEVO v4.8.0]
   Qué hace:
   - Con internet, descarga en segundo plano lo que hace falta para ver la app SIN conexión: los datos de cada sección (muro, calendario, álbum, ideas,
     deudas, perfiles, categorías) y las imágenes (fotos del muro, imágenes de los planes, álbum, perfiles y deudas), de la más nueva a la más vieja.
     Todo pasa por el service worker (sw.js), que lo guarda en el dispositivo.
   - [v4.8.1] ¿Cuánto se descarga? Lo elige cada persona en Ajustes → "Descargar en el celular": "Todo" (por defecto: datos + imágenes), "Solo texto" (solo los datos; las imágenes
     se guardan únicamente al abrirlas) o "No" (nada por adelantado; solo queda guardado lo que se va viendo, como antes). Las imágenes se bajan por adelantado solo con Wi-Fi
     (no con datos del celular ni con "ahorro de datos").
   - Muestra un aviso "Sin conexión" cuando se pierde internet y vuelve a actualizar solo cuando regresa.
   - Pide al navegador que NO borre lo guardado cuando falta espacio (almacenamiento persistente).
   Para qué sirve: abrir la app en el celular sin Wi-Fi ni datos y ver los mensajes (publicaciones, comentarios) y las imágenes igual que si hubiera conexión.
   Qué NO hace: publicar, comentar o votar sin conexión (eso sigue necesitando internet; la app avisa y deshace la acción).
   Cómo se conecta: script.js llama Offline.iniciar() al entrar a la sesión, Offline.detener() al cerrarla y Offline.posts(lista) cada vez que se actualiza el muro.
   ============================================================ */
(function () {
  'use strict';
  const CACHE_DATOS = 'muro-datos';                 // mismo nombre que en sw.js: ahí viven los datos y las imágenes guardadas
  const LS_MODO = 'muro_offline_modo';              // [v4.8.1] qué se descarga por adelantado: 'todo' (por defecto) | 'texto' | 'no'
  const LS_ULTIMA = 'muro_offline_ultima';          // cuándo se hizo la última descarga completa (milisegundos)
  const MAX_IMAGENES = 300;                         // tope de imágenes por descarga (las más nuevas primero) para no llenar el celular
  const MIN_LIBRE = 60 * 1024 * 1024;               // si queda menos de esto de espacio, se deja de descargar
  const CADA = 10 * 60 * 1000;                      // se repite la descarga completa cada 10 min mientras la app está a la vista
  /* Datos que se guardan para verlos sin conexión (solo lecturas inocuas: no marcan nada como visto ni desbloquean logros) */
  const DATOS = ['/api/posts', '/api/categorias', '/api/dias', '/api/album', '/api/ideas', '/api/deudas', '/api/perfiles', '/api/novedades', '/api/notas'];   // [v4.9.0] + Notas (tablero privado)

  const $ = (id) => document.getElementById(id);
  let activo = false, iniciado = false, corriendo = false;   // activo = hay sesión (se descarga); iniciado = ya se armaron los temporizadores
  const bajando = new Set();                        // urls que se están descargando ahora (para no pedir dos veces lo mismo)

  /* Modo elegido en Ajustes → Descargar en el celular. Si no se eligió nada vale "todo" */
  function modo() { try { const m = localStorage.getItem(LS_MODO); return m === 'texto' || m === 'no' ? m : 'todo'; } catch (e) { return 'todo'; } }
  const fotosActivadas = () => modo() === 'todo';   // las imágenes solo se bajan por adelantado en "Todo"
  /* ¿La conexión actual permite bajar imágenes por adelantado? Solo Wi-Fi (o cable): no con datos del celular ni con "ahorro de datos" */
  function redPermiteFotos() {
    const c = navigator.connection;
    if (!c) return true;                            // el navegador no informa el tipo de red: se permite
    if (c.saveData) return false;
    if (c.type) return c.type !== 'cellular';       // 'wifi', 'ethernet'… sí; 'cellular' no (Chrome de Android informa el tipo)
    return !/(^|-)2g$/.test(c.effectiveType || '');  // sin tipo: solo se evita una red muy lenta
  }

  /* ----- Aviso "Sin conexión" ----- */
  function pintarAviso() {
    const el = $('avisoOffline'); if (!el) return;
    el.hidden = navigator.onLine !== false;
  }

  /* [v4.9.0] Imágenes de las tarjetas de Notas: la foto de una tarjeta tipo foto y las hasta 4 de las demás */
  function imagenesNotas(notas) {
    const lista = [];
    ((notas && notas.tarjetas) || []).forEach((t) => {
      if (t.imagen) lista.push(`/api/notas/foto/${t.id}`);
      ((t.datos && t.datos.imgs) || []).forEach((i) => lista.push(`/api/notas/img/${i.id}`));
    });
    return lista;
  }
  /* ----- Qué imágenes hay que guardar, según los datos descargados ----- */
  function imagenesDe(datos) {
    const lista = [];
    const posts = (datos['/api/posts'] && datos['/api/posts'].posts) || [];
    posts.forEach((p) => {
      if (p.imagen) lista.push(`/api/imagen/${p.id}`);                                      // publicación de tipo foto
      ((p.datos && p.datos.imgs) || []).forEach((i) => lista.push(`/api/planes/imagen/${i.id}`));   // imágenes de las demás publicaciones
    });
    const album = (datos['/api/album'] && datos['/api/album'].fotos) || [];
    album.forEach((f) => lista.push(`/api/album/imagen/${f.id}`));                           // fotos del álbum (la versión que se ve; el original solo al abrirlo)
    const perf = (datos['/api/perfiles'] && datos['/api/perfiles'].entradas) || [];
    perf.forEach((e) => (e.imagenes || []).forEach((i) => lista.push(`/api/perfiles/imagen/${i.id}`)));   // imágenes de las entradas de perfil
    const movs = (datos['/api/deudas'] && datos['/api/deudas'].movs) || [];
    movs.forEach((m) => { if (m.imagen) lista.push(`/api/deudas/imagen/${m.id}`); });       // imágenes adjuntas a deudas y pagos
    lista.push(...imagenesNotas(datos['/api/notas']));                                       // [v4.9.0] imágenes de las tarjetas de Notas (privadas)
    return lista;
  }

  /* ----- Descarga las imágenes que todavía no están guardadas (3 a la vez). El service worker las guarda solo al pasar por él ----- */
  async function descargar(urls) {
    if (!fotosActivadas() || !redPermiteFotos() || !('caches' in window)) return;
    const cache = await caches.open(CACHE_DATOS);
    const faltan = [];
    for (const u of urls) { if (faltan.length >= MAX_IMAGENES) break; if (!bajando.has(u) && !(await cache.match(u))) faltan.push(u); }
    let i = 0;
    async function obrero() {
      while (activo && i < faltan.length && navigator.onLine !== false && fotosActivadas() && redPermiteFotos()) {
        const u = faltan[i++]; bajando.add(u);
        try {
          if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); if (e.quota && e.quota - e.usage < MIN_LIBRE) { i = faltan.length; break; } }
          const r = await fetch(u, { credentials: 'same-origin' });
          if (r.ok) await r.blob();                 // se lee completa para que quede guardada entera
        } catch (e) { /* sin conexión o error: se reintenta en la próxima descarga */ }
        bajando.delete(u);
      }
    }
    await Promise.all([obrero(), obrero(), obrero()]);
  }

  /* ----- Descarga completa: datos de cada sección + imágenes ----- */
  async function sincronizar() {
    if (!activo || corriendo || navigator.onLine === false || modo() === 'no') return;   // en "No" no se descarga nada por adelantado
    corriendo = true;
    try {
      const datos = {};
      let sinSesion = false;
      await Promise.all(DATOS.map(async (ruta) => {
        try {
          const r = await fetch(ruta, { credentials: 'same-origin' });
          if (r.status === 401) sinSesion = true;
          else if (r.ok) datos[ruta] = await r.json();
        } catch (e) { /* esa sección no se pudo bajar ahora */ }
      }));
      if (sinSesion) return;
      await descargar(imagenesDe(datos));   // (en "Solo texto" descargar() no hace nada: las imágenes quedan para cuando se abran)
      try { localStorage.setItem(LS_ULTIMA, String(Date.now())); } catch (e) { /* sin almacenamiento */ }
    } finally { corriendo = false; mostrarEstado(); }
  }

  /* ----- Ajustes → Descargar en el celular: opciones (Todo / Solo texto / No) y cuánto hay guardado ----- */
  async function mostrarEstado() {
    const grupo = $('offlineOpciones'), txt = $('offlineEstado'); if (!grupo || !txt) return;
    const m = modo();
    grupo.querySelectorAll('[data-modo]').forEach((b) => { const on = b.dataset.modo === m; b.classList.toggle('segmento__btn--activo', on); b.setAttribute('aria-checked', String(on)); });
    let fotos = 0, mb = '';
    try {
      if ('caches' in window) {
        const cache = await caches.open(CACHE_DATOS);
        const ks = (await cache.keys()).filter((k) => /\/imagen\//.test(k.url));
        fotos = ks.length;
        /* Espacio que ocupan las imágenes guardadas: se suma el tamaño que informa cada respuesta (sin leerlas enteras) */
        let bytes = 0;
        for (const k of ks) { const r = await cache.match(k); bytes += +(r && r.headers.get('content-length')) || 0; }
        if (bytes) mb = ` · ${Math.max(0.1, bytes / 1048576).toFixed(bytes < 10485760 ? 1 : 0)} MB`;
      }
    } catch (e) { /* no se pudo medir */ }
    const guardadas = fotos ? `${fotos} imágenes guardadas${mb}` : 'Aún no hay imágenes guardadas';
    txt.textContent = m === 'todo' ? `Texto e imágenes (imágenes con Wi-Fi) · ${guardadas}` : m === 'texto' ? `Solo texto · las imágenes se guardan al abrirlas · ${guardadas}` : 'No se descarga nada por adelantado';
  }

  /* ----- Arranque (lo llama script.js al entrar a la sesión) ----- */
  function iniciar() {
    activo = true;
    if (iniciado) { sincronizar(); return; }          // volvió a iniciar sesión: solo se descarga de nuevo
    iniciado = true;
    /* Pide que el navegador no borre las copias guardadas si falta espacio (así no se pierden las fotos) */
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* no disponible */ }
    setTimeout(sincronizar, 3000);                  // se espera un poco para no competir con la carga del muro
    setInterval(() => { if (document.visibilityState === 'visible') sincronizar(); }, CADA);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { pintarAviso(); let u = 0; try { u = +localStorage.getItem(LS_ULTIMA) || 0; } catch (e) { /* nada */ } if (Date.now() - u > CADA) sincronizar(); } });
  }
  /* Al cerrar sesión se frena todo lo que estaba descargando (el service worker además borra las copias guardadas) */
  function detener() { activo = false; try { localStorage.removeItem(LS_ULTIMA); } catch (e) { /* nada */ } }

  /* Cada vez que el muro se actualiza, se guardan ya las imágenes de lo nuevo (así lo que llega mientras tenés Wi-Fi queda disponible) */
  function posts(lista) {
    if (!activo || !Array.isArray(lista)) return;
    const urls = [];
    lista.forEach((p) => { if (p.imagen) urls.push(`/api/imagen/${p.id}`); ((p.datos && p.datos.imgs) || []).forEach((i) => urls.push(`/api/planes/imagen/${i.id}`)); });
    descargar(urls).then(mostrarEstado);   // (solo hace algo en "Todo")
  }

  /* [v4.9.0] Cada vez que Notas se actualiza, se guardan ya las imágenes de lo nuevo (igual que con el muro) */
  function notas(datos) { if (activo && datos) descargar(imagenesNotas(datos)).then(mostrarEstado); }

  document.addEventListener('DOMContentLoaded', () => {
    pintarAviso();
    window.addEventListener('offline', pintarAviso);
    window.addEventListener('online', () => { pintarAviso(); setTimeout(sincronizar, 1500); });   // al volver internet se actualiza todo
    const grupo = $('offlineOpciones');
    if (grupo) grupo.addEventListener('click', (e) => {
      const b = e.target.closest('[data-modo]'); if (!b) return;
      try { localStorage.setItem(LS_MODO, b.dataset.modo); } catch (x) { /* nada */ }
      mostrarEstado();
      if (b.dataset.modo !== 'no') sincronizar();   // "Todo" o "Solo texto": empieza a bajar enseguida
    });
    const menu = $('btnAjustes'); if (menu) menu.addEventListener('click', mostrarEstado);       // al abrir Ajustes se actualiza cuánto ocupa
    mostrarEstado();
  });

  window.Offline = { iniciar, detener, posts, notas, sincronizar };
})();
