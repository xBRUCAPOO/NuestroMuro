/* ============================================================
   sw.js — Service worker de Nuestro Muro (PWA)
   Qué hace: guarda en el dispositivo una copia de la página para abrirla sin conexión y decide de dónde sale cada cosa:
   - Página, CSS, JS e iconos: primero se piden a internet (así, apenas se hace push a GitHub y Cloudflare publica, la app se
     actualiza sola) y solo si no hay conexión se usa la copia guardada.
   - /api/posts (el muro): también primero internet; sin conexión se muestra lo último que se vio.
   - Fotos (/api/imagen/… y, v2.8, /api/perfiles/imagen/… de los perfiles): primero la copia guardada (una imagen nunca cambia).
   - Fuentes de Google: se guardan y se refrescan en segundo plano.
   - Avisos del celular (v2.5): cuando el servidor manda un "toque" de push se piden los avisos nuevos y se muestran como notificación.
   - [v4.8.0] Modo sin conexión: además del muro, también se guardan (internet primero, copia guardada si no hay red) las demás secciones que solo se leen
     (categorías, calendario, álbum, ideas, deudas, perfiles, notificaciones, logros, estadísticas, novedades) y las imágenes de deudas. js/offline.js las baja por adelantado.
     Al iniciar o cerrar sesión se borran estas copias (para que otra persona en el mismo celular no vea lo de la anterior).
   - Todo lo demás de la API (login, votos, publicar…): siempre a internet, nunca se guarda.
   Para qué sirve: que sea una app instalable, rápida y que siempre muestre la última versión publicada.
   Cambiar VERSION fuerza a renovar las copias guardadas (no hace falta tocarlo en cada push: la red tiene prioridad).
   ============================================================ */
const VERSION = 'v4.9.0';   // v4.9.0: Notas (js/notas.js nuevo en el cascarón; /api/notas y sus imágenes privadas se guardan para verlas sin conexión); v4.8.1: logros sin corte a los 5 s (no se pierde el aviso de trofeo); v4.8.0: modo sin conexión (offline.js nuevo en el cascarón; más secciones y tipos de imagen guardados); v4.7.1: avisos del celular sin repetidos ni ícono cuadrado (sw.js nuevo); v4.7.0: nuevos estilos/scripts (pestaña Muro del Álbum, imágenes en todas las publicaciones) → se renueva el cascarón guardado; v4.6.0: scripts nuevos faq.js y faq-datos.js en el cascarón guardado (Ajustes → Preguntas frecuentes, también sin conexión); v4.5.1: CSS/JS con la foto rasgada de bordes más naturales; v4.5.0: foto rasgada al borrar, vista previa del álbum, imágenes de los planes (/api/planes/imagen/ en caché), editor en Deudas y retoques de animaciones; v4.4.0: scripts nuevos visibles.js, selectores.js y widgets.js en el cascarón guardado (widgets de la portada, selectores propios, animaciones que esperan a verse); v4.3.0: CSS/JS con álbum más fluido (corte al borrar), Deudas con ventana nueva y avisos de confirmación con icono; v4.2.0: CSS/JS del álbum con marco más claro, fecha editable y renglones solo al escribir; v4.1.0: script nuevo deudas.js en el cascarón guardado (la foto de una deuda /api/deudas/imagen/… no se guarda aparte); v4.0.0: álbum de fotos antiguas, avisos con barra de progreso, campo obligatorio que tiembla y fotos del álbum (/api/album/imagen/…) primero desde la copia guardada; v3.9.0: animaciones.js/style.css con salidas fluidas, confeti optimizado y cuadrado dorado de Completista; v3.8.0: JS nuevo (animaciones.js) y animaciones/récords/coronas nuevos; v3.7.0: JS de récords del mes y del aviso de logro (desbloqueados / totales); v3.6.0: logros nuevos (JS con el detector de Spamer y la lista con sección de ocultos); v3.5.1: CSS/JS con el aviso de logro nuevo y la lista estilo Steam (sonido logro.mp3 nuevo, sigue sin guardarse en la copia); v3.5.0: pantalla de logros, racha en perfiles y aviso de logro con sonido (/sounds/logro.mp3 no se guarda en la copia, igual que los otros sonidos); v3.4.1: CSS/JS con animaciones nuevas y cumpleaños del calendario; v3.4.0: script nuevo extras.js (cumpleaños, estadísticas, álbum, ideas) en el cascarón guardado; v3.3.0: publicaciones compartidas; v3.2.1: arreglos (historial de ventanas, casillas al cerrar sesión); v3.2: notificaciones apiladas en una sola (etiqueta muro-pila); v3.1: sonidos (/sounds) fuera de la copia guardada y aviso 'sonar' a la app abierta; v3.0: scripts nuevos (editor, editor de imágenes, calendario) en el cascarón e íconos de las notificaciones por tipo;   // v2.8: imágenes de los perfiles (/api/perfiles/imagen/…) también primero desde la copia guardada; v2.4: fotos de perfil en el cascarón guardado; v2.5: avisos del celular (push); v2.7: fotos en gris de la escena de inicio de sesión
const CACHE_ESTATICO = `muro-estatico-${VERSION}`;   // cascarón de la app
const CACHE_DATOS = 'muro-datos';                     // listado del muro y fotos
const CACHE_FUENTES = 'muro-fuentes';                 // Google Fonts
/* [v4.8.0] Rutas de la API que solo leen datos y se guardan para el modo sin conexión (el muro ya estaba desde antes) */
const RUTAS_LECTURA = ['/api/posts', '/api/categorias', '/api/dias', '/api/album', '/api/ideas', '/api/deudas', '/api/perfiles', '/api/notificaciones', '/api/estadisticas', '/api/novedades', '/api/notas'];   // [v4.9.0] + /api/notas (el tablero privado: solo se guarda en este dispositivo y se borra al cerrar sesión)   // (coronas no: su respuesta trae el aviso de la animación del mes, que sin conexión se repetiría)
const ESTATICOS = ['/', '/index.html', '/css/style.css', '/js/script.js', '/js/visibles.js', '/js/selectores.js', '/js/widgets.js', '/js/editor.js', '/js/editor-imagen.js', '/js/calendario.js', '/js/animaciones.js', '/js/extras.js', '/js/deudas.js', '/js/faq-datos.js', '/js/faq.js', '/js/offline.js', '/js/notas.js', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/favicon-32.png', '/icons/apple-touch-icon.png', '/img/avatar-M.png', '/img/avatar-xB.png', '/img/avatar-M-gris.png', '/img/avatar-xB-gris.png'];

/* Instalación: guarda el cascarón y se activa de inmediato */
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_ESTATICO).then((c) => c.addAll(ESTATICOS)).then(() => self.skipWaiting()));
});
/* Activación: borra las copias de versiones viejas y toma el control de las pestañas abiertas */
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((claves) => Promise.all(claves.filter((k) => k.startsWith('muro-estatico-') && k !== CACHE_ESTATICO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

/* [v4.8.0] Momento (ms) en que se borraron las copias por un inicio o cierre de sesión. Lo que se pidió ANTES de ese momento no se guarda al llegar (así una descarga que venía en camino
   cuando se cerró la sesión no deja en la copia datos de la persona que se fue). */
let limpiadoEn = 0;
/* Red primero: intenta internet (máx. 5 s); si falla o tarda, usa la copia guardada. Guarda la respuesta buena para la próxima vez */
async function redPrimero(request, nombreCache) {
  const cache = await caches.open(nombreCache), inicio = Date.now();
  try {
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 5000);
    const r = await fetch(request, { signal: ctrl.signal, cache: 'no-cache' });
    clearTimeout(t);
    if (r.ok && inicio >= limpiadoEn) cache.put(request, r.clone());   // [v4.8.0] no se guarda si la sesión cambió mientras llegaba
    return r;
  } catch (err) {
    const guardada = await cache.match(request, { ignoreSearch: false });
    if (guardada) return guardada;
    if (request.mode === 'navigate') { const inicio = await cache.match('/index.html'); if (inicio) return inicio; }
    throw err;
  }
}
/* [v4.8.0] Igual que redPrimero pero para /api/logros: la respuesta trae "nuevos" (los logros recién conseguidos, que se avisan UNA sola vez con la animación de trofeo).
   La copia guardada se deja con "nuevos" vacío para que, sin conexión, no se repita la animación cada vez que se abre la app */
async function redPrimeroLogros(request) {
  const cache = await caches.open(CACHE_DATOS), inicio = Date.now();
  try {
    /* [v4.8.1] Sin límite de 5 s (a diferencia de redPrimero): pedir los logros propios puede desbloquear uno en el servidor y avisarlo UNA sola vez en "nuevos";
       si la respuesta se cortara por lentitud, el aviso del trofeo se perdería para siempre. Solo se usa la copia si NO hay conexión. */
    const r = await fetch(request, { cache: 'no-cache' });
    if (r.ok && inicio >= limpiadoEn) {
      const copia = r.clone();
      copia.json().then((d) => { d.nuevos = []; return cache.put(request, new Response(JSON.stringify(d), { headers: { 'Content-Type': 'application/json' } })); }).catch(() => { /* no se guarda */ });
    }
    return r;
  } catch (err) {
    const guardada = await cache.match(request);
    if (guardada) return guardada;
    throw err;
  }
}
/* Caché primero: si ya está guardado lo entrega; si no, lo pide y lo guarda */
async function cachePrimero(request, nombreCache) {
  const cache = await caches.open(nombreCache);
  const guardada = await cache.match(request);
  if (guardada) return guardada;
  const inicio = Date.now(), r = await fetch(request);
  if (r.ok && inicio >= limpiadoEn) cache.put(request, r.clone());   // [v4.8.0] no se guarda si la sesión cambió mientras llegaba
  return r;
}
/* Entrega lo guardado al instante y lo refresca en segundo plano (para las fuentes) */
async function guardadaYRefresca(request, nombreCache) {
  const cache = await caches.open(nombreCache);
  const guardada = await cache.match(request);
  const red = fetch(request).then((r) => { if (r.ok || r.type === 'opaque') cache.put(request, r.clone()); return r; }).catch(() => guardada);
  return guardada || red;
}

self.addEventListener('fetch', (e) => {
  const { request } = e;
  /* [v4.8.0] Al iniciar o cerrar sesión se borran las copias guardadas de datos e imágenes: así, si en el mismo celular entra la otra persona, nunca ve lo de la anterior sin conexión */
  if (request.method === 'POST') {
    const ruta = new URL(request.url).pathname;
    if (ruta === '/api/login' || ruta === '/api/salir') e.respondWith(fetch(request).then(async (r) => { if (r.ok) { limpiadoEn = Date.now(); await caches.delete(CACHE_DATOS); } return r; }));
    return;
  }
  if (request.method !== 'GET') return;                       // solo se manejan lecturas
  const url = new URL(request.url);

  if (url.origin !== self.location.origin) {                  // fuentes de Google
    if (/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) e.respondWith(guardadaYRefresca(request, CACHE_FUENTES));
    return;
  }
  /* [v4.8.0] Lecturas que también se guardan para verse sin conexión (internet primero; sin red, lo último que se vio). Nunca se guarda el pedido de avisos del celular (push=1): marca los avisos como enviados */
  if (url.pathname === '/api/logros') return void e.respondWith(redPrimeroLogros(request));
  if (RUTAS_LECTURA.includes(url.pathname) && !url.searchParams.has('push')) return void e.respondWith(redPrimero(request, CACHE_DATOS));
  if (url.pathname.startsWith('/api/imagen/') || url.pathname.startsWith('/api/perfiles/imagen/') || url.pathname.startsWith('/api/album/imagen/') || url.pathname.startsWith('/api/planes/imagen/') || url.pathname.startsWith('/api/deudas/imagen/') || url.pathname.startsWith('/api/notas/img/') || url.pathname.startsWith('/api/notas/foto/')) return void e.respondWith(cachePrimero(request, CACHE_DATOS));   // [v4.9.0] + imágenes de Notas
  if (url.pathname.startsWith('/api/')) return;               // login, yo, votos…: siempre a la red
  if (url.pathname.startsWith('/sounds/')) return;            // v3.1: los sonidos (mp3) los maneja el navegador (piden rangos de bytes; no se pasan por la copia guardada)
  if (url.pathname === '/sw.js') return;                      // el propio service worker lo gestiona el navegador
  e.respondWith(redPrimero(request, CACHE_ESTATICO));         // página, CSS, JS, iconos
});

/* ============================================================
   NUEVO v2.5 — Avisos del celular (Web Push)
   Qué hace: el servidor manda un "toque" sin texto cuando la otra persona hace algo. Aquí se le pregunta a /api/notificaciones?push=1
   qué hay de nuevo (usa la sesión guardada en el navegador) y se muestra cada aviso como notificación del sistema. Si la app está
   abierta y a la vista no se muestra nada (ya sale el aviso dentro de la app). Tocar el aviso abre/enfoca la app en esa publicación.
   Para qué sirve: enterarse de lo que pasa aunque la app esté cerrada.
   ============================================================ */
/* v3.0: cada aviso lleva un ícono según su tipo (/icons/notif/): un corazón del color de quien lo dio (azul M / rojo xB), un globo de diálogo para un comentario, etc.
   Los avisos automáticos (calendario, novedades) usan la versión gris ("sistema"). "badge" es la silueta blanca chica de la barra de estado de Android. */
const TIPOS_ICONO = ['post', 'corazon', 'comentario', 'voto', 'tarea', 'dia', 'editar', 'borrar', 'categoria', 'fecha', 'novedad'];
const TAG_PILA = 'muro-pila';   // v3.2: etiqueta única: todos los avisos del celular se juntan en una sola notificación
const TITULOS = { fecha: 'Calendario de amor', novedad: 'Novedades de Nuestro Muro', deuda: 'Deudas' };   // [v4.1.0] aviso de Deudas
/* [v4.7.1] Ícono chico de la barra de estado cuando el aviso no tiene un tipo conocido (aviso genérico "Hay novedades…" o varios avisos juntos).
   Antes se usaba favicon-32.png, que es casi todo opaco: Android pinta de blanco todo lo que no es transparente, así que salía un CUADRADO.
   Ahora es la silueta blanca del corazón (la misma de los avisos de "corazón", que sí se ve bien): solo ella es opaca, el resto es transparente. */
const BADGE_GENERICO = '/icons/notif/badge-corazon.png';
function iconosDe(a) {
  if (!TIPOS_ICONO.includes(a.tipo)) return { icon: '/icons/icon-192.png', badge: BADGE_GENERICO };
  const quien = a.de === 'M' || a.de === 'xB' ? a.de : 'sistema';
  return { icon: `/icons/notif/${a.tipo}-${quien}.png`, badge: `/icons/notif/badge-${a.tipo}.png` };
}
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let avisos = [], consultaOk = false;
    try {
      const r = await fetch('/api/notificaciones?push=1', { cache: 'no-store', credentials: 'same-origin' });
      if (r.status === 401) return;                                   // no hay sesión en este navegador: nada que mostrar
      if (r.ok) { avisos = (await r.json()).notificaciones || []; consultaOk = true; }
    } catch (err) { /* sin conexión: se muestra el aviso genérico */ }
    /* [v4.7.1] Cuando se mandan varios avisos seguidos (ej. los recordatorios del día) llegan varios "toques" juntos: el primero se lleva todos los avisos pendientes y los
       demás encuentran la lista vacía. Antes cada uno de esos toques vacíos dejaba otro aviso genérico "Hay novedades en el muro." (con ícono cuadrado) junto al verdadero.
       Ahora, si la consulta salió bien y no hay nada nuevo, no se agrega nada: se vuelve a mostrar la misma notificación que ya estaba (sin sonar de nuevo). */
    const previasVacio = !avisos.length && consultaOk ? await self.registration.getNotifications({ tag: TAG_PILA }) : [];
    if (previasVacio.length) {
      const n = previasVacio[previasVacio.length - 1];
      await self.registration.showNotification(n.title, { body: n.body, tag: TAG_PILA, renotify: false, silent: true, icon: n.icon, badge: n.badge, data: n.data });
      return;
    }
    if (!avisos.length) avisos = [{ id: 'novedades', texto: 'Hay novedades en el muro.', post: '' }];
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (ventanas.some((v) => v.visibilityState === 'visible')) return; // la app está a la vista: ya se ve dentro de ella
    ventanas.forEach((v) => v.postMessage({ tipo: 'sonar' }));        // v3.1: si la app está abierta pero oculta, que suene el tono de aviso de la app (el sonido del sistema no se puede cambiar desde una web)
    /* [v3.2] APILADO (como WhatsApp): todos los avisos del celular van en UNA sola notificación. Si ya hay una en la bandeja se le suman los nuevos:
       con 1 aviso se ve como siempre (ícono del tipo, texto del aviso); con varios dice "N notificaciones nuevas" y lista los últimos mensajes.
       "tag" igual = el sistema reemplaza la anterior en vez de agregar otra, y "renotify" hace que igual avise. Tocarla abre la app (si es un solo aviso, lleva a él). */
    const previas = await self.registration.getNotifications({ tag: TAG_PILA });
    const acumulados = [];
    previas.forEach((n) => { ((n.data && n.data.avisos) || []).forEach((x) => acumulados.push(x)); });
    avisos.forEach((a) => { if (!acumulados.some((x) => x.id === a.id)) acumulados.push({ id: a.id, texto: a.texto, tipo: a.tipo || '', de: a.de || '', post: a.post || '' }); });
    const lista = acumulados.slice(-8);                                  // la pila guarda como mucho los últimos 8
    previas.forEach((n) => n.close());
    const ult = lista[lista.length - 1];
    if (lista.length === 1) {
      await self.registration.showNotification(TITULOS[ult.tipo] || 'Nuestro Muro', { body: ult.texto, tag: TAG_PILA, renotify: true, ...iconosDe(ult), data: { post: ult.post, tipo: ult.tipo, avisos: lista } });
    } else {
      await self.registration.showNotification('Nuestro Muro', {
        body: `${lista.length} notificaciones nuevas\n` + lista.slice(-4).map((x) => '• ' + x.texto).join('\n'),   // varias líneas: al expandirla en Android se leen
        tag: TAG_PILA, renotify: true, icon: '/icons/icon-192.png', badge: BADGE_GENERICO, data: { post: '', tipo: '', avisos: lista },   // [v4.7.1] badge: silueta (no cuadrado)
      });
    }
  })());
});
/* Tocar el aviso: enfoca la app abierta (y le pasa la publicación) o la abre con ?post=ID */
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const post = (e.notification.data && e.notification.data.post) || '';
  const tipo = (e.notification.data && e.notification.data.tipo) || '';   // v3.0: un aviso del calendario o de novedades abre esa pantalla
  e.waitUntil((async () => {
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (ventanas.length) {
      const v = ventanas[0];
      await v.focus();
      if (post) v.postMessage({ tipo: 'ir-post', id: post });
      else if (tipo === 'fecha' || tipo === 'novedad' || tipo === 'deuda') v.postMessage({ tipo: 'ir-vista', vista: tipo === 'fecha' ? 'calendario' : tipo === 'deuda' ? 'deudas' : 'novedades' });   // [v4.1.0] + Deudas
      return;
    }
    await self.clients.openWindow(post ? `/?post=${encodeURIComponent(post)}` : tipo === 'fecha' ? '/?vista=calendario' : tipo === 'novedad' ? '/?vista=novedades' : tipo === 'deuda' ? '/?vista=deudas' : '/');   // [v4.1.0] + Deudas
  })());
});
