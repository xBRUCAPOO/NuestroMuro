/* ============================================================
   visibles.js — Animaciones de aparición solo cuando se ven  [NUEVO v4.4.0]
   Qué hace: las animaciones de "entrada" de los objetos que aparecen en una lista (publicaciones, ideas, deudas, fotos del álbum, filas del calendario,
   barras de progreso…) se dejan en PAUSA (clase .espera-vista, ver style.css) hasta que el objeto realmente entra en la pantalla.
   Para qué sirve: antes todos los objetos de una lista largas animaban al mismo tiempo que se dibujaban, aunque estuvieran muy abajo (nadie los veía y el celular
   trabajaba de más); ahora cada uno anima justo cuando se asoma, y los que están en vistas o ventanas ocultas esperan a que se muestren.
   Cómo: un MutationObserver detecta los elementos nuevos que coinciden con SELECTOR y un IntersectionObserver los "suelta" al verse.
   No depende de nada más (es independiente de script.js) y si el navegador no tiene esas APIs no hace nada (las animaciones corren como siempre).
   ============================================================ */
(function () {
  'use strict';
  if (!('IntersectionObserver' in window) || !('MutationObserver' in window)) return;

  /* Elementos cuya animación de entrada espera a verse (cada uno es un "objeto" de una lista o una barra que se llena) */
  const SELECTOR = [
    '.post.entra', '.idea--entra', '.deu-item--entra', '.pol', '.alb__mes-tit', '.alb__foto',
    '.calv__lista--entra .calv__fila', '.calv__tarjeta-dia--entra', '.banner__fila', '.hoy__fila',
    '.xs--anim .xs-rec', '.xs--anim .xs-tipo', '.xs--anim .xs-fila__barra', '.xs--anim .xs-col__barra', '.xs--anim .xs-veredicto',
    '.lg--anim .lg-fila', '.lg--anim .lg-fila__barra', '.progreso__barra', '.opcion__barra', '.perfil__logros-barra',
    '.notif-lista--entra .notif', '.nov', '.comentario', '.comentarios', '.wg-entra',
    '.contenedor > *', '.entrada.entra', '.xs--anim .xs-seccion', '.xv__cab', '.banner--entra', '.calv__cab', '.opcion__votos .avatar', '.corazones .avatar',   /* bloques de la portada, entradas de perfil, secciones de estadísticas y avatares con "pop" de cada publicación */
  ].join(',');

  /* Cuando el elemento se asoma (aunque sea un poco) se le quita la espera y su animación arranca desde el principio */
  const io = new IntersectionObserver((registros) => {
    registros.forEach((r) => { if (r.isIntersecting) { r.target.classList.remove('espera-vista'); io.unobserve(r.target); } });
  }, { rootMargin: '0px 0px -2% 0px', threshold: 0.01 });

  function esperar(el) { if (el.classList.contains('espera-vista')) return; el.classList.add('espera-vista'); io.observe(el); }
  function revisar(nodo) {
    if (nodo.nodeType !== 1) return;
    if (nodo.matches(SELECTOR)) esperar(nodo);
    if (nodo.firstElementChild) nodo.querySelectorAll(SELECTOR).forEach(esperar);
  }

  /* Se corre antes del siguiente dibujo (los observadores de mutaciones van como microtarea): la pausa ya está puesta cuando se pinta el primer cuadro */
  new MutationObserver((muts) => { for (const m of muts) m.addedNodes.forEach(revisar); }).observe(document.documentElement, { childList: true, subtree: true });
  revisar(document.body || document.documentElement);

  /* Red de seguridad: si por algo un elemento quedó esperando y la pestaña vuelve a verse, se revisan los que ya están en pantalla */
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') document.querySelectorAll('.espera-vista').forEach((el) => { io.unobserve(el); io.observe(el); }); });
})();
