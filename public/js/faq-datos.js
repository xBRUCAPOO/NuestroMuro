/* ============================================================================================================
   NUESTRO MURO — faq-datos.js (NUEVO v4.6.0)
   Qué hace: guarda TODO el contenido de "Ajustes → Preguntas frecuentes": las secciones (categorías) y las preguntas con su respuesta explicada paso a paso.
   Para qué sirve: separar el texto (que cambia cada vez que la app suma una función) del código que dibuja y busca (js/faq.js). Para agregar una pregunta
   nueva basta con sumar un objeto a PREGUNTAS; no hay que tocar nada más.
   Formato de cada pregunta:
     { c: 'id de la sección', q: 'La pregunta', a: [ ...bloques ], ir: ['destino', 'Texto del botón'] (opcional), k: 'palabras extra para el buscador' (opcional) }
   Bloques de la respuesta (en orden):
     'Texto'                      → un párrafo
     { pasos: ['…', '…'] }        → lista numerada (instrucciones paso a paso)
     { lista: ['…', '…'] }        → lista con viñetas
     { tip: '…' }                 → recuadro de consejo
     { aviso: '…' }               → recuadro de atención (algo que no se puede deshacer, un límite…)
   Dentro de cualquier texto: **negrita** y [[nombre_de_icono]] (dibuja ese icono de fonts.google.com/icons dentro de la frase, por ejemplo [[settings]]).
   Destinos de "ir": muro, perfiles, calendario, estadisticas, notas, album, ideas, deudas, logros, widgets, novedades, notificaciones.
   Se carga ANTES que js/faq.js, que lo lee desde window.FAQ_DATOS.
   ============================================================================================================ */
(function () {
  'use strict';

  /* Secciones: id, icono (fonts.google.com/icons) y nombre. El orden es el de las fichas de la ventana */
  const CATEGORIAS = [
    { id: 'inicio', icono: 'rocket_launch', nombre: 'Primeros pasos' },
    { id: 'muro', icono: 'dashboard', nombre: 'Muro y publicaciones' },
    { id: 'tipos', icono: 'category', nombre: 'Tipos de publicación' },
    { id: 'planes', icono: 'event', nombre: 'Planes' },
    { id: 'interaccion', icono: 'favorite', nombre: 'Corazones y comentarios' },
    { id: 'orden', icono: 'sell', nombre: 'Categorías y búsqueda' },
    { id: 'texto', icono: 'edit_note', nombre: 'Texto e imágenes' },
    { id: 'perfiles', icono: 'person', nombre: 'Perfiles' },
    { id: 'calendario', icono: 'calendar_month', nombre: 'Calendario' },
    { id: 'album', icono: 'photo_library', nombre: 'Álbum de fotos' },
    { id: 'ideas', icono: 'lightbulb', nombre: '¿Qué hacemos hoy?' },
    { id: 'deudas', icono: 'payments', nombre: 'Deudas' },
    { id: 'notas', icono: 'sticky_note_2', nombre: 'Notas (tablero privado)' },   // [v4.9.0] sección nueva
    { id: 'stats', icono: 'monitoring', nombre: 'Estadísticas' },
    { id: 'logros', icono: 'emoji_events', nombre: 'Logros y rachas' },
    { id: 'avisos', icono: 'notifications', nombre: 'Notificaciones' },
    { id: 'widgets', icono: 'widgets', nombre: 'Widgets' },
    { id: 'ajustes', icono: 'settings', nombre: 'Ajustes' },
    { id: 'problemas', icono: 'build', nombre: 'Problemas comunes' },
  ];

  const PREGUNTAS = [

    /* ===================================================== PRIMEROS PASOS ===================================================== */
    { c: 'inicio', q: '¿Qué es Nuestro Muro y para qué sirve?', k: 'app aplicación introducción resumen funciones',
      a: ['Nuestro Muro es el espacio compartido de **Mely** y **Bruu**. Hay un muro donde los dos suben notas, listas, encuestas, fotos, links y planes, y además tienen sus perfiles, un calendario de fechas importantes, un álbum de fotos, una lista de ideas para hacer juntos, un saldo de deudas, estadísticas y logros.',
        'Todo lo que hace uno lo ve el otro al instante, y cada cosa lleva el color de quien la hizo: **azul** para Mely (M) y **rojo** para Bruu (xB).',
        { tip: 'Si buscas una función en particular, escribe una palabra en el buscador de arriba (por ejemplo "foto", "deuda", "aviso" o "calendario").' }] },

    { c: 'inicio', q: '¿Cómo inicio sesión la primera vez?', k: 'entrar contraseña login quién eres identidad',
      a: [{ pasos: ['Abre la app: aparece la ventana **¿Quién eres?**.',
        'Mueve el interruptor para elegir tu identidad: **M** (Mely, azul) o **xB** (Bruu, rojo). El contorno de la ventana cambia de color según la que elijas.',
        'Escribe tu contraseña. El ojito [[visibility]] la muestra o la oculta.',
        'Toca **Entrar**. Se ve una escena con las dos fotos en gris y la tuya recuperando su color, con el texto "Eres Mely" o "Eres Bruu".'] },
        'La sesión queda iniciada en ese dispositivo: no tienes que escribir la contraseña de nuevo hasta que cierres sesión.'] },

    { c: 'inicio', q: '¿Qué significan M y xB, y los colores azul y rojo?', k: 'mely bruu colores identidad',
      a: ['**M** es Mely y se ve en **azul**. **xB** es Bruu y se ve en **rojo**.',
        'Todo lo que hace cada uno lleva su color: el contorno de sus publicaciones, sus comentarios, sus votos, las casillas que completa, sus corazones y sus fotos de perfil. El botón **+** y varios detalles de la pantalla toman el color de quien tiene la sesión iniciada.'] },

    { c: 'inicio', q: '¿Cómo cierro sesión o cambio de persona?', k: 'salir logout cerrar sesión cambiar identidad',
      a: [{ pasos: ['Toca el engranaje [[settings]] de arriba a la derecha para abrir **Ajustes**.', 'Toca **Cerrar sesión** (el botón rojo de abajo).', 'Confirma en la ventana que aparece.'] },
        'También puedes cerrar sesión desde tu propio perfil. Al volver a abrir la app aparece otra vez **¿Quién eres?** para entrar con la otra identidad.'] },

    { c: 'inicio', q: '¿Cómo instalo la app en el celular o en la computadora?', k: 'instalar pwa pantalla de inicio icono descargar android iphone ios chrome safari',
      a: ['Nuestro Muro se puede instalar como una app, con su propio icono y a pantalla completa.',
        { lista: ['**Android o computadora (Chrome, Edge):** si el navegador lo permite, arriba a la izquierda aparece el botón [[install_mobile]] **Instalar la app**. Tócalo y acepta. Si no aparece, abre el menú del navegador (⋮) y busca "Instalar app" o "Agregar a la pantalla de inicio".',
          '**iPhone o iPad (Safari):** toca el botón Compartir, elige **Añadir a pantalla de inicio** y confirma.'] },
        { tip: 'En iPhone es obligatorio instalar la app para recibir los avisos del celular.' }] },

    { c: 'inicio', q: '¿Se guarda todo al instante? ¿Qué pasa si algo falla?', k: 'guardar instantáneo internet error servidor deshacer',
      a: ['Sí. Lo que haces se ve **al instante** en tu pantalla (publicar, dar un corazón, votar, comentar, editar, borrar…) y se envía al servidor en segundo plano.',
        'Si el servidor rechaza el cambio o no hay conexión, la app **deshace** lo que hiciste y aparece un aviso rojo explicando qué pasó. En ese caso, vuelve a intentarlo.',
        'La única excepción son las casillas de las listas, que esperan 10 segundos antes de enviarse (mira "¿Por qué las casillas de una lista tardan 10 segundos?").'] },

    { c: 'inicio', q: '¿Dónde está cada cosa? (mapa de la app)', k: 'menú navegar secciones botones barra superior dónde encuentro',
      a: [{ lista: ['**Barra superior, a la izquierda:** instalar la app (si el navegador lo permite), la campanita [[notifications]] de notificaciones y el calendario [[calendar_month]].',
        '**Barra superior, a la derecha:** el engranaje [[settings]] de Ajustes y tu foto, que abre tu perfil.',
        '**Portada:** el buscador del muro, los accesos rápidos (Notas, Álbum, ¿Qué hacemos hoy? y Deudas), "Un día como hoy" y los widgets.',
        '**Filtros:** por tipo de publicación (y la pestaña Perfiles), por autor (Todos / M / xB) y por categoría.',
        '**El muro:** las publicaciones en columnas, de la más nueva a la más vieja (las fijadas van primero).',
        '**Botón +** flotante, abajo a la derecha: crea una publicación (o una entrada de perfil, una fecha, una idea o una deuda según la pantalla donde estés).',
        '**Pie de página:** la versión de la app y la fecha de la última actualización.'] }] },

    { c: 'inicio', q: '¿Cómo vuelvo al muro desde otra pantalla?', k: 'volver atrás regresar flecha salir',
      a: ['Dentro de un perfil, del calendario o de cualquier sección (Notas, Álbum, Estadísticas, Ideas, Deudas, Logros) el botón de la barra superior se cambia por una flecha [[arrow_back]] **Volver al muro**. También funciona el botón **atrás** del celular o del navegador: vuelve al muro en lugar de salirse de la página.'] },

    { c: 'inicio', q: '¿Qué pasa si cierro una ventana con cambios sin guardar?', k: 'descartar perder cambios confirmar cerrar cancelar esc',
      a: ['Si escribiste algo o cambiaste algo y cierras la ventana (con la X, **Cancelar**, tocando afuera, la tecla Esc o el botón atrás), la app te **pregunta antes de perderlo**. Si aceptas, se descarta; si cancelas, sigues donde estabas.',
        'Si intentas cerrar o recargar la página entera con cambios sin guardar, el navegador también pide confirmación.'] },

    /* ===================================================== MURO Y PUBLICACIONES ===================================================== */
    { c: 'muro', q: '¿Cómo publico algo nuevo en el muro?', k: 'crear subir agregar nueva publicación botón más +',
      a: [{ pasos: ['Toca el botón **+** de abajo a la derecha (en la pantalla del muro).',
        'Elige el tipo arriba de la ventana: **Nota, Lista, Encuesta, Foto, Link o Plan**.',
        'Completa los campos del tipo elegido (mira la sección "Tipos de publicación").',
        'Si quieres, elige una o más **categorías** y activa **Los 2 pueden editar**.',
        'Toca **Publicar**. La publicación aparece al instante arriba del muro.'] },
        { tip: 'Si te falta un dato obligatorio, la pantalla te lleva al campo que falta: tiembla y se pone rojo unos segundos.' }],
      ir: ['muro', 'Ir al muro'] },

    { c: 'muro', q: '¿Qué tipos de publicación hay?', k: 'nota lista encuesta foto link plan tipos',
      a: [{ lista: ['**Nota** [[sticky_note_2]]: un título y un texto con formato.',
        '**Lista** [[checklist]]: elementos con casillas para ir tachando, con responsable opcional y fecha límite.',
        '**Encuesta** [[ballot]]: una pregunta con opciones para votar, un voto por persona.',
        '**Foto** [[photo_camera]]: una imagen (se recorta y edita antes de subirla) con título o texto.',
        '**Link** [[link]]: una dirección web que se muestra como tarjeta con vista previa.',
        '**Plan** [[event]]: uno o varios días posibles para hacer algo, con hora, lugar e imágenes opcionales.'] }] },

    { c: 'muro', q: '¿Puedo editar una publicación después de subirla?', k: 'modificar cambiar editar lápiz editado',
      a: [{ pasos: ['Busca la publicación y toca el lápiz [[edit]] de su pie.', 'Cambia lo que quieras (en las notas, listas, links, fotos y planes casi todo se puede cambiar).', 'Toca **Guardar**.'] },
        'Después de editarla aparece la marca "editado hace…" junto a la hora.',
        { lista: ['Solo quien la subió ve el lápiz, **salvo** que haya activado "Los 2 pueden editar".', 'En las **encuestas** solo se puede cambiar la pregunta y la descripción: las opciones y los votos no se tocan.'] }] },

    { c: 'muro', q: '¿Quién puede borrar una publicación y se puede deshacer?', k: 'eliminar borrar tacho papelera',
      a: [{ pasos: ['Toca el tacho [[delete]] del pie de la publicación (solo lo ve quien la subió).', 'Confirma en la ventana que aparece.'] },
        { aviso: 'Se borra para los dos y no se puede deshacer.' }] },

    { c: 'muro', q: '¿Qué es "Los 2 pueden editar"?', k: 'compartido compartir editar los dos interruptor grupo',
      a: ['Es el interruptor que está en el **centro** de la barra de abajo del formulario de publicar (apagado por defecto). Si lo activas, la otra persona también podrá **editar** esa publicación después. Las publicaciones compartidas llevan un iconito de grupo [[group]] en la cabecera.',
        'Solo quien subió la publicación puede activar o desactivar el interruptor, y es la única que puede borrarla.'] },

    { c: 'muro', q: '¿Cómo fijo una publicación arriba del muro?', k: 'fijar alfiler pin destacar importante arriba',
      a: [{ pasos: ['Toca el alfiler [[push_pin]] del pie de la publicación (junto al corazón y los comentarios).', 'La publicación pasa arriba de todo, para los dos.', 'Para quitarla, toca el alfiler otra vez.'] },
        { lista: ['Los **dos** pueden fijar cualquier publicación.', 'Puede haber **hasta 3** fijadas a la vez: si ya hay 3, la app te avisa que quites una.', 'Las fijadas se ordenan de la más recientemente fijada a la más vieja y tienen un alfiler en la cabecera.'] }] },

    { c: 'muro', q: '¿Qué significa el cartel "Expirado"?', k: 'vencido gris vencida pasado fecha límite',
      a: ['Una tarjeta se ve en **gris oscuro** con el cartel **Expirado** cuando ya venció:',
        { lista: ['un **plan** cuyos días ya pasaron todos,', 'una **lista** o **encuesta** cuya fecha límite ya pasó (el mismo día de la fecha límite todavía no cuenta).'] },
        'En una encuesta expirada ya no se puede votar.'] },

    { c: 'muro', q: '¿Qué indica la hora que aparece en cada publicación?', k: 'fecha hora hace minutos antigüedad cuándo se subió',
      a: ['Muestra hace cuánto se subió ("hace 5 min", "hace 2 h"…) y, pasada una semana, la fecha. Si dejas el mouse sobre la hora (o la mantienes apretada) ves la fecha y hora exactas.'] },

    /* ===================================================== TIPOS DE PUBLICACIÓN ===================================================== */
    { c: 'tipos', q: 'Nota: ¿cómo la creo y qué puedo escribir?', k: 'texto nota título formato',
      a: [{ pasos: ['Toca **+** y elige **Nota**.', 'Escribe un título (opcional, hasta 120 caracteres).', 'Escribe el texto (hasta 5.000 caracteres). Puedes darle formato con la barra de abajo (negrita, listas, tablas…).', 'Toca **Publicar**.'] },
        'El título y el texto aceptan formato como en WhatsApp: mira la sección "Texto e imágenes".'] },

    { c: 'tipos', q: 'Lista: ¿cómo la creo y cómo se usa?', k: 'checklist casillas tachar elementos tareas pendientes completar progreso',
      a: [{ pasos: ['Toca **+** y elige **Lista**.', 'Escribe el título y, si quieres, una descripción.', 'Escribe cada **elemento** en su fila y toca **Agregar elemento** para sumar más. La X [[close]] de cada fila lo quita.', 'Si quieres, asígnale un responsable a un elemento y pon una **fecha límite** (mira las preguntas siguientes).', 'Toca **Publicar**.'] },
        'Una vez publicada, **toca un elemento** para marcarlo como hecho (se tacha) y vuelve a tocarlo para desmarcarlo. Abajo hay una barra de progreso con "X de N · P%". Cuando se completan todos, la lista se pone **verde** y aparece el cuadro **COMPLETADO**.',
        'Cada casilla se rellena con el color de **quien la completó**.'] },

    { c: 'tipos', q: 'Lista: ¿para qué sirve asignar un responsable a un elemento?', k: 'responsable asignar para quién persona casilla borde',
      a: [{ pasos: ['En el formulario, cada fila tiene un botón [[person_add]] a la derecha del texto.', 'Tócalo para cambiar entre: **nadie → Mely → Bruu → nadie**.'] },
        'El borde de la casilla toma el color del responsable. Si otra persona lo completa, la casilla queda con el borde del responsable y el relleno de quien lo hizo, así se nota quién hizo qué.'] },

    { c: 'tipos', q: '¿Por qué las casillas de una lista tardan 10 segundos en avisar?', k: 'casillas esperar 10 segundos notificación spam marcar desmarcar tarda',
      a: ['El cambio se ve **al instante** en tu pantalla, pero la app espera **10 segundos sin cambios** antes de enviarlo y solo manda lo que realmente quedó distinto. Así, si marcas y desmarcas por accidente (o marcas varios elementos seguidos), la otra persona **no recibe una avalancha de notificaciones**: le llega un solo aviso con el resultado.',
        { tip: 'Si cierras sesión justo después de marcar, lo pendiente igual se guarda.' }] },

    { c: 'tipos', q: 'Encuesta: ¿cómo la creo y cómo se vota?', k: 'votar votos opciones pregunta voto',
      a: [{ pasos: ['Toca **+** y elige **Encuesta**.', 'Escribe la pregunta en el título y, si quieres, una descripción.', 'Escribe cada opción y toca **Agregar opción** para sumar más.', 'Opcional: pon una **fecha límite**. Toca **Publicar**.'] },
        { lista: ['Para **votar**, toca una opción. Hay **un solo voto por persona**.', 'Para **cambiar** tu voto, toca otra opción. Para **quitarlo**, toca otra vez la tuya.', 'Cada opción muestra una barra con el porcentaje (dividida en azul y rojo según quién votó) y las fotos de quienes la eligieron, y abajo el total de votos.'] }] },

    { c: 'tipos', q: 'Foto: ¿cómo subo una foto al muro?', k: 'imagen subir cámara foto publicar editor',
      a: [{ pasos: ['Toca **+** y elige **Foto**.', 'Toca **Elegir o tomar una foto**: puedes sacarla con la cámara o elegirla de la galería.', 'Se abre el **editor de imágenes** para recortarla, dibujar o escribir texto. Toca **Listo** cuando termines.', 'Ves una vista previa. Escribe un título o un texto si quieres y toca **Publicar**.'] },
        'La foto se achica automáticamente para que pese poco. En el muro, **toca la foto** para verla en pantalla completa.'] },

    { c: 'tipos', q: 'Link: ¿cómo comparto una dirección web?', k: 'enlace url vista previa página web compartir link',
      a: [{ pasos: ['Toca **+** y elige **Link**.', 'Pega la dirección en el campo **Dirección (link)** (debe empezar con https://).', 'Agrega un título o un texto si quieres y toca **Publicar**.'] },
        'La publicación se muestra como una tarjeta con la imagen, el nombre del sitio, el título y la descripción de la página (si la app pudo leerlos). Al tocarla se abre el sitio en una pestaña nueva.'] },

    { c: 'tipos', q: 'Lista y encuesta: ¿para qué sirve la fecha límite?', k: 'vencimiento límite fecha expirado',
      a: ['Es opcional. Pasada esa fecha, la tarjeta se ve en gris con el cartel **Expirado** y, en el caso de la encuesta, **ya no se puede votar**. El mismo día de la fecha límite todavía se puede usar.'] },

    /* ===================================================== PLANES ===================================================== */
    { c: 'planes', q: '¿Cómo creo un plan?', k: 'plan nuevo días calendario hora lugar crear',
      a: [{ pasos: ['Toca **+** y elige **Plan**.', 'Escribe el título (por ejemplo "Salida al cine").', 'En el mini calendario, **toca los días** que podrían servir. Cada toque cambia su estado (mira la pregunta de los estados).', 'Opcional: elige una **hora**, escribe el **lugar** (un nombre o el link de un mapa) y añade hasta 4 imágenes.', 'Opcional: elige si quieres **notificar el plan** y cuántos días antes.', 'Toca **Publicar**.'] },
        'Los días del plan aparecen solos en el calendario de amor, unidos por una línea.'] },

    { c: 'planes', q: '¿Qué significan posible, ideal, descartado y seguro?', k: 'estados días plan confirmado',
      a: ['Cada día de un plan tiene un estado. Al tocarlo (en el formulario o en la publicación) pasa al siguiente, en este orden:',
        { lista: ['[[radio_button_unchecked]] **Posible**: podría servir.', '[[star]] **Ideal**: es el que más conviene.', '[[block]] **Descartado**: no se puede.', '[[event_available]] **Seguro**: es el día elegido. Solo puede haber **uno**.'] },
        'Si tocas un día una vez más, se quita del plan (en el formulario).',
        { tip: 'Los dos pueden cambiar el estado de los días desde la publicación: es la forma de ponerse de acuerdo.' }] },

    { c: 'planes', q: '¿Qué pasa cuando marco un día como seguro?', k: 'confirmado seguro cuenta regresiva faltan',
      a: ['El plan queda **Confirmado**: arriba aparece el día elegido con una cuenta regresiva ("Faltan 5 días", "Es mañana", "Es hoy", "Ya pasó") y los demás días pasan a **descartados**.',
        { lista: ['Con el plan confirmado, tocar **otro día** lo convierte en el seguro.', 'Tocar el día seguro **lo quita**: el plan vuelve a como estaba antes.', 'Cuando el día seguro ya pasó, el plan deja de verse en verde.'] }] },

    { c: 'planes', q: 'Plan: ¿cómo funcionan la hora y el lugar?', k: 'hora lugar mapa ubicación google maps',
      a: ['Los dos son opcionales y se ven en la publicación solo si los cargaste.',
        { lista: ['La **hora** se elige con el selector de la app (ruedas de hora y minutos).', 'El **lugar** puede ser un nombre ("Cine Hoyts") o un link. Si es un link, se abre tal cual; si es un nombre, aparece un botón [[map]] que lo busca en el mapa.'] }] },

    { c: 'muro', q: '¿Puedo agregar imágenes a una publicación?', k: 'fotos imágenes adjuntar cuatro 4 nota lista encuesta link plan galería',
      a: ['Sí: **todas las publicaciones menos Foto** (nota, lista, encuesta, link y plan) pueden llevar hasta **4 imágenes**. La publicación de tipo Foto ya es una imagen en sí.',
        { pasos: ['En el formulario de la publicación (nuevo o al editar), busca **Imágenes (opcional, hasta 4)**, arriba de las categorías.', 'Toca **Añadir imágenes** y elige una o varias. Cada una pasa por el **editor de imágenes** (recortar, dibujar, texto) antes de agregarse.', 'Para quitar una, toca la X [[close]] de su miniatura.'] },
        'Al **editar** la publicación puedes quitar las que no quieras y añadir otras (siempre hasta 4 en total). En el muro se ven en una grilla y, al tocar una, se abre en pantalla completa.',
        { tip: 'Todas las imágenes de las publicaciones se juntan en **Álbum → pestaña Muro**, separadas de los recuerdos.' }],
      ir: ['album', 'Ir al Álbum'] },

    { c: 'planes', q: '¿Cómo hago que la app me avise antes de un plan?', k: 'notificar aviso recordatorio plan días antes',
      a: ['Al crear o editar un plan, abajo de todo está **Notificar el plan**. Elige cuántos días antes quieres el aviso (mismo día, 1, 2, 3 días, 1 semana, 15 días o 1 mes antes, o ninguno).',
        'Desde ese día y **hasta el día seguro** llega una notificación todos los días a los dos. Si todavía no hay un día seguro, no avisa.'] },

    { c: 'planes', q: '¿Qué pasa con los días del plan en el calendario?', k: 'calendario plan días unidos línea',
      a: ['Cada día de un plan aparece **solo** en el calendario de amor, unido con una línea a los demás días del mismo plan. Si cambias el plan (un día pasa a seguro, se descarta, se borra el plan…), el calendario cambia solo. Esos días no se editan desde el calendario: se cambian desde el plan.'],
      ir: ['calendario', 'Ir al calendario'] },

    { c: 'planes', q: 'Al elegir los días de un plan, ¿cómo veo qué fechas importantes hay?', k: 'mantener apretado ventanita día detalle flotante',
      a: ['En el mini calendario del formulario, los días que ya tienen una fecha importante se ven en color. **Mantén apretado** un día para abrir una ventanita con lo que hay ese día; si tocas esa ventanita se abre el detalle completo.'] },

    /* ===================================================== CORAZONES Y COMENTARIOS ===================================================== */
    { c: 'interaccion', q: '¿Cómo doy un corazón (me gusta)?', k: 'like me gusta corazón favorito',
      a: [{ pasos: ['Toca el corazón [[favorite]] del pie de la publicación.', 'Hace una animación con corazoncitos y se rellena con tu color.', 'Para quitarlo, tócalo otra vez.'] },
        'Junto al corazón ves las fotos de quienes dieron me gusta. La otra persona recibe una notificación. Puedes darle corazón a cualquier publicación, también a las tuyas.'] },

    { c: 'interaccion', q: '¿Cómo comento una publicación?', k: 'comentar comentario escribir burbuja',
      a: [{ pasos: ['Toca la burbuja [[chat_bubble]] del pie de la publicación: se despliega la sección de comentarios.', 'Escribe en el cuadro **Escribe un comentario…** (hasta 500 caracteres; acepta formato).', 'Toca el botón de enviar [[send]].'] },
        'Cada comentario lleva el color de quien lo escribió. El número junto a la burbuja es la cantidad de comentarios.'] },

    { c: 'interaccion', q: '¿Cómo respondo a un comentario?', k: 'responder hilo respuesta anidada',
      a: [{ pasos: ['En el comentario, toca **Responder** [[reply]]: aparece un cuadro justo debajo.', 'Escribe y envía.'] },
        'La respuesta queda anidada, con una línea a la izquierda, y también puedes responder a las respuestas. Los comentarios con respuestas tienen un botón para **ocultarlas o verlas**. Más abajo de cierta profundidad las respuestas siguen alineadas y dicen a quién responden.'] },

    { c: 'interaccion', q: '¿Puedo borrar un comentario?', k: 'eliminar comentario borrar',
      a: ['Solo quien lo escribió: toca la X [[close]] del comentario. Si el comentario ya tenía respuestas, queda como **"Comentario eliminado"** para no romper la conversación.'] },

    { c: 'interaccion', q: '¿Qué puede hacer cada persona? (permisos)', k: 'permisos quién puede editar borrar fijar',
      a: [{ lista: ['**Los dos:** dar corazones, comentar, responder, votar, marcar casillas, fijar publicaciones, cambiar los estados de los días de un plan, anotar deudas y pagos (por cualquiera de los dos), agregar y borrar ideas, y editar o borrar fechas del calendario y entradas de perfil.',
        '**Solo quien lo creó:** borrar su publicación, activar "Los 2 pueden editar", editar su publicación (salvo que sea compartida), borrar sus comentarios, borrar las fotos que agregó al álbum, editar su frase del perfil y borrar sus categorías.'] }] },

    /* ===================================================== CATEGORÍAS Y BÚSQUEDA ===================================================== */
    { c: 'orden', q: '¿Cómo filtro el muro por tipo, autor o categoría?', k: 'filtrar filtro chips tipo autor categoría ver solo',
      a: ['Debajo de la portada hay tres filas de filtros separadas por líneas finas:',
        { lista: ['**Tipo de publicación:** Todas, Notas, Listas, Encuestas, Fotos, Links, Planes (y la pestaña **Perfiles**, que abre los perfiles).', '**Autor:** Todos, M (Mely) o xB (Bruu).', '**Categoría:** Todas, Sin categoría y cada categoría creada. Si no entran todas, desliza la fila hacia los lados.'] },
        'Los filtros se combinan: por ejemplo, "Listas" + "xB" + "Viajes" muestra solo las listas de Bruu de esa categoría. Arriba de la lista se ve cuántas publicaciones hay.'] },

    { c: 'orden', q: '¿Cómo creo una categoría nueva?', k: 'categoría nueva etiqueta icono crear nombre',
      a: [{ pasos: ['En la fila de categorías toca **Nueva** (o, al publicar, **Crear categoría nueva**).', 'Escribe el **nombre** (hasta 30 caracteres, por ejemplo "Recetas" o "Viajes").', 'Busca un **icono** con el buscador (por ejemplo "corazón", "viaje" o "comida") y tócalo.', 'Mira cómo se verá en "Así se verá" y toca **Crear**.'] },
        'La categoría nueva queda marcada automáticamente en la publicación que estabas creando. El icono de cada categoría toma el color de quien la creó.'] },

    { c: 'orden', q: '¿Cómo pongo categorías a una publicación?', k: 'asignar categoría etiquetar marcar',
      a: ['En el formulario de publicar (o de editar), la sección **Categorías** funciona como "guardar en una lista" de YouTube: **marca las que quieras** (puedes marcar varias) o **Sin categoría**. En la publicación, las categorías aparecen abajo; si tocas una, el muro se filtra por ella.'] },

    { c: 'orden', q: '¿Cómo borro una categoría?', k: 'eliminar categoría quitar',
      a: ['En el formulario de publicar, en la sección **Categorías**, las que creaste tú tienen un tacho [[delete]]. Tócalo y confirma. Solo puede borrarla quien la creó.'] },

    { c: 'orden', q: '¿Cómo busco algo en el muro?', k: 'buscar buscador encontrar texto palabra',
      a: [{ pasos: ['Escribe en el buscador de la portada ("Buscar en el muro…").', 'El muro se filtra mientras escribes.', 'Para limpiar la búsqueda, borra el texto o toca **Esc** en la computadora.'] },
        'Busca en el título, el texto, los links, los elementos de las listas, las opciones de las encuestas, los nombres de las categorías y **también en los comentarios**. No distingue mayúsculas ni tildes y, si escribes varias palabras, la publicación debe tener **todas**.',
        { tip: 'El buscador solo busca en el muro: en la pestaña Perfiles se esconde. Cada perfil tiene su propio buscador de entradas.' }] },

    /* ===================================================== TEXTO E IMÁGENES ===================================================== */
    { c: 'texto', q: '¿Cómo le doy formato al texto (negrita, cursiva, listas…)?', k: 'formato negrita cursiva tachado subrayado resaltado código lista cita markdown whatsapp',
      a: ['Puedes hacerlo con la **barra de formato** (debajo del cuadro de texto; en el celular queda pegada arriba del teclado) o escribiendo las marcas como en WhatsApp:',
        { lista: ['**Negrita:** `*texto*`', '**Cursiva:** `_texto_`', '**Tachado:** `~texto~`', '**Código en línea:** `` `texto` `` y bloque de código con tres comillas invertidas', '**Cita:** `> texto`', '**Lista con viñetas:** `- texto` · **numerada:** `1. texto`', '**Link:** `[texto](https://…)`'] },
        'Mientras escribes, el formato **se ve al instante** y las marcas quedan en gris; al publicar ya no se ven.',
        'En la barra: negrita, cursiva, tachado, subrayado, resaltado, código en línea, enlace, títulos (grande, mediano y chico), cita, listas, bloque de código, línea separadora, tabla y nota al pie. El ojo [[visibility]] muestra cómo queda.'] },

    { c: 'texto', q: '¿Qué atajos de teclado hay para escribir?', k: 'atajos teclado ctrl cmd negrita cursiva subrayado enlace',
      a: ['En la computadora: **Ctrl/Cmd + B** (negrita), **Ctrl/Cmd + I** (cursiva), **Ctrl/Cmd + U** (subrayado) y **Ctrl/Cmd + K** (enlace).'] },

    { c: 'texto', q: '¿Cómo hago una tabla?', k: 'tabla filas columnas celdas',
      a: [{ pasos: ['En un texto con la barra completa, toca el botón de **Tabla** [[table]].', 'La tabla se dibuja y se edita **celda por celda**.', 'Usa los botones que aparecen para **agregar o quitar filas y columnas**.'] },
        'Las tablas están disponibles en los textos grandes (notas, descripciones, entradas de perfil y deudas), no en los campos de una sola línea.'] },

    { c: 'texto', q: '¿Cómo funciona el editor de imágenes?', k: 'editor imagen recortar dibujar texto girar proporción deshacer listo foto',
      a: ['Aparece **siempre que subes una imagen** (en publicaciones, planes, entradas de perfil, álbum y deudas), antes de agregarla. Tiene tres herramientas abajo:',
        { lista: ['[[crop]] **Recortar:** elige la proporción (Libre, Original, 1:1, 4:3, 3:4 o 16:9), arrastra los bordes y gira la imagen a la izquierda o a la derecha.', '[[draw]] **Dibujar:** a mano alzada, con varios colores y grosores.', '[[text_fields]] **Texto:** escribe y arrastra el texto con el dedo; cambia su color y tamaño.'] },
        'Arriba tienes **Deshacer** [[undo]] (hasta 12 pasos) y **Listo** para terminar. Con la X cancelas y la imagen no se agrega. Si subes varias imágenes, el título te dice cuál estás editando ("Editar imagen 2 de 3").'] },

    { c: 'texto', q: '¿Cómo funcionan los selectores de fecha y hora?', k: 'selector fecha hora calendario ruedas elegir día',
      a: ['La app usa **selectores propios** (ya no se abren los menús del celular). El de fecha muestra un calendario con meses y años; el de hora, ruedas de horas y minutos; y las listas desplegables son listas de la app. Si el campo es opcional, hay una opción para dejarlo vacío ("Sin hora", "Sin fecha límite").'] },

    { c: 'texto', q: '¿Cuánto texto puedo escribir en cada campo?', k: 'límites caracteres máximo largo',
      a: [{ lista: ['Título de una publicación: 120 · Texto de una nota: 5.000', 'Comentario: 500 · Descripción de una fecha: 1.500', 'Frase de perfil: 120 · Título de una entrada: 80 · Texto de una entrada: 3.000', 'Idea: 120 · Título de una deuda: 80 · Descripción de una deuda: 1.500', 'Título de una foto del álbum: 60 · Descripción de una foto del álbum: 1.200', 'Nombre de una categoría: 30 · Nombre de una fecha: 80'] },
        'Imágenes: hasta 4 en las entradas de perfil y en las publicaciones (todos los tipos menos Foto), y una en cada foto, deuda o publicación de foto. Todas se achican solas para que pesen poco.'] },

    /* ===================================================== PERFILES ===================================================== */
    { c: 'perfiles', q: '¿Qué es un perfil y cómo entro?', k: 'perfil mi perfil ver perfil foto steam',
      a: ['Cada uno tiene un perfil con su foto, su frase, sus entradas, su racha y sus logros, que se ve solo en la pantalla, estilo Steam. Puedes entrar de tres formas:',
        { lista: ['Tocando **tu foto** de arriba a la derecha.', 'Tocando la foto de cualquier persona en una publicación.', 'Con la pestaña **Perfiles** de los filtros del muro.'] },
        'Arriba hay un selector con las dos cartas (Mely y Bruu): la elegida se ve a color y la otra en gris. Para volver, usa la flecha [[arrow_back]].'],
      ir: ['perfiles', 'Ir a los perfiles'] },

    { c: 'perfiles', q: '¿Cómo cambio mi frase?', k: 'frase bio descripción perfil estado',
      a: [{ pasos: ['Entra a tu perfil.', 'Toca el lápiz [[edit]] junto a tu frase.', 'Escribe (hasta 120 caracteres) y guarda.'] },
        'Solo puedes cambiar tu propia frase. Editarla desbloquea el logro "Sobre mí".'] },

    { c: 'perfiles', q: '¿Cómo agrego una entrada a un perfil?', k: 'entrada perfil crear icono título texto imágenes anotar',
      a: ['Las entradas son como una categoría con un texto: un icono, un título y lo que quieras contar ("Comida favorita", "Lo que me da miedo"…).',
        { pasos: ['Estando en un perfil, toca el botón **+** (dice "Nueva entrada en el perfil").', 'Escribe el **título** (hasta 80 caracteres).', 'Elige un **icono**: usa el buscador (por ejemplo "comida", "música" o "viaje") y toca uno.', 'Escribe el **texto** (hasta 3.000 caracteres, con formato).', 'Opcional: añade hasta **4 imágenes** (pasan por el editor).', 'Toca **Añadir**.'] },
        'Los dos pueden agregar, editar y borrar entradas **en cualquiera de los dos perfiles**.'] },

    { c: 'perfiles', q: '¿Cómo edito, borro o reordeno las entradas?', k: 'editar borrar ordenar arrastrar mover entradas',
      a: [{ lista: ['**Editar:** el lápiz [[edit]] de la entrada.', '**Borrar:** el tacho [[delete]] (pide confirmación).', '**Reordenar:** arrastra la entrada desde el **borde derecho**. Las entradas se acomodan solas para coincidir con las del otro perfil.'] }] },

    { c: 'perfiles', q: '¿Cómo busco dentro de un perfil?', k: 'buscar entradas perfil buscador',
      a: ['Cuando el perfil ya tiene alguna entrada, aparece un buscador debajo de la cabecera. Escribe una palabra y se filtran las entradas (por título y texto).'] },

    { c: 'perfiles', q: '¿Qué son la racha y la barra de logros del perfil?', k: 'racha llama fuego días seguidos corona logros contenedor',
      a: [{ lista: ['**Racha** [[local_fire_department]]: arriba a la derecha, a la altura del nombre. Cuenta los **días seguidos** en que entras a la app. Si pasa un día sin entrar, vuelve a cero y la llama se apaga con una animación.', '**Contenedor de logros:** una barra "X de N" con tus logros desbloqueados; al tocarlo se abre la pantalla de **Logros**.', '**Corona** [[workspace_premium]]: aparece junto al nombre de quien ganó el último mes (mira "Estadísticas").'] }],
      ir: ['logros', 'Ver mis logros'] },

    /* ===================================================== CALENDARIO ===================================================== */
    { c: 'calendario', q: '¿Qué es el calendario de amor y cómo lo abro?', k: 'calendario de amor fechas importantes aniversario cumpleaños feriados',
      a: ['Es un calendario de las fechas que les importan, con **aviso antes de que lleguen**. Ya viene con cumpleaños, aniversarios, fechas de pareja y feriados cargados, y suma solos los días de los planes.',
        { pasos: ['Toca el botón [[calendar_month]] de la barra superior (al lado de la campanita).', 'Tiene dos pestañas: **Calendario** (el mes con sus fechas en color) y **Fechas** (la lista).', 'Para volver al muro, toca la flecha [[arrow_back]].'] }],
      ir: ['calendario', 'Abrir el calendario'] },

    { c: 'calendario', q: '¿Cómo navego y qué veo en el calendario del mes?', k: 'mes anterior siguiente día marcas colores',
      a: ['Usa las flechas de arriba para cambiar de mes. Cada día muestra sus fechas importantes en color (hasta 3 y un "+N" si hay más). Las fechas de varios días y los días de un mismo plan se unen con una línea del color; si el siguiente cae en otra semana, una flecha baja hasta él.',
        'Toca un día para abrir su detalle.'] },

    { c: 'calendario', q: '¿Cómo agrego una fecha importante?', k: 'agregar fecha calendario nueva aniversario evento recordatorio',
      a: [{ pasos: ['Con el calendario abierto, toca el botón **+** (dice "Nueva fecha"), o toca un día y elige "Agregar una fecha este día".', 'Escribe el **nombre** (por ejemplo "Nuestro aniversario").', 'Elige **¿Cuándo se celebra?**: **Todos los años** o **Una sola vez**, y la fecha.', 'Si dura varios días, marca **Dura varios días (rango)** y elige hasta qué día.', 'Elige la **categoría** (Pareja, Cumpleaños, Aniversario, Feriado u Otro) y un **color** (hay 50).', 'En **Avisarme**, elige cuándo quieres la notificación.', 'Opcional: una **descripción** con formato (ideas de regalo, un recuerdo…). Toca **Agregar**.'] },
        'Las fechas de **una sola vez** que ya pasaron se ven "Expirado" (gris oscuro); las que se repiten cada año nunca expiran.'] },

    { c: 'calendario', q: '¿Cómo funcionan los avisos del calendario?', k: 'avisar avisarme notificación faltan días antes recordatorio hoy mañana',
      a: ['En **Avisarme** eliges: sin aviso, solo el mismo día, 1, 2 o 3 días antes, 1 semana, 15 días o 1 mes antes. Desde ese momento llega una notificación **a los dos, todos los días** hasta el gran día, con textos como "Faltan 3 días para…", "¡MAÑANA es el gran día de…!" y "¡HOY es…!".',
        'Si el reloj diario del servidor falla, la primera vez que alguien abra la app después de las 8:00 se mandan igual (sin repetirse).'] },

    { c: 'calendario', q: '¿Cómo veo, edito, borro o comparto una fecha?', k: 'detalle fecha editar borrar compartir cuenta regresiva',
      a: [{ pasos: ['Toca la fecha en el calendario (o en la pestaña **Fechas**).', 'Se abre su **detalle** con la cuenta regresiva y la descripción.', 'Desde ahí puedes **editarla**, **borrarla** o **compartirla** (copia un texto listo para pegar).'] },
        'Cualquiera de los dos puede editar o borrar cualquier fecha (es de las dos personas). Las que vienen de un plan no se tocan acá: cambian o desaparecen con el plan.'] },

    { c: 'calendario', q: '¿Para qué sirve la pestaña "Fechas"?', k: 'lista fechas buscador feriados categorías filtro',
      a: ['Muestra todas las fechas **ordenadas por cercanía**. Tiene un **buscador**, un filtro por **categoría** y un interruptor de **Feriados** para mostrarlos u ocultarlos. Arriba indica cuántas fechas hay.'] },

    { c: 'calendario', q: '¿Qué es el banner de "días importantes" y la animación de cumpleaños?', k: 'banner hoy mañana cumpleaños torta animación día importante',
      a: [{ lista: ['**Banner:** debajo de la barra superior aparecen las fechas de **hoy** y, más chicas, las de **mañana**. Tocarlo abre ese día en el calendario; la X lo cierra hasta mañana.', '**Cumpleaños:** el día del cumpleaños de Mely (18 de febrero) o de Bruu (10 de diciembre) aparece una torta con el fondo brillando del color de quien cumple. Se muestra una vez por día y se cierra sola o al tocarla.', 'Las fechas con la categoría **Cumpleaños** del calendario también muestran una animación (en blancos y grises) con "Hoy es: [nombre]".'] }] },

    { c: 'calendario', q: '¿Qué es "Un día como hoy"?', k: 'recuerdos un día como hoy mesiversario meses',
      a: ['En la portada puede aparecer una tarjeta con **recuerdos**: publicaciones que hicieron hace 1, 2, 3… meses (o años) en esta misma fecha. Los días **3 y 27** de cada mes también avisa cuando se cumplen meses de algo especial. Si no hay nada que recordar, la tarjeta no aparece.'] },

    /* ===================================================== ÁLBUM ===================================================== */
    { c: 'album', q: '¿Qué es el álbum de fotos?', k: 'álbum fotos polaroid recuerdos galería',
      a: ['Reúne **todas las fotos** del muro, de los perfiles y las que agregues directamente al álbum. Cada una se ve como una **foto antigua a color**, con su título escrito a mano en la parte blanca de abajo y su fecha. Están agrupadas por mes y puedes filtrarlas por persona: **Todas, Mely o Bruu**.',
        'Entra desde el acceso rápido **Álbum** de la portada. Arriba hay dos pestañas: **Recuerdos** (lo de siempre) y **Muro** (solo las imágenes de las publicaciones; mira "¿Qué es la pestaña Muro del Álbum?").'],
      ir: ['album', 'Ir al Álbum'] },

    { c: 'album', q: '¿Qué es la pestaña Muro del Álbum?', k: 'muro galería imágenes planes pestaña recuerdos separar fotos del muro',
      a: ['El Álbum tiene dos pestañas arriba: **Recuerdos** y **Muro**. Recuerdos es el álbum de fotos antiguas de siempre; **Muro** junta, en una grilla cuadrada, **todas las imágenes que se subieron en publicaciones del muro** (fotos y las imágenes de notas, listas, encuestas, links y planes), que suelen ser de planes y no de recuerdos.',
        { lista: ['Están agrupadas por mes y se pueden filtrar por persona: **Todas, Mely o Bruu**.', 'Cada imagen tiene el borde del color de quien la subió, un iconito del tipo de publicación y su título.', 'Toca una imagen para verla en **pantalla completa**; el botón [[open_in_new]] de la esquina te lleva a la **publicación** donde está.'] },
        'Esta pestaña no se edita: las imágenes se agregan o se quitan desde su publicación.'],
      ir: ['album', 'Ir al Álbum'] },

    { c: 'album', q: '¿Cómo agrego una foto al álbum?', k: 'agregar foto álbum subir recortar vista previa título descripción añadir al álbum',
      a: [{ pasos: ['Entra al **Álbum** y toca **Agregar foto**. Puedes elegir hasta 10 a la vez.', 'Se abre el **editor de imágenes** directo en **Recortar** (proporción 1:1). Elige la parte que prefieras y toca **Listo**.', 'Aparece una **vista previa** de la foto, igual a como se verá en el álbum. Ahí puedes ponerle **título**, cambiar el **día** y, dándola vuelta con **Voltear**, escribir una **descripción**.', 'Toca el botón **Añadir al Álbum** que está debajo.'] },
        { aviso: 'La foto no se guarda hasta que tocas "Añadir al Álbum". Si cierras la vista previa antes, la foto se descarta (si ya escribiste algo, te pregunta primero).' },
        'Si eliges varias, la app las muestra de a una ("1 de 3", "2 de 3"…).'] },

    { c: 'album', q: '¿Cómo pongo título, descripción y fecha a una foto?', k: 'título descripción dorso voltear fecha día cambiar foto álbum',
      a: [{ pasos: ['Toca una foto para pasarla al **primer plano**.', '**Título:** toca la parte blanca de abajo y escribe (hasta 60 caracteres; no deja escribir más de lo que entra y, si hace falta, achica la letra).', '**Descripción:** toca **Voltear** [[flip_to_back]] para dar vuelta la foto y escribe en el dorso (hasta 1.200 caracteres). Vuelve con **Voltear** otra vez.', '**Fecha:** toca la fecha de abajo a la izquierda para elegir otro día. La foto se acomoda en el álbum según ese día.'] },
        'La fecha se pone sola con el día en que se subió. Lo que escribes se guarda solo, poco después de dejar de escribir.'] },

    { c: 'album', q: '¿Qué es "Ver completa"?', k: 'ver completa original recorte foto completa',
      a: ['En el álbum las fotos se muestran **recortadas** (cuadradas). Con la foto en primer plano, el botón **Ver completa** muestra la **foto original sin recortar**, y **Ver recorte** vuelve a la recortada.'] },

    { c: 'album', q: '¿Cómo borro una foto del álbum?', k: 'borrar eliminar foto álbum rasgar romper',
      a: [{ pasos: ['Abre la foto en primer plano.', 'Toca **Borrar** (aparece debajo de la foto) y confirma.', 'La foto se **sacude y se rasga** por una línea irregular, y los pedazos caen.'] },
        'Solo puede borrar una foto quien la agregó al álbum. Las fotos que vienen del muro o de un perfil se borran desde donde se subieron.'] },

    /* ===================================================== ¿QUÉ HACEMOS HOY? ===================================================== */
    { c: 'ideas', q: '¿Qué es "¿Qué hacemos hoy?" y cómo agrego ideas?', k: 'ideas qué hacemos hoy lista planes sugerencias',
      a: ['Es una lista compartida de ideas para hacer juntos (ir a un lugar, ver una película, cocinar algo…).',
        { pasos: ['Entra con el acceso rápido **¿Qué hacemos hoy?** de la portada.', 'Escribe la idea en el campo "Una idea para hacer juntos…" (hasta 120 caracteres).', 'Toca el botón [[add]] o la tecla Enter.'] },
        'Cada idea muestra quién la escribió.'],
      ir: ['ideas', 'Ir a las ideas'] },

    { c: 'ideas', q: '¿Cómo marco una idea como hecha o la borro?', k: 'hecha pendiente tildar borrar filtro idea',
      a: [{ lista: ['Toca el círculo [[radio_button_unchecked]] de la idea para marcarla como **hecha** (dice "Hecha por…"). Tócalo otra vez para volver a dejarla pendiente.', 'Con el tacho [[delete]] la **borras** (pide confirmación). Los dos pueden marcar y borrar cualquier idea; el texto solo lo puede cambiar quien la escribió.', 'Con los botones **Pendientes / Hechas / Todas** filtras la lista.'] }] },

    { c: 'ideas', q: '¿Cómo sortear una idea?', k: 'sortear azar random elegir idea al azar',
      a: [{ pasos: ['En ¿Qué hacemos hoy?, toca **Sortear una idea** [[casino]].', 'Las ideas pendientes pasan rápido y se frena en una, con rebote y confeti.', 'Puedes darla por hecha o **sortear otra**.'] },
        'Solo se sortean las ideas pendientes. Usarlo por primera vez desbloquea el logro "Al azar".'] },

    /* ===================================================== DEUDAS ===================================================== */
    { c: 'deudas', q: '¿Cómo funciona la sección Deudas?', k: 'deudas saldo plata dinero cuánto debe cuenta',
      a: ['Es **un solo saldo compartido** entre Mely y Bruu (en pesos). Empieza en **$0 (gris)**. Si Mely le debe a Bruu el saldo se ve en **azul**, y si Bruu le debe a Mely, en **rojo**. Cuando están a mano, se muestra una tarjeta que lo indica.',
        'Abajo está el **historial** de movimientos. Entra con el acceso rápido **Deudas** de la portada.'],
      ir: ['deudas', 'Ir a Deudas'] },

    { c: 'deudas', q: '¿Cómo anoto una deuda o un pago?', k: 'anotar deuda pago monto debe paga registrar',
      a: ['**Deuda** es plata que alguien le debe a la otra persona; **Pago** es plata que alguien le devuelve.',
        { pasos: ['En Deudas, toca el botón **Deuda** o **Pago**.', 'Elige **¿Quién debe?** (o **¿Quién paga?**). Una flecha del color de quien debe apunta a quien cobra.', 'Escribe el **monto**: los puntos de mil se ponen solos (10000 → 10.000).', 'Escribe un **título** (obligatorio, por ejemplo "Cena del sábado").', 'Opcional: una **descripción** con formato y una **imagen** (por ejemplo, el ticket; no se guarda en el álbum).', 'Toca **Anotar**.'] },
        'Cualquiera de los dos puede anotar por los dos. La otra persona recibe un aviso.'] },

    { c: 'deudas', q: '¿Cómo leo el historial de Deudas?', k: 'historial movimientos antes después filtro comentarios',
      a: ['Cada movimiento muestra la fecha y la hora, quién lo anotó, el monto y la **plata antes y después** (el monto queda en el medio). Con los botones **Todos / Deudas / Pagos** filtras la lista. Al tocar un movimiento se abre y puedes **comentarlo**; la otra persona recibe un aviso con cada comentario.'] },

    { c: 'deudas', q: '¿Cómo elimino un movimiento de Deudas?', k: 'borrar movimiento deuda pago eliminar corregir error',
      a: [{ pasos: ['Toca el movimiento para abrirlo.', 'Toca **Eliminar movimiento** y confirma.'] },
        'El **saldo se corrige solo** (se revierte su efecto), también se borran su imagen y sus comentarios, y la otra persona recibe un aviso.'] },

    { c: 'deudas', q: '¿Qué hace el botón "Saldar"?', k: 'saldar a mano pagar todo cero',
      a: ['Cuando hay una deuda, aparece **Saldar $X**: con un toque se anota el pago que deja todo **a mano** (saldo en $0). Antes de hacerlo la app te explica quién paga y te pide confirmar. Debajo ves los **totales** de lo que debió y pagó cada uno.'] },

    /* ===================================================== NOTAS (v4.9.0) ===================================================== */
    { c: 'notas', q: '¿Qué es Notas?', k: 'notas tablero privado trello columnas tarjetas solo yo',
      a: ['**Notas** [[sticky_note_2]] es tu **tablero privado**, al estilo Trello: tiene **columnas** con nombre que se deslizan hacia los costados y, dentro de cada una, **tarjetas** hacia abajo. Las tarjetas son como las publicaciones del muro (nota, lista, encuesta, link, plan o foto), pero **solo las ves tú**: la otra persona no ve tus tableros, ni tus tarjetas, ni sus imágenes.',
        'Está en la portada, como primer acceso rápido.'],
      ir: ['notas', 'Ir a Notas'] },

    { c: 'notas', q: '¿Cómo creo un tablero, una columna y una tarjeta?', k: 'crear tablero columna tarjeta añadir nuevo',
      a: [{ pasos: ['Entra a **Notas**. Arriba están las pestañas de tus **tableros**; toca **+** para crear uno (empieza vacío).',
        'Toca **Añadir columna** y ponle nombre (por ejemplo "Por hacer", "En curso", "Listo").',
        'En el pie de cada columna, toca **Añadir tarjeta**: se abre el mismo formulario del muro, con los mismos tipos y hasta 4 imágenes.'] },
        'También funciona el botón **+** flotante: crea una tarjeta en la primera columna.'] },

    { c: 'notas', q: '¿Cómo muevo tarjetas y columnas?', k: 'arrastrar mover mantener soltar orden columna tarjeta izquierda derecha',
      a: ['Arrastra el **asa** [[drag_indicator]] de una tarjeta para cambiarla de lugar o pasarla a otra columna; las columnas se arrastran igual desde su encabezado. Mientras arrastras, el tablero se desplaza solo si llegas al borde. **Esc** cancela.',
        'Si arrastrar te resulta incómodo, el menú [[more_vert]] de cada tarjeta tiene **Mover a…**, y el de cada columna **Mover a la izquierda / derecha**.'] },

    { c: 'notas', q: '¿Para qué sirven las etiquetas de color y la fecha límite?', k: 'etiqueta color fecha límite vence vencida rojo',
      a: ['Al crear o editar una tarjeta puedes elegir una **etiqueta de color** (8 colores) y una **fecha límite**. Cuando la fecha pasa, la tarjeta se marca en **rojo**.'] },

    { c: 'notas', q: '¿Lo que pongo en Notas aparece en el calendario?', k: 'calendario notas privado candado plan fecha límite',
      a: ['Sí, pero **solo en tu calendario**: los **días de un plan** y la **fecha límite** de cada tarjeta aparecen con un **candado** [[lock]]. La otra persona no los ve ni recibe avisos. Los recordatorios de esos días te llegan **solo a ti**.',
        'Desde el día privado, **Ir a la tarjeta** abre Notas en esa tarjeta. Si borras la tarjeta, sus días del calendario se borran también.'] },

    { c: 'notas', q: '¿Notas cuenta para logros, récords o estadísticas?', k: 'logros récords estadísticas notificaciones privado perfil',
      a: ['No. Notas está **totalmente aparte**: no suma a logros, récords ni estadísticas, no manda notificaciones a la otra persona y no aparece en perfiles.'] },

    { c: 'notas', q: '¿Puedo ver Notas sin conexión?', k: 'sin conexión offline notas',
      a: ['Sí: igual que el muro, tu tablero se guarda en el celular (con sus imágenes si tienes **Descargar en el celular** en "Todo"). Sin conexión solo se puede mirar. Se borra al cerrar sesión.'] },

    /* ===================================================== ESTADÍSTICAS ===================================================== */
    { c: 'stats', q: '¿Dónde están las Estadísticas?', k: 'estadísticas dónde ajustes mover portada acceso',
      a: ['Están en **Ajustes** [[settings]] → **Estadísticas** [[monitoring]]. Antes eran un acceso rápido de la portada; ese lugar ahora es de **Notas**.'],
      ir: ['estadisticas', 'Ir a Estadísticas'] },

    { c: 'stats', q: '¿Qué muestran las Estadísticas?', k: 'estadísticas números gráficos corazones publicaciones comentarios uso tiempo barras',
      a: ['Compara a los dos con **barras enfrentadas** (Mely en azul arriba, Bruu en rojo abajo): corazones dados, publicaciones, comentarios, ediciones y publicaciones compartidas, y el **uso de la app** (cuántas veces entró cada uno, el promedio por día y quién pasa más tiempo). También muestra cuántos **días** pasaron desde que empezaron a hablar y desde que son pareja.',
        'Con el selector **Semana / Mes / Año / Todo** eliges el período. Los números suben y las barras crecen con animación.'],
      ir: ['estadisticas', 'Ir a Estadísticas'] },

    { c: 'stats', q: '¿Qué son los récords del mes y la corona?', k: 'récords mes corona ganador más publicaciones',
      a: ['Los **récords del mes** tienen una fila por cada cosa, con quién hizo más (con su color, o gris si empatan). Son 9: más publicaciones, planes hechos, días agregados al calendario, fotos, corazones dados, tiempo en la app, entradas, comentarios y días de racha. Se **reinician el día 1 de cada mes**.',
        'Al terminar el mes, quien tuvo más récords **gana una corona** [[workspace_premium]]: hay una animación con confeti, la corona del color de esa persona aparece en su perfil y suma al récord "Más coronas".'] },

    /* ===================================================== LOGROS ===================================================== */
    { c: 'logros', q: '¿Qué son los logros y dónde los veo?', k: 'logros trofeos objetivos desbloquear medallas',
      a: ['Los logros son **objetivos individuales** (cada uno tiene los suyos), como publicar por primera vez, dar corazones o llegar a cierta racha. Los ves en la pantalla **Logros**, con ícono, nombre, descripción, fecha y barra de progreso, al estilo Steam. Se llega desde el contenedor de logros de tu perfil o desde el botón **Ver mis logros**.',
        'Al desbloquear uno baja desde arriba un aviso con un trofeo (con sonido y confeti de tu color) que muestra cuántos llevas ("12 / 45").'],
      ir: ['logros', 'Ver mis logros'] },

    { c: 'logros', q: '¿Cada cuánto se reinician los logros? ¿Hay logros ocultos?', k: 'reinicio año enero ocultos secretos',
      a: ['Todos los logros se **reinician cada 1 de enero**. Hay además **logros ocultos**: no muestran su nombre ni qué hay que hacer hasta que los desbloqueas, y no cuentan para el porcentaje. Cuando uno de los dos descubre uno, la otra persona recibe una notificación (sin saber cuál fue) y a quien lo descubrió le aparece un ojo que se abre.'] },

    { c: 'logros', q: '¿Cómo se cuenta la racha?', k: 'racha días seguidos fuego dedicado',
      a: ['La racha son los **días seguidos** en que entras a la app. Se ve en tu perfil. Si pasa un día sin entrar, vuelve a cero (la llama se esfuma y se apaga). Hay logros por llegar a 3, 7, 30 y 50 días de racha.'] },

    { c: 'logros', q: '¿Qué logros hay y cómo se consiguen?', k: 'lista de logros cuáles hay cómo conseguir completista todos',
      a: ['Esta es la lista completa de los logros visibles (los ocultos no se listan: son sorpresa):',
        { lista: ['**Publicar:** Primera vez? (1.ª publicación) · No, no es mi primera vez (2.ª) · Publicador compulsivo (3 posts en un día) · Muro con vida (10) · Nuestro Libro (30).',
          '**Un logro por cada tipo de post:** Notas, Listas, Encuestas, Fotos, Links y Planes (postea uno de cada una por primera vez) y **Licenciado en Posteo** (postea los 6 tipos).',
          '**Corazones y comentarios:** I like it (15 corazones) · I LOVE IT (50) · Hablador (25 comentarios) · Comentarista (50) · Contestón (responde un comentario) · Egocéntrico (corazón a tu propio post) · Esquizofrenia (responde tu propio comentario).',
          '**Contenido:** Fotitos (10 fotos) · Planificador (5 planes) · Todo tachado (completa 3 listas) · Programador (usa código en línea o un bloque de código) · Categorista (crea una categoría) · Categorizado (un post con 2 categorías o más) · Completito (un post con todo lo que se puede modificar).',
          '**En pareja:** Trabajo en equipo (un post que editen los 2) · Lo haremos... Juntos... (3 publicaciones compartidas) · Soy más importante (fija un post) · Quítese (completa un elemento de una lista que era para la otra persona) · Visto ✓✓ (un post tuyo pasa más de 1 semana sin que la otra persona interactúe) · ez (ten más récords que tu pareja).',
          '**Perfil y calendario:** Sobre mí (edita tu frase) · Lo puedo anotar? (agrega una entrada a un perfil) · Planeador (agrega tu primer día al calendario).',
          '**Rarezas:** Basura (borra algo) · Arrepentimiento (publica algo y bórralo antes de 1 hora) · Spamer (marca y desmarca varias veces un elemento de una lista) · Cállese el hocico (vacía la bandeja de notificaciones) · Desubicado (insulta o maldice).',
          '**Ajustes y novedades:** FLASHBANG (pon el tema en Claro) · En serio alguien lee esto? (abre las Novedades) · Widgetable? (entra a Widgets) · Al azar (usa "Sortear una idea").',
          '**Racha y tiempo:** En Racha (3 días) · Semana completa (7) · Mes On Fire (30) · SUPER HOT (50) · Dedicado (10 horas en la app).',
          '**Completista:** desbloquea todos los logros (sin contar los ocultos). Al conseguirlo, el contenedor se vuelve dorado.'] },
        'En la pantalla de Logros ves la descripción exacta de cada uno y tu progreso.'] },

    /* ===================================================== NOTIFICACIONES ===================================================== */
    { c: 'avisos', q: '¿Cómo funcionan las notificaciones dentro de la app?', k: 'notificaciones campanita avisos bandeja leídas contador',
      a: ['La campanita [[notifications]] de la barra superior muestra cuántas notificaciones **sin leer** tienes. Al tocarla se abre el panel con la lista: ahí aparecen los comentarios, corazones, votos, tareas completadas, publicaciones nuevas, cambios en deudas, avisos del calendario y novedades de la otra persona. El ícono de cada aviso toma el color de quien lo hizo.',
        { lista: ['**Tocar un aviso** te lleva a lo nuevo (la publicación, el calendario, Deudas…).', '**Vaciar** [[delete_sweep]] limpia la bandeja (pide confirmación).', 'Los avisos nuevos también aparecen como una **tarjeta flotante** arriba: puedes tocarla para ir ahí o deslizarla hacia un lado para descartarla.'] }],
      ir: ['notificaciones', 'Abrir las notificaciones'] },

    { c: 'avisos', q: '¿Cómo activo los avisos en el celular (aunque la app esté cerrada)?', k: 'push notificaciones celular activar permiso desactivar aviso del celular',
      a: [{ pasos: ['Toca la campanita [[notifications]] para abrir el panel.', 'Arriba dice "Recibe los avisos aunque la app esté cerrada." Toca **Activar**.', 'Acepta el permiso que pide el navegador.'] },
        'Para apagarlos en ese dispositivo, vuelve al panel y toca **Desactivar**. Los avisos del celular tienen un ícono según su tipo y se juntan en **una sola notificación**, como en WhatsApp. Al tocar uno, la app se abre justo en lo nuevo.',
        { lista: ['**iPhone / iPad:** primero hay que instalar la app en la pantalla de inicio (mira "¿Cómo instalo la app?").', 'Si dice **"Bloqueaste los avisos para este sitio"**, permite las notificaciones desde los ajustes del navegador o del celular y vuelve a activarlas.'] }] },

    { c: 'avisos', q: '¿Qué cosas me avisan?', k: 'qué avisos recibo cuándo llega una notificación',
      a: ['Recibes un aviso cuando la otra persona: sube una publicación, edita o borra una, te da un corazón, comenta o responde, vota en una encuesta, completa elementos de una lista, crea una categoría, anota o comenta una deuda o un pago, o descubre un logro oculto. Además llegan solos los avisos de **fechas del calendario**, de **planes** con aviso activado, los **mesiversarios** y las **novedades** de cada actualización nueva.'] },

    { c: 'avisos', q: '¿Cómo funcionan las barras de las notificaciones de listas?', k: 'barra progreso verde rojo lista aviso',
      a: ['Cuando alguien marca elementos de una lista, el aviso muestra una barra de progreso: en **blanco** lo que ya estaba hecho, en **verde** lo que se avanzó y en **rojo** lo que se retrocedió al desmarcar.'] },

    { c: 'avisos', q: '¿Qué es la bandeja vacía y qué pasa si limpio todo?', k: 'vaciar notificaciones limpiar bandeja',
      a: ['El botón **Vaciar** del panel borra todas tus notificaciones (solo las tuyas). Vaciar la bandeja desbloquea el logro "Cállese el hocico".'] },

    /* ===================================================== WIDGETS ===================================================== */
    { c: 'widgets', q: '¿Qué son los widgets y cómo los activo?', k: 'widgets portada resúmenes activar ordenar tarjetas',
      a: ['Los widgets son **tarjetitas "de un vistazo"** que aparecen en la portada del muro, debajo de los accesos rápidos.',
        { pasos: ['Toca el engranaje [[settings]] y luego **Widgets**.', 'Activa con el **interruptor** los que quieras ver.', 'Con las flechas [[arrow_upward]] [[arrow_downward]] cambia el **orden** en que aparecen.', 'Cierra la ventana: la portada ya muestra tus cambios.'] },
        'La elección se guarda **en ese dispositivo** (cada persona tiene su propia configuración).'],
      ir: ['widgets', 'Abrir Widgets'] },

    { c: 'widgets', q: '¿Qué widgets hay y qué hace cada uno?', k: 'acciones rápidas saldo próxima fecha pendientes idea al azar última publicación recuerdo días juntos',
      a: [{ lista: ['[[bolt]] **Acciones rápidas:** botones para crear una nota, lista, foto, plan, deuda, idea o fecha sin buscar el "+".',
        '[[payments]] **Saldo de deudas:** quién le debe a quién y cuánto, según la sección Deudas.',
        '[[event_upcoming]] **Próxima fecha importante:** la fecha del calendario que viene primero y cuántos días faltan.',
        '[[checklist]] **Pendientes de las listas:** cuántos elementos siguen sin marcar; al tocarlo va a la lista con más pendientes.',
        '[[lightbulb]] **Idea al azar:** una de las ideas pendientes de "¿Qué hacemos hoy?", con un botón para ver otra.',
        '[[schedule]] **Última publicación:** lo más nuevo del muro, de quién es y hace cuánto; al tocarlo te lleva ahí.',
        '[[photo_camera]] **Recuerdo en foto:** una foto del muro al azar, con un botón para ver otra.',
        '[[favorite]] **Días juntos:** un contador (años, meses y días) desde el día que elijan.'] }] },

    { c: 'widgets', q: '¿Cómo configuro el widget "Días juntos"?', k: 'días juntos contador fecha empezaron cambiar día',
      a: [{ pasos: ['Abre **Ajustes → Widgets**.', 'En la fila de **Días juntos** toca el botón de la fecha (dice "Día en que empezaron").', 'Elige el día en el selector de fecha y confirma.'] }] },

    { c: 'widgets', q: '¿Puedo poner los widgets en la pantalla de inicio del celular?', k: 'pantalla de inicio widget android ios nativa',
      a: ['No. Una app instalada desde el navegador (PWA) **no puede** poner widgets en la pantalla de inicio del celular: eso solo lo permite una app nativa. Estos widgets viven **dentro de la app**, en la portada del muro.'] },

    /* ===================================================== AJUSTES ===================================================== */
    { c: 'ajustes', q: '¿Qué hay en el menú de Ajustes?', k: 'ajustes engranaje menú configuración opciones',
      a: ['Toca el engranaje [[settings]] de arriba a la derecha. El menú tiene:',
        { lista: ['**Modo oscuro:** interruptor del tema.', '**Animaciones:** Completas, Reducidas o Ninguna.', '**Sonidos:** interruptor.', '**Descargar en el celular:** Todo, Solo texto o No (qué se guarda para ver la app sin conexión).', '**Widgets:** elegir y ordenar los widgets de la portada.', '**Estadísticas:** [[monitoring]] los números y récords de los dos (antes estaba en la portada).', '**Novedades:** lo último que cambió, con un botón para ver todas.', '**Preguntas frecuentes:** esta ventana.', '**Cerrar sesión.**'] },
        'El modo oscuro, las animaciones y los sonidos se guardan en **ese dispositivo**.'] },

    { c: 'ajustes', q: '¿Cómo cambio entre modo oscuro y claro?', k: 'tema oscuro claro modo noche flashbang',
      a: [{ pasos: ['Abre **Ajustes**.', 'Mueve el interruptor **Modo oscuro**.'] },
        'El tema se aplica al instante. Poner el tema en "Claro" por primera vez desbloquea el logro FLASHBANG.'] },

    { c: 'ajustes', q: '¿Qué hace la opción Animaciones?', k: 'animaciones completas reducidas ninguna movimiento lento celular batería',
      a: [{ lista: ['**Completas:** todas las animaciones.', '**Reducidas:** más cortas y sin efectos grandes.', '**Ninguna:** sin animaciones.'] },
        { tip: 'Si tu celular va lento o se traba, prueba con "Reducidas" o "Ninguna". Todas las animaciones de la app respetan esta opción.' }] },

    { c: 'ajustes', q: '¿Cómo activo o apago los sonidos?', k: 'sonido volumen silenciar audio tono',
      a: ['Con el interruptor **Sonidos** de Ajustes. Controla el tono de inicio de sesión (suena justo cuando tu foto recupera el color), el de las notificaciones nuevas dentro de la app y el del aviso de logro.'] },

    /* [v4.8.0] Modo sin conexión · [v4.8.1] opción "Descargar en el celular" */
    { c: 'ajustes', q: '¿Puedo ver el muro y las imágenes sin Wi-Fi ni datos?', k: 'sin conexión offline sin internet sin wifi sin datos guardar imágenes fotos avión descargar celular caché modo avión todo solo texto',
      a: ['**Sí.** Cuando abres la app con internet, en segundo plano guarda en tu celular las publicaciones (con sus comentarios), el calendario, el álbum, las ideas, las deudas, los perfiles y **las imágenes**, de las más nuevas a las más viejas. Después, sin Wi-Fi ni datos, lo ves igual que con conexión.',
        { lista: ['Abajo aparece el aviso [[cloud_off]] **Sin conexión · viendo lo último guardado** mientras no haya internet. Al volver, la app se actualiza sola.', 'Cuánto se guarda lo eliges en **Ajustes → Descargar en el celular** (mira la pregunta de abajo).', 'Las imágenes se bajan por adelantado **solo con Wi-Fi** (no con datos del celular), hasta 300 por vez, las más nuevas primero. Las que ya abriste antes también quedan guardadas.'] },
        { tip: 'Sin conexión solo se puede **mirar**: publicar, comentar, votar o tildar tareas necesita internet (la app avisa y deshace la acción). Para ver una sección sin conexión tiene que haberse cargado antes con internet. Al cerrar sesión se borran las copias guardadas.' }] },

    { c: 'ajustes', q: '¿Qué significa Todo, Solo texto y No en "Descargar en el celular"?', k: 'descargar celular todo solo texto no ajustes sin conexión espacio almacenamiento imágenes ahorrar datos memoria',
      a: ['Está en **Ajustes → Descargar en el celular** y se guarda en ese dispositivo. Elige qué baja la app por adelantado para que puedas verla sin conexión:',
        { lista: ['**Todo (viene así):** textos de todas las secciones **y** las imágenes (con Wi-Fi). Es lo más parecido a tener la app completa sin internet.', '**Solo texto:** baja las publicaciones, comentarios, calendario, etc., pero **no** las imágenes por adelantado: solo quedan guardadas las que abras. Ocupa muy poco espacio.', '**No:** no baja nada por adelantado. Solo queda guardado lo que vas viendo (el muro y las fotos que abriste), como antes de existir esta opción.'] },
        'Debajo del título ves cuántas imágenes hay guardadas y cuánto ocupan.'] },

    { c: 'ajustes', q: '¿Dónde veo las novedades de cada actualización?', k: 'novedades actualizaciones cambios versión patch notes qué hay de nuevo',
      a: [{ pasos: ['Abre **Ajustes**.', 'En **Novedades** ves el resumen de la última versión.', 'Toca **Ver todas las novedades** para recorrer el historial: una tarjeta por versión con etiquetas **Nuevo**, **Mejora** y **Arreglo**.'] },
        'Cada vez que sale una versión nueva, a los dos les llega una notificación. La versión actual y su fecha también están en el pie de la página.'],
      ir: ['novedades', 'Ver las novedades'] },

    /* ===================================================== PROBLEMAS COMUNES ===================================================== */
    { c: 'problemas', q: 'No me llegan los avisos en el celular', k: 'no llegan notificaciones no suenan push problema',
      a: [{ lista: ['Abre la campanita [[notifications]] y revisa el estado: debe decir "Avisos del celular activados en este dispositivo". Si no, toca **Activar**.',
        'Si dice que bloqueaste los avisos, permite las notificaciones del sitio en los ajustes del navegador o del celular.',
        'En **iPhone / iPad** la app debe estar **instalada en la pantalla de inicio**.',
        'Revisa que el celular no esté en modo "No molestar" y que el navegador (o la app instalada) tenga permiso de notificaciones.',
        'Los avisos de listas llegan con 10 segundos de demora a propósito.'] }] },

    { c: 'problemas', q: 'Hice algo y apareció un aviso rojo (o se deshizo solo)', k: 'error aviso rojo se deshizo no se guardó falló servidor conexión',
      a: ['La app muestra los cambios al instante y los envía en segundo plano. Si el servidor los rechaza (por ejemplo por falta de conexión), **los deshace** y te avisa. Revisa tu conexión a internet y vuelve a intentarlo. Si pasa seguido, cierra y vuelve a abrir la app.'] },

    { c: 'problemas', q: 'No veo lo último que subió la otra persona', k: 'no se actualiza actualizar recargar refrescar no aparece',
      a: [{ lista: ['Revisa que no haya filtros activos (tipo, autor, categoría o buscador): pueden estar ocultando publicaciones.', 'Cierra y vuelve a abrir la app, o recarga la página.', 'Si instalaste la app, puede estar mostrando una versión guardada: ciérrala por completo y ábrela otra vez para que se actualice.'] }] },

    { c: 'problemas', q: 'La foto no se sube o tarda mucho', k: 'foto no sube imagen pesada cámara lenta error imagen',
      a: [{ lista: ['Las fotos se achican solas, pero una foto muy grande tarda un momento en procesarse: espera a que termine ("Procesando foto…").', 'Comprueba tu conexión a internet.', 'Prueba recortarla en el editor para que pese menos, o elige otra imagen.', 'Solo se aceptan imágenes (no videos ni otros archivos).'] }] },

    { c: 'problemas', q: 'Escribí algo y no se ve con el formato que quería', k: 'formato negrita no funciona asteriscos marcas texto',
      a: ['Revisa que las marcas estén bien cerradas (por ejemplo `*negrita*` con un asterisco a cada lado y sin espacios pegados al texto). Usa el ojo [[visibility]] de la barra de formato para ver cómo queda antes de publicar. Mira "¿Cómo le doy formato al texto?".'] },

    { c: 'problemas', q: 'El botón de instalar no aparece', k: 'instalar no aparece pwa app botón',
      a: ['El botón [[install_mobile]] solo aparece cuando el navegador permite instalar la app. Si no lo ves, puede que ya esté instalada, que uses un navegador que no lo permite o que estés en iPhone: allí se instala desde **Compartir → Añadir a pantalla de inicio** en Safari.'] },

    { c: 'problemas', q: 'Me equivoqué de identidad (entré como M o xB sin querer)', k: 'identidad equivocada cambiar persona mely bruu otra cuenta',
      a: ['Cierra sesión desde **Ajustes → Cerrar sesión** y vuelve a entrar eligiendo la identidad correcta en **¿Quién eres?**. Lo que hiciste mientras estabas en la identidad equivocada quedó a nombre de esa persona.'] },
  ];

  window.FAQ_DATOS = { CATEGORIAS, PREGUNTAS };
})();
