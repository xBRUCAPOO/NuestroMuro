/* ============================================================
   animaciones.js — Animaciones grandes de Nuestro Muro   [NUEVO v3.8.0]
   Qué hace (todo se expone en window.Anim; lo usa extras.js):
   - confeti(paleta, rafagas): confeti en un canvas a pantalla completa (gravedad, rozamiento y giro 3D de cada pieza).
   - paletaUsuario() / paletaOro(): colores del confeti (el color de quien tiene la sesión / tonos dorados). Salen de las variables del CSS (:root).
   - ojo(): animación especial al descubrir un logro OCULTO (un ojo que se abre, mira a los lados y parpadea). Después extras.js muestra el aviso normal con confeti.
   - ganador({ mes, otro, mios, suyos }): felicitación de fin de mes (corona que cae + confeti) cuando tuviste más récords que la otra persona.
   - llama(dias): la llama de la racha que se esfuma y se apaga al entrar después de haber perdido la racha.
   - completista({ el, logro }): el aviso del logro "Completista" se frena al mostrar el nombre, se achica horizontalmente y su ícono se agranda hasta ser un cuadrado
     dorado en el centro de la pantalla (el resto solo se oscurece) con confeti amarillo; al terminar el cuadrado se cierra y se va.
   - enCola(fn) / libre(): las animaciones de pantalla completa se ponen en fila para que nunca se pisen entre sí ni con el aviso de logro.
   Todas se van con una animación de salida propia (no solo desaparecen). El confeti se adapta al dispositivo (ver calidad()): pocas piezas y canvas chico en celulares justos.
   Respeta el nivel de animaciones de la app (html[data-anim]): "ninguna" no muestra nada, "reducidas" acorta los tiempos y usa menos confeti.
   Los colores NO están escritos acá: se leen de las variables del CSS. Los movimientos fluidos del ojo se calculan cuadro a cuadro (funciona en todos los navegadores).
   ============================================================ */
(() => {
  'use strict';
  const nivel = () => document.documentElement.dataset.anim || 'completas';
  const factor = () => (nivel() === 'reducidas' ? 0.55 : 1);                 // multiplicador de tiempos
  const esp = (ms) => new Promise((r) => setTimeout(r, ms * factor()));       // espera (más corta con animaciones "reducidas")
  const cuadros = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));   // deja que el navegador pinte el estado inicial antes de animar
  const icono = (n) => `<span class="material-symbols-rounded" aria-hidden="true">${n}</span>`;
  const nuevo = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Colores desde el CSS ---------- */
  /* Lee una variable de color del :root ya resuelta a [r, g, b] (se usa un elemento de prueba para que el navegador resuelva var(), hex, etc.) */
  function rgbDe(valor) {
    const t = document.createElement('i'); t.style.color = valor; document.body.append(t);
    const m = (getComputedStyle(t).color.match(/[\d.]+/g) || [128, 128, 128]).map(Number); t.remove(); return m.slice(0, 3);
  }
  const mezcla = (a, b, p) => a.map((v, i) => Math.round(v * (1 - p) + b[i] * p));
  const cssRgb = (c) => `rgb(${c.join(',')})`;
  const paletaUsuario = () => {
    const base = rgbDe('var(--yo)'), blanco = rgbDe('var(--color-blanco)'), negro = rgbDe('var(--color-negro)');
    return [base, mezcla(base, blanco, 0.35), mezcla(base, blanco, 0.65), mezcla(base, negro, 0.25), blanco].map(cssRgb);
  };
  const paletaOro = () => ['--oro-1', '--oro-2', '--oro-6', '--oro-3', '--oro-7', '--color-blanco', '--oro-8'].map((v) => cssRgb(rgbDe(`var(${v})`)));

  /* ---------- Rendimiento ---------- */
  /* [v3.9.0] Nivel de rendimiento del dispositivo: 'baja' (celulares justos), 'media' (celulares normales) o 'alta' (computadora / celulares potentes). Se deduce de la memoria,
     los núcleos y si es pantalla táctil; además se corrige solo: si el confeti va a menos de ~40 cuadros por segundo, baja un escalón (penal) para los siguientes. */
  let penal = 0;                                                           // cuántos escalones se bajó por ir lento (0, 1 o 2)
  function calidad() {
    const mem = navigator.deviceMemory || 4, nuc = navigator.hardwareConcurrency || 4, tactil = matchMedia('(pointer: coarse)').matches;
    let n = mem <= 2 || nuc <= 4 ? 0 : tactil ? 1 : 2;                      // 0 baja, 1 media, 2 alta
    n = Math.max(0, n - penal);
    return ['baja', 'media', 'alta'][n];
  }
  /* Parámetros por nivel: proporción de piezas, máximo en pantalla, resolución del canvas y si se dibujan triángulos y círculos (más caros que los rectángulos) */
  const PERFIL = { baja: { k: 0.22, max: 55, res: 0.6, formas: false }, media: { k: 0.4, max: 110, res: 1, formas: true }, alta: { k: 0.7, max: 190, res: 2, formas: true } };
  document.documentElement.dataset.rend = calidad();                       // el CSS apaga efectos pesados (desenfoques, mezclas) en celulares justos

  /* ---------- Confeti ---------- */
  /* rafagas: [{ x, y (0–1 de la pantalla), n piezas, a0/a1 ángulos en grados, v0/v1 velocidad, t retraso en ms, ancho }].
     Optimizado para celulares lentos: pocas piezas (según el nivel), un solo canvas (más chico en nivel bajo), cada pieza se dibuja con setTransform (sin save/restore),
     las piezas se agrupan por color (un fillStyle por color y no por pieza) y el bucle se detiene apenas no queda nada que dibujar. */
  function confeti(paleta, rafagas, dur = 4200) {
    if (nivel() === 'ninguna') return;
    const nv = calidad(), pf = PERFIL[nv], W = innerWidth, H = innerHeight, res = Math.min(window.devicePixelRatio || 1, pf.res);
    const cv = nuevo('canvas', 'an-confeti'); cv.width = Math.round(W * res); cv.height = Math.round(H * res); document.body.append(cv);
    const cx = cv.getContext('2d', { alpha: true });
    const k = pf.k * (nivel() === 'reducidas' ? 0.6 : 1);                    // con animaciones "reducidas" sale todavía menos
    const grupos = paleta.map(() => []); let total = 0, pendientes = rafagas.length;
    const lanzar = (r) => {
      pendientes--;
      const n = Math.min(Math.round(r.n * k), pf.max - total);
      for (let i = 0; i < n; i++) {
        const a = (r.a0 + Math.random() * (r.a1 - r.a0)) * Math.PI / 180, v = r.v0 + Math.random() * (r.v1 - r.v0), c = (Math.random() * paleta.length) | 0;
        grupos[c].push({ x: r.x * W + (Math.random() - 0.5) * (r.ancho || 0), y: r.y * H, vx: Math.cos(a) * v, vy: -Math.sin(a) * v, w: 6 + Math.random() * 8, h: 4 + Math.random() * 6,
          rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 12, fl: Math.random() * 6.28, vf: 4 + Math.random() * 8,
          forma: pf.formas ? (Math.random() < 0.22 ? 1 : Math.random() < 0.3 ? 2 : 0) : 0, t: 0, vida: 1900 + Math.random() * 1400 });
        total++;
      }
    };
    rafagas.forEach((r) => setTimeout(() => lanzar(r), (r.t || 0) * factor()));
    let ult = performance.now(), lentos = 0, cuadro = 0, medidos = 0, acum = 0;
    const paso = (ahora) => {
      const dtReal = ahora - ult, dt = Math.min(0.034, dtReal / 1000); ult = ahora; cuadro++;
      /* Autocorrección: si los primeros cuadros tardan más de ~25 ms, se quita la mitad de las piezas y se baja un escalón para los próximos confetis */
      if (cuadro > 3 && medidos < 24) { medidos++; acum += dtReal; if (medidos === 24 && acum / 24 > 25 && penal < 2) { penal++; document.documentElement.dataset.rend = calidad(); grupos.forEach((g) => g.splice(0, g.length >> 1)); total = grupos.reduce((t, g) => t + g.length, 0); } }
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height);
      let vivas = 0, alfa = 1; cx.globalAlpha = 1;
      for (let c = 0; c < grupos.length; c++) {
        const g = grupos[c]; if (!g.length) continue; cx.fillStyle = paleta[c];
        for (let i = g.length - 1; i >= 0; i--) {
          const p = g[i]; p.t += dt * 1000; p.vy += 980 * dt; p.vx *= 1 - 1.6 * dt; p.vy *= 1 - 0.9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.fl += p.vf * dt;
          if (p.t > p.vida || p.y > H + 40) { g[i] = g[g.length - 1]; g.pop(); total--; continue; }
          const a = p.t > p.vida - 600 ? (p.vida - p.t) / 600 : 1; if (a !== alfa) { cx.globalAlpha = a; alfa = a; }
          const co = Math.cos(p.rot) * res, si = Math.sin(p.rot) * res, ach = Math.cos(p.fl);            // ach = giro 3D de la pieza (se achata y se estira)
          cx.setTransform(co, si, -si * ach, co * ach, p.x * res, p.y * res);
          if (p.forma === 1) { cx.beginPath(); cx.arc(0, 0, p.h * 0.7, 0, 6.28); cx.fill(); }
          else if (p.forma === 2) { cx.beginPath(); cx.moveTo(0, -p.h); cx.lineTo(p.w * 0.6, p.h); cx.lineTo(-p.w * 0.6, p.h); cx.fill(); }
          else cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          vivas++;
        }
      }
      if (vivas || pendientes > 0) requestAnimationFrame(paso); else cv.remove();   // ya no queda nada: se corta el bucle y se saca el canvas
    };
    requestAnimationFrame(paso);
    setTimeout(() => cv.remove(), dur + 5000);   // red de seguridad
  }
  const explosion = (x, y, n = 90, t = 0) => ({ x, y, n, a0: 0, a1: 360, v0: 250, v1: 760, t });                                  // estallido en círculo
  const canones = (t = 0, n = 70) => [{ x: 0.02, y: 1, n, a0: 50, a1: 80, v0: 900, v1: 1500, t }, { x: 0.98, y: 1, n, a0: 100, a1: 130, v0: 900, v1: 1500, t }];   // cañones desde las esquinas de abajo
  /* Confeti que usa el aviso de logro OCULTO (color de quien lo ve): un estallido arriba y dos cañones */
  const confetiOculto = () => confeti(paletaUsuario(), [explosion(0.5, 0.09, 110), ...canones(250, 55)]);

  /* ---------- Fila de animaciones de pantalla completa ---------- */
  let fila = Promise.resolve(), ocupadas = 0;
  /* Pone fn (async) en la fila: se ejecuta cuando terminaron las anteriores. Devuelve la promesa de su resultado. */
  function enCola(fn) {
    ocupadas++;
    const r = fila.then(fn).catch(() => {}).finally(() => { ocupadas--; });
    fila = r; return r;
  }
  const libre = () => (ocupadas ? fila.then(libre) : Promise.resolve());     // se resuelve cuando no queda ninguna animación en fila (lo usa el aviso de logro para no pisarlas)

  /* Velo oscuro (con un toque del color de quien tiene la sesión) que cubre la pantalla; devuelve { vel, tocado } (tocado = promesa que se resuelve si la persona toca la pantalla) */
  function velo() {
    const vel = nuevo('div', 'an-vel'); vel.setAttribute('role', 'presentation');
    let toco; const tocado = new Promise((r) => { toco = r; });
    setTimeout(() => vel.addEventListener('click', () => toco('toque')), 1200 * factor());   // se puede cerrar tocando (pero no por un toque accidental al aparecer)
    document.body.append(vel); return { vel, tocado };
  }
  /* [v3.9.0] Salida de una animación con velo: el contenido se va con su propio movimiento (lo define el CSS en .an-vel--sale) y recién después se apaga el velo */
const salirVelo = async (vel) => { vel.classList.add('an-vel--sale'); await esp(650); vel.classList.remove('on'); await esp(550); vel.remove(); };

  /* Movimiento cuadro a cuadro: llama fn(p) con p de 0 a 1 durante ms milisegundos, con la curva ease */
  const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);    // acelera y frena (easeInOutCubic)
  function tween(ms, fn, ease = suave) {
    return new Promise((ok) => {
      const t0 = performance.now(), d = Math.max(1, ms * factor());
      const f = (ahora) => { const p = Math.min(1, (ahora - t0) / d); fn(ease(p)); if (p < 1) requestAnimationFrame(f); else ok(); };
      requestAnimationFrame(f);
    });
  }

  /* ---------- OJO: logro oculto descubierto ---------- */
  /* Contorno del ojo según cuánto está abierto (o: 0 cerrado → 1 abierto): dos curvas que se separan desde la línea del medio */
  const formaOjo = (o) => `M10 75 Q130 ${(75 - 90 * o).toFixed(2)} 250 75 Q130 ${(75 + 90 * o).toFixed(2)} 10 75 Z`;
  function ojo() {
    if (nivel() === 'ninguna') return Promise.resolve();
    return enCola(async () => {
      const { vel } = velo(), caja = nuevo('div', 'an-ojo');
      caja.innerHTML = `<svg class="an-ojo__svg" viewBox="0 0 260 150" aria-hidden="true">
        <defs>
          <clipPath id="anOjoRecorte"><path class="an-ojo__recorte" d="${formaOjo(0)}"/></clipPath>
          <radialGradient id="anOjoBlanco" cx="50%" cy="50%" r="60%"><stop offset="0" class="an-stop-ojo-1"/><stop offset=".6" class="an-stop-ojo-2"/><stop offset="1" class="an-stop-ojo-3"/></radialGradient>
          <radialGradient id="anOjoIris" cx="50%" cy="50%" r="50%"><stop offset="0" class="an-stop-pupila"/><stop offset=".24" class="an-stop-pupila"/><stop offset=".25" class="an-stop-iris-1"/><stop offset=".48" class="an-stop-iris-1"/><stop offset=".62" class="an-stop-iris-2"/><stop offset="1" class="an-stop-iris-3"/></radialGradient>
        </defs>
        <g clip-path="url(#anOjoRecorte)"><rect width="260" height="150" fill="url(#anOjoBlanco)"/>
          <g class="an-ojo__iris"><circle r="46" fill="url(#anOjoIris)"/><circle r="45" class="an-ojo__aro"/><circle cx="-22" cy="-24" r="10" class="an-ojo__brillo"/><circle cx="14" cy="10" r="5" class="an-ojo__brillo an-ojo__brillo--2"/></g></g>
        <path class="an-ojo__contorno" d="${formaOjo(0)}"/></svg><span class="an-ojo__onda"></span>`;
      const texto = nuevo('div', 'an-ojo-texto', 'Algo estaba oculto…');
      vel.append(caja, texto);
      const recorte = caja.querySelector('.an-ojo__recorte'), contorno = caja.querySelector('.an-ojo__contorno'), iris = caja.querySelector('.an-ojo__iris'), onda = caja.querySelector('.an-ojo__onda');
      const abrir = (o) => { const d = formaOjo(o); recorte.setAttribute('d', d); contorno.setAttribute('d', d); };
      const mirar = (x, escala = 1) => iris.setAttribute('transform', `translate(130 75) translate(${x.toFixed(2)} 0) scale(${escala.toFixed(3)})`);
      mirar(0);
      await cuadros(); vel.classList.add('on'); caja.classList.add('on');
      await esp(850);
      await tween(780, abrir);                                    // el ojo se abre
      texto.classList.add('on');
      await esp(200);
      await tween(520, (p) => mirar(-46 * p));                    // mira a la izquierda…
      await tween(620, (p) => mirar(-46 + 92 * p));               // …a la derecha…
      await tween(420, (p) => mirar(46 * (1 - p), 1 + 0.12 * p)); // …y al centro, con la pupila un poco más grande
      onda.classList.add('va'); texto.textContent = '¡Lo encontraste!';
      await esp(500);
      await tween(130, (p) => abrir(1 - 0.97 * p)); await tween(150, (p) => abrir(0.03 + 0.97 * p));   // parpadeo
      await esp(250);
      /* [v3.9.0] salida: el texto se apaga, el ojo se entrecierra despacio (como si se durmiera), la línea brilla, se achica hasta un punto y recién ahí se va el velo */
      texto.classList.remove('on');
      await tween(520, (p) => abrir(1 - p));
      caja.classList.add('sale'); await esp(460);
      vel.classList.add('an-vel--sale'); vel.classList.remove('on'); await esp(520);
      vel.remove();
    });
  }

  /* ---------- GANADOR DEL MES ---------- */
  function ganador({ mes, otro, mios, suyos }) {
    if (nivel() === 'ninguna') return Promise.resolve();
    return enCola(async () => {
      const { vel, tocado } = velo();
      vel.innerHTML = `<div class="an-gana"><div class="an-gana__halo"></div><div class="an-corona">${icono('crown')}</div><h2>¡Ganaste ${esc(mes)}!</h2>
        <p>Tuviste más récords que ${esc(otro)} este mes.</p><div class="an-gana__chip">${icono('military_tech')}<span>${mios} récords vs ${suyos}</span></div></div>`;
      await cuadros(); vel.classList.add('on');
      await esp(1100); confeti(paletaUsuario(), [...canones(0, 90), explosion(0.5, 0.38, 80, 350), ...canones(900, 60)], 5200);
      await esp(1300); confeti(paletaUsuario(), [explosion(0.3, 0.3, 60), explosion(0.7, 0.3, 60, 200)], 4200);
      await Promise.race([esp(3800), tocado]);
      await salirVelo(vel);
    });
  }

  /* ---------- RACHA QUE SE APAGA ---------- */
  function llama(dias) {
    if (nivel() === 'ninguna') return Promise.resolve();
    return enCola(async () => {
      const { vel, tocado } = velo();
      vel.innerHTML = `<div class="an-racha"><div class="an-llama"><div class="an-llama__glow"></div>${icono('local_fire_department')}</div>
        <div class="an-racha__num">${dias}</div><div class="an-racha__sub">${dias === 1 ? 'día' : 'días'} de racha</div><h2>Se apagó tu racha</h2>
        <p class="an-racha__nota">Perdiste ${dias} ${dias === 1 ? 'día seguido' : 'días seguidos'}. Empieza otra hoy.</p></div>`;
      const racha = vel.querySelector('.an-racha'), fuego = vel.querySelector('.an-llama'), num = vel.querySelector('.an-racha__num');
      await cuadros(); vel.classList.add('on');
      /* chispas que saltan de la llama mientras todavía arde */
      for (let i = 0; i < 9; i++) setTimeout(() => {
        const b = nuevo('span', 'an-brasa'); b.style.setProperty('--bx', `${Math.random() * 90 - 45}px`); b.style.setProperty('--by', `${-(90 + Math.random() * 90)}px`); b.style.marginLeft = `${Math.random() * 50 - 25}px`;
        fuego.append(b); requestAnimationFrame(() => b.classList.add('va')); setTimeout(() => b.remove(), 2000);
      }, i * 150 * factor());
      await esp(1700);
      racha.classList.add('muere');                                              // la llama se encoge, se oscurece y se esfuma
      tween(1700, (p) => { num.textContent = String(Math.round(dias * (1 - p * p))); }, (t) => t).then(() => { num.textContent = '0'; });   // el contador baja hasta 0
      for (let i = 0; i < 7; i++) setTimeout(() => {                             // el humo sube cuando se apaga
        const h = nuevo('span', 'an-humo'); h.style.setProperty('--hx', `${Math.random() * 90 - 45}px`); h.style.marginLeft = `${Math.random() * 30 - 15}px`;
        fuego.append(h); requestAnimationFrame(() => h.classList.add('va')); setTimeout(() => h.remove(), 2800);
      }, (600 + i * 260) * factor());
      await esp(2400); racha.classList.add('texto');
      await Promise.race([esp(3300), tocado]);
      await salirVelo(vel);
    });
  }

  /* ---------- COMPLETISTA ---------- */
  /* el = el aviso de logro (.trofeo) que está mostrando el nombre de "Completista"; logro = { icono, titulo, desc }.
     1) se frena en el nombre → 2) el ícono sale volando hacia el centro mientras la barra se cierra horizontalmente (sin desbordar) → 3) el fondo se vuelve dorado con
     confeti amarillo → 4) aparecen el ícono, el nombre y la descripción → 5) todo se cierra. Devuelve una promesa que se resuelve al terminar. */
  async function completista({ el, logro }) {
    if (nivel() === 'ninguna') return;
    await esp(500);                                                           // se alcanza a leer el nombre y se "congela"
    const ic = el.querySelector('.trofeo__icono'), r = ic.getBoundingClientRect();
    /* [v3.9.0] Ya no se pinta todo el fondo de dorado: el fondo dorado es un CUADRADO en el centro (el panel); el resto de la pantalla solo se oscurece */
    const lado = Math.round(Math.min(innerWidth * 0.88, innerHeight * 0.72, 420));
    const oro = nuevo('div', 'an-oro'); document.body.append(oro);
    const gran = nuevo('div', 'an-gran', `<div class="an-gran__panel"><div class="an-gran__icono">${icono(logro.icono)}</div><h2>${esc(logro.titulo)}</h2><p>${esc(logro.desc)}</p></div>`);
    gran.style.setProperty('--lado', `${lado}px`); document.body.append(gran);
    /* el panel parte exactamente sobre el ícono del aviso (del mismo tamaño) y viaja al centro de la pantalla mientras crece hasta ser un cuadrado */
    gran.style.transition = 'none'; gran.style.transform = `translate(${r.left}px, ${r.top}px) scale(${r.width / lado})`; gran.style.opacity = '1';
    ic.style.opacity = '0';
    await cuadros();
    oro.classList.add('on'); el.classList.add('trofeo--oro');                 // el CSS cierra la barra horizontalmente y apaga sus textos
    gran.style.transition = `transform ${Math.round(1100 * factor())}ms var(--ease-rebote)`;
    gran.style.transform = `translate(${innerWidth / 2 - lado / 2}px, ${innerHeight / 2 - lado / 2}px) scale(1)`;
    await esp(900); confeti(paletaOro(), [...canones(0, 100), explosion(0.5, 0.42, 100, 250), ...canones(1000, 80)], 6000);
    await esp(350); gran.classList.add('texto');
    await esp(1500); confeti(paletaOro(), [explosion(0.25, 0.3, 70), explosion(0.75, 0.3, 70, 180)], 4000);
    await esp(3200);
    /* [v3.9.0] salida: el texto se apaga, el panel se cierra horizontalmente (como la barra del aviso), se achica y se va con un destello; después se aclara la pantalla */
    gran.classList.remove('texto'); await esp(350);
    gran.classList.add('sale'); await esp(550); oro.classList.add('sale'); await esp(650);
    gran.remove(); oro.remove();   // el aviso queda tapado (trofeo--oro): quien llama lo hace salir sin que se vea de nuevo
  }

  window.Anim = { confeti, confetiOculto, paletaUsuario, paletaOro, ojo, ganador, llama, completista, enCola, libre, esp, nivel };
})();
