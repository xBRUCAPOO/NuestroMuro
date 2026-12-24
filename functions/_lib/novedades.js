/* ============================================================
   novedades.js — Notas de las actualizaciones ("patch notes") de Nuestro Muro  [NUEVO v3.0]
   Qué hace: lista, de la más nueva a la más vieja, lo que cambió en cada versión. La app la muestra en Ajustes → Novedades.
   Cuando se publica una versión nueva (la primera de la lista cambia), el servidor manda UNA notificación a las dos personas
   (campanita + aviso del celular) y la marca como avisada en la tabla meta.
   Cómo agregar una actualización: poner un objeto nuevo AL PRINCIPIO de NOVEDADES con { version, fecha, titulo, resumen, items }.
   Cada item = { t: 'nuevo' | 'mejora' | 'arreglo', texto }. Los colores de cada tipo están en style.css (--color-nov-*).
   ============================================================ */
export const NOVEDADES = [
  {
    // [v4.9.0] Entrada nueva: Notas (tablero privado estilo Trello) y Estadísticas pasa a Ajustes (qué hace: avisa a los dos y se ve en Ajustes → Novedades).
    version: '4.9.0', fecha: '2026-12-23', titulo: 'Notas: tu tablero privado',
    resumen: 'Nuevo tablero estilo Trello donde cada uno guarda sus propias tarjetas, y que solo ve quien las crea. Estadísticas pasó a Ajustes.',
    items: [
      { t: 'nuevo', texto: 'Notas: varios tableros con columnas que se deslizan hacia los costados y tarjetas (nota, lista, encuesta, link, plan o foto) que se arrastran para moverlas. Lo que escribes ahí lo ves solo tú.' },
      { t: 'nuevo', texto: 'Etiquetas de color y fecha límite en cada tarjeta; los planes y fechas límite de Notas aparecen en tu calendario con un candado, visibles solo para ti.' },
      { t: 'mejora', texto: 'Estadísticas ahora está en Ajustes; su lugar en la portada lo ocupa Notas.' }
    ]
  },
  {
    // [v4.8.1] Entrada nueva: opción "Descargar en el celular" y arreglo del aviso de logros (qué hace: avisa a los dos y se ve en Ajustes → Novedades).
    version: '4.8.1', fecha: '2026-12-19', titulo: 'Tú eliges cuánto descargar en el celular',
    resumen: 'Nueva opción en Ajustes para decidir qué se guarda por adelantado y poder ver la app sin conexión: Todo, Solo texto o No.',
    items: [
      { t: 'nuevo', texto: 'Ajustes → Descargar en el celular: "Todo" (viene así: textos e imágenes), "Solo texto" (las imágenes se guardan solo al abrirlas) o "No" (no se baja nada por adelantado). Se recuerda en cada dispositivo.' },
      { t: 'nuevo', texto: 'Debajo de la opción ves cuántas imágenes hay guardadas y cuánto espacio ocupan.' },
      { t: 'arreglo', texto: 'Logros: con una conexión muy lenta el aviso de trofeo de un logro nuevo podía perderse; ya no.' }
    ]
  },
  {
    // [v4.8.0] Entrada nueva: modo sin conexión (qué hace: avisa a los dos de la novedad y la muestra en Ajustes → Novedades).
    version: '4.8.0', fecha: '2026-12-19', titulo: 'Ver el muro y las imágenes sin conexión',
    resumen: 'Ahora puedes abrir la app sin Wi-Fi ni datos y ver las publicaciones, los comentarios y las imágenes que ya se habían cargado.',
    items: [
      { t: 'nuevo', texto: 'Cuando abres la app con internet, guarda en tu celular las publicaciones con sus comentarios, el calendario, el álbum, las ideas, las deudas y los perfiles para que se vean sin conexión.' },
      { t: 'nuevo', texto: 'Las imágenes se descargan solas por adelantado cuando hay Wi-Fi (las más nuevas primero), así las ves aunque después te quedes sin internet.' },
      { t: 'nuevo', texto: 'Ajustes → Ver sin conexión: un interruptor para activar o apagar la descarga de imágenes, y cuántas hay guardadas y cuánto espacio ocupan.' },
      { t: 'mejora', texto: 'Aviso "Sin conexión" mientras no hay internet, y al volver la app se actualiza al instante.' },
      { t: 'mejora', texto: 'Sin conexión solo se puede mirar: publicar, comentar o votar sigue necesitando internet. Al cerrar sesión se borran las copias guardadas del celular.' }
    ]
  },
  {
    // [v4.7.1] Entrada nueva (arreglo de avisos duplicados y del ícono cuadrado en las notificaciones del celular).
    version: '4.7.1', fecha: '2026-12-10', titulo: 'Avisos sin repetidos y sin ícono cuadrado',
    resumen: 'Los avisos de días ("Faltan N días…", "HOY es el gran día…") ya no llegan dos veces y las notificaciones del celular muestran su ícono en vez de un cuadrado.',
    items: [
      { t: 'arreglo', texto: 'Los recordatorios del calendario ya no se repiten: cuando varias cosas los disparaban a la vez (el reloj diario, abrir la app, abrir el calendario) cada una guardaba su copia. Ahora se guarda una sola, y los repetidos que ya había se limpian solos.' },
      { t: 'arreglo', texto: 'Notificaciones del celular: el ícono chico de la barra de estado era un cuadrado en el aviso genérico ("Hay novedades en el muro") y cuando se juntan varios avisos; ahora es la silueta de un corazón.' },
      { t: 'arreglo', texto: 'Cuando llegan varios avisos seguidos ya no se agrega un "Hay novedades en el muro" de más junto a los reales.' }
    ]
  },
  {
    // [v4.7.0] Entrada nueva (imágenes en todas las publicaciones, pestaña Muro del Álbum y arreglos).
    version: '4.7.0', fecha: '2026-12-05', titulo: 'Imágenes en todas las publicaciones y pestaña Muro',
    resumen: 'Ahora notas, listas, encuestas y links también llevan imágenes, y el Álbum tiene una pestaña "Muro" con todas las del muro.',
    items: [
      { t: 'nuevo', texto: 'Todas las publicaciones (nota, lista, encuesta, link y plan) pueden llevar hasta 4 imágenes, con el editor de imágenes y la misma grilla de los planes.' },
      { t: 'nuevo', texto: 'Álbum → pestaña "Muro": todas las imágenes que se subieron en publicaciones del muro, por mes, con el color de quien la subió, el tipo de publicación y un botón para ir a ella. "Recuerdos" queda como el álbum de siempre.' },
      { t: 'arreglo', texto: 'Notificaciones: la animación de aparición ya no se repite dos veces al abrir el panel.' },
      { t: 'arreglo', texto: 'Logros: la animación especial de los desbloqueados ahora se ejecuta en todos, cada uno al aparecer en pantalla (antes solo en los primeros).' },
      { t: 'arreglo', texto: 'Listas: el texto resaltado de una tarea ya no sale amarillo; lleva el color de quien escribió, como en el resto de la app.' }
    ]
  },
  {
    // [v4.6.0] Entrada nueva: Ajustes → Preguntas frecuentes con buscador (qué hace: avisa a los dos de la novedad y la muestra en Ajustes → Novedades).
    version: '4.6.0', fecha: '2026-12-04', titulo: 'Preguntas frecuentes con buscador',
    resumen: 'Nuevo apartado en Ajustes que explica cada función de la app paso a paso, con un buscador para encontrar la duda al instante.',
    items: [
      { t: 'nuevo', texto: 'Ajustes → Preguntas frecuentes: más de 100 preguntas en 18 secciones (muro, tipos de publicación, planes, perfiles, calendario, álbum, ideas, deudas, estadísticas, logros, notificaciones, widgets, ajustes y problemas comunes), cada una con instrucciones paso a paso.' },
      { t: 'nuevo', texto: 'Buscador que ignora mayúsculas y tildes, entiende plurales ("fotos" encuentra "foto"), pide todas las palabras escritas y subraya lo encontrado. Con Esc se borra la búsqueda.' },
      { t: 'nuevo', texto: 'Fichas para ver una sección a la vez (con el número de resultados cuando buscas) y botones "Ir a…" que te llevan directo a la parte de la app que explica la respuesta.' }
    ]
  },
  {
    // [v4.5.1] Retoque de la animación de la foto rasgada.
    version: '4.5.1', fecha: '2026-12-03', titulo: 'Foto rasgada con bordes de papel',
    resumen: 'Arreglé los bordes de la foto al romperse: ahora se ven como papel arrancado de verdad.',
    items: [
      { t: 'arreglo', texto: 'Al borrar una foto, los bordes del rasgón eran rayos largos y las líneas blancas quedaban flotando. Ahora son bordes irregulares y finos con la franja blanca de papel arrancado pegada a cada pedazo.' }
    ]
  },
  {
    // [v4.5.0] Entrada nueva: imágenes en los planes, foto rasgada, vista previa del álbum, editor en Deudas y logro Widgetable?.
    version: '4.5.0', fecha: '2026-12-03', titulo: 'Imágenes en los planes y fotos que se rasgan',
    resumen: 'Los planes ahora pueden llevar hasta 4 imágenes, al agregar una foto al álbum se ve una vista previa, y borrar una foto la rasga de verdad. Nuevo logro: Widgetable?',
    items: [
      { t: 'nuevo', texto: 'Planes con imágenes: se pueden añadir hasta 4 (cada una pasa por el editor) y, al editar el plan, cambiarlas o quitarlas. Tocar una imagen la abre en grande.' },
      { t: 'nuevo', texto: 'Álbum: al elegir y recortar una foto aparece una vista previa donde se le pone título, día y descripción, con el botón "Añadir al Álbum" debajo. Si se cierra sin añadir, la foto se descarta.' },
      { t: 'nuevo', texto: 'Logro "Widgetable?": entra al apartado de Widgets.' },
      { t: 'mejora', texto: 'Al borrar una foto del álbum ya no se corta limpia: se sacude, se rasga por una línea irregular y cada mitad se vuelve a rasgar mientras los pedazos salen disparados.' },
      { t: 'mejora', texto: 'Las imágenes que se suben (por ejemplo en Deudas) siempre pasan por el editor para recortarlas o dibujarles antes de guardarlas.' },
      { t: 'mejora', texto: 'Las animaciones de aparición (logros, listas, fotos…) ya no tardan varios segundos en aparecer si se baja rápido hasta el final.' },
      { t: 'arreglo', texto: 'Widgets: la fila de "Días juntos" se veía rota (texto enorme que se salía de la pantalla).' },
      { t: 'arreglo', texto: 'En los planes, el botón de la hora cortaba "Sin hora" con "…".' },
      { t: 'arreglo', texto: 'La fecha de la tarjeta de una foto del álbum no se actualizaba al cambiarle el día.' }
    ]
  },
  {
    // [v4.4.0] Entrada nueva: widgets en la portada, selectores propios (sin menús del celular), animaciones que esperan a verse y barras más fluidas.
    version: '4.4.0', fecha: '2026-12-03', titulo: 'Widgets, selectores propios y animaciones más fluidas',
    resumen: 'Nuevo apartado Widgets en Ajustes con resúmenes para la portada. Las fechas, horas y listas desplegables ahora son de la aplicación (ya no se abren los menús del celular), y las animaciones esperan a que el objeto se vea.',
    items: [
      { t: 'nuevo', texto: 'Ajustes → Widgets: saldo de deudas, próxima fecha, pendientes de las listas, idea al azar, última publicación, recuerdo en foto, días juntos y acciones rápidas. Se activan, se ordenan con flechas y se ven en la portada del muro.' },
      { t: 'nuevo', texto: 'Fecha, hora y listas desplegables con el estilo de la aplicación (calendario con meses y años, ruedas de hora y listas propias) en publicaciones, planes, calendario y fotos del álbum. Ya no se abren los menús del celular.' },
      { t: 'mejora', texto: 'Las animaciones de aparición de cada objeto (publicaciones, ideas, deudas, fotos, filas del calendario, barras…) esperan a que el objeto entre en pantalla.' },
      { t: 'mejora', texto: 'Las barras de progreso de las listas y de las encuestas se llenan de forma mucho más fluida.' },
      { t: 'mejora', texto: 'El título de las fotos ya no se corta con "…": no deja escribir más de lo que entra y, si hace falta, achica la letra.' },
      { t: 'mejora', texto: 'Compartir una fecha ahora copia el texto (ya no abre el menú de compartir del celular) y mantener apretado un botón, enlace o imagen no abre menús del sistema.' },
      { t: 'arreglo', texto: 'Al tocar el "+" en el celular la ventana de nueva publicación se abre sin el pantallazo de medio segundo.' }
    ]
  },
  {
    // [v4.3.0] Entrada nueva: álbum fluido, Deudas rediseñado y avisos de confirmación con icono.
    version: '4.3.0', fecha: '2026-12-03', titulo: 'Álbum más fluido y Deudas renovado',
    resumen: 'Las fotos del álbum se mueven más rápido y fluido, se pueden "voltear", se cortan al borrarlas, y Deudas tiene una ventana nueva. Los avisos de confirmación llevan un icono.',
    items: [
      { t: 'mejora', texto: 'Animaciones del álbum más rápidas y fluidas, y el selector de fotos del celular se abre al instante.' },
      { t: 'mejora', texto: 'El botón de la foto ahora dice "Voltear" (en las dos caras). Al dar vuelta la foto ya no se abre el teclado solo y, si no hay descripción, se ve "Escribe una descripción…".' },
      { t: 'mejora', texto: 'El título de la foto puede tener hasta dos líneas y no deja escribir más de lo que entra en el marco. La fecha queda más a la izquierda.' },
      { t: 'nuevo', texto: 'Al borrar una foto del álbum se ve cómo se corta en tiras antes de desvanecerse.' },
      { t: 'nuevo', texto: 'Deudas: el monto se escribe con puntos de mil automáticos (10000 → 10.000).' },
      { t: 'mejora', texto: 'Deudas: la ventana de Deuda / Pago ya no pregunta el tipo; arriba muestra un círculo con el icono y el nombre de la operación.' },
      { t: 'mejora', texto: 'Deudas: en "¿Quién debe?" una flecha del color de quien debe apunta a quien cobra, y el monto del movimiento queda en el medio, entre el saldo de antes y el de después.' },
      { t: 'nuevo', texto: 'Todos los mensajes de confirmación llevan un círculo con un icono según la pregunta.' },
      { t: 'arreglo', texto: 'El mensaje de confirmación al borrar una foto del álbum aparecía debajo de la foto: ahora se ve por encima.' }
    ]
  },
  {
    // [v4.2.0] Entrada nueva: retoques del álbum.
    version: '4.2.0', fecha: '2026-12-03', titulo: 'Retoques del álbum',
    resumen: 'El marco de las fotos es más claro con letra negra, la fecha va abajo a la izquierda (y se puede cambiar) y los renglones del dorso aparecen solo al escribir.',
    items: [
      { t: 'mejora', texto: 'El marco de las fotos del álbum es más claro y el texto (título, fecha y descripción) es negro.' },
      { t: 'nuevo', texto: 'Cada foto muestra abajo a la izquierda su fecha, que se pone sola (el día en que se subió). Al abrir la foto puedes tocarla para cambiarla a otro día; la foto se acomoda en el álbum según ese día.' },
      { t: 'mejora', texto: 'Los renglones del dorso solo se ven mientras escribes la descripción.' },
    ],
  },
  {
    // [v4.1.0] Entrada nueva: sección Deudas.
    version: '4.1.0', fecha: '2026-12-03', titulo: 'Deudas entre los dos',
    resumen: 'Nueva sección Deudas: un solo saldo compartido con Pago y Deuda, historial con la plata antes y después, comentarios y avisos.',
    items: [
      { t: 'nuevo', texto: 'Deudas: un único saldo entre los dos que empieza en 0 (gris). Si Mely le debe a Bruu se ve azul y si Bruu le debe a Mely, rojo.' },
      { t: 'nuevo', texto: 'Los botones Pago y Deuda abren una ventana para anotar quién es, el monto, un título, una descripción con formato (opcional) y una imagen (opcional, no se guarda en el álbum). Cualquiera de los dos puede anotar por los dos.' },
      { t: 'nuevo', texto: 'Historial con fecha, hora, quién lo anotó y la plata antes y después de cada movimiento; se puede filtrar por deudas o pagos, comentar cada movimiento y eliminarlo (el saldo se corrige solo).' },
      { t: 'nuevo', texto: 'Para dos: botón Saldar (deja todo a mano de un toque), totales de lo que debió y pagó cada uno, y un aviso a la otra persona con cada movimiento o comentario.' },
    ],
  },
  {
    // [v4.0.0] Entrada nueva: álbum de fotos antiguas, aviso de planes, barra de progreso en avisos, campo obligatorio y logros nuevos.
    version: '4.0.0', fecha: '2026-12-03', titulo: 'Álbum de fotos antiguas y más',
    resumen: 'El álbum ahora son fotos antiguas a color con título y descripción, se pueden agregar y recortar desde ahí; los planes avisan cuando eliges; y 4 logros nuevos.',
    items: [
      { t: 'nuevo', texto: 'Álbum rehecho: cada foto es una foto antigua a color, con un título escrito a mano en la parte blanca de abajo (letra Playpen Sans). Al tocarla pasa al primer plano, y el botón "Descripción" le da media vuelta para escribir lo que quieras recordar en el dorso.' },
      { t: 'nuevo', texto: 'Se pueden agregar fotos desde el mismo álbum y recortarlas para elegir la parte preferida. Al tocar la imagen en primer plano se ve la foto original completa, sin recortar.' },
      { t: 'nuevo', texto: 'Al crear un plan, abajo de todo puedes elegir si se notifica y cuántos días antes (como en el calendario); el aviso llega hasta el día seguro del plan.' },
      { t: 'nuevo', texto: 'Las notificaciones de listas muestran una barra de progreso: en blanco lo que ya había, en verde lo que se avanzó al marcar y en rojo lo que se retrocedió al desmarcar.' },
      { t: 'nuevo', texto: 'Si intentas seguir sin completar algo obligatorio, la pantalla te lleva al campo que falta, que tiembla y se pone rojo unos segundos.' },
      { t: 'nuevo', texto: 'Logros nuevos: Desubicado, Completito, Categorizado y Programador.' },
      { t: 'arreglo', texto: 'Recordatorios de días importantes: ahora, si el reloj diario falla, la primera vez que alguien abre la app después de las 8:00 se mandan igual (sin repetirse).' },
    ],
  },
  {
    // [v3.9.0] Entrada nueva: salidas fluidas en las animaciones, confeti optimizado y cuadrado dorado de Completista.
    version: '3.9.0', fecha: '2026-12-02', titulo: 'Animaciones que se van con estilo',
    resumen: 'Las animaciones grandes ahora se despiden con una salida fluida, el confeti es más liviano en celulares lentos y Completista tiene su cuadrado dorado.',
    items: [
      { t: 'mejora', texto: 'El ojo, la corona del mes, la llama que se apaga, Completista y las animaciones de cumpleaños ya no desaparecen de golpe: se cierran, se desvanecen o se recogen con una salida suave.' },
      { t: 'mejora', texto: 'El confeti se adapta al celular: en equipos lentos usa menos piezas y menos efectos, y se ajusta solo si nota que se está trabando.' },
      { t: 'mejora', texto: 'En "Completista" el fondo ya no se pone todo dorado: el logro crece dentro de un cuadrado dorado en el centro de la pantalla.' },
    ],
  },
  {
    // [v3.8.0] Entrada nueva: animaciones, coronas, récords nuevos y logros renombrados.
    version: '3.8.0', fecha: '2026-12-02', titulo: 'Animaciones, coronas y logros dorados',
    resumen: 'Animaciones nuevas (ojo, corona del mes, llama que se apaga, Completista), coronas por mes ganado y logros con nombres y metas nuevas.',
    items: [
      { t: 'nuevo', texto: 'Al descubrir un logro oculto aparece un ojo que se abre y, después, el aviso de siempre con confeti del color de quien lo consiguió. La otra persona recibe una notificación, sin saber cuál fue.' },
      { t: 'nuevo', texto: 'Al terminar el mes, quien tuvo más récords gana una corona: animación con confeti, corona del color de esa persona en su perfil y un récord nuevo, "Más coronas".' },
      { t: 'nuevo', texto: 'Si entras después de haber perdido la racha, la llama se esfuma y se apaga.' },
      { t: 'nuevo', texto: 'Con el 100 % de los logros (sin contar los ocultos) el contenedor se vuelve dorado y brillante. Al conseguir "Completista" todo se llena de oro y confeti amarillo.' },
      { t: 'mejora', texto: 'Los récords del mes ahora son 9: más publicaciones, planes hechos, días agregados al calendario, fotos, likes dados, tiempo en la app, entradas, comentarios y días de racha.' },
      { t: 'mejora', texto: 'Logros con nombres, descripciones y metas nuevas (por ejemplo "Nuestro Libro" ahora pide 30 publicaciones). Las descripciones usan el imperativo: "Publica", "Borra", "Obtén".' },
      { t: 'mejora', texto: 'SixSeven también se desbloquea con "six seven", "sixseven", "seis siete" y variantes parecidas.' },
      { t: 'mejora', texto: 'En computadora el aviso de logro mide la mitad del ancho de la pantalla; si los dos dan me gusta, la foto de M queda a la izquierda de la de xB; los planes confirmados que ya pasaron dejan de verse en verde.' },
      { t: 'mejora', texto: 'Si intentas cerrar o recargar la página con cambios sin guardar, el navegador pide confirmación.' },
    ],
  },
  {
    // [v3.7.0] Entrada nueva: récords del mes y aviso de logro con totales.
    version: '3.7.0', fecha: '2026-12-01', titulo: 'Récords del mes',
    resumen: 'Los récords ahora son del mes: muestran quién hizo más en cada cosa y arrancan de cero cada mes.',
    items: [
      { t: 'nuevo', texto: 'Récords del mes: una fila por cosa con quién hizo más (con su color, o gris si empatan). Se reinician el día 1 de cada mes.' },
      { t: 'mejora', texto: 'El aviso de logro desbloqueado ahora muestra desbloqueados / totales (por ejemplo "12 / 45") en vez de los que faltan.' },
    ],
  },
  {
    // [v3.6.0] Entrada nueva: 17 logros nuevos y los ocultos fuera del porcentaje.
    version: '3.6.0', fecha: '2026-11-30', titulo: 'Más logros',
    resumen: '17 logros nuevos, los logros ocultos ya no cuentan para el porcentaje y las rachas dicen "días de racha".',
    items: [
      { t: 'nuevo', texto: 'Logros nuevos: Completista, Dedicado (100 días de racha), Categorista, Personalizando, Lo puedo anotar?, Contestón, Notas, Listas, Encuestas, Fotos, Links, Planes, Licenciado en Posteo, Cállese el hocico, ez, Spamer y Visto. Los que ya cumplías se desbloquearon en silencio.' },
      { t: 'mejora', texto: 'Los logros ocultos ya no cuentan para el porcentaje ni para el "X / Y" del aviso; ahora tienen su propia sección en la pantalla de Logros.' },
      { t: 'mejora', texto: 'Las descripciones de racha ahora dicen "Obtén 3 días de racha" (y así).' },
    ],
  },
  {
    // [v3.5.1] Entrada nueva: aviso de logro rehecho, lista estilo Steam, color de la persona y logros en 0.
    version: '3.5.1', fecha: '2026-11-29', titulo: 'Nuevo aviso de logro y logros estilo Steam',
    resumen: 'El aviso de logro se rehízo con el color de cada persona, la lista de logros ahora se ve como en Steam y los logros arrancan de nuevo desde 0.',
    items: [
      { t: 'nuevo', texto: 'Aviso de logro rehecho: baja un cuadradito con un trofeo, se abre a todo el ancho con "Logro desbloqueado", cambia al ícono y la info del logro, y al cerrarse muestra "desbloqueados / faltantes" antes de subir y desaparecer. Va con tu color y con el sonido nuevo.' },
      { t: 'mejora', texto: 'Lista de logros estilo Steam: filas horizontales, una debajo de la otra, con ícono, nombre, descripción, fecha y progreso.' },
      { t: 'mejora', texto: 'Todo lo amarillo de los logros pasó al color de la persona en tono claro.' },
      { t: 'mejora', texto: 'Los logros se reiniciaron: todos empiezan de nuevo desde 0.' },
    ],
  },
  {
    // [v3.5.0] Entrada nueva: sistema de logros.
    version: '3.5.0', fecha: '2026-11-29', titulo: 'Logros, racha y aviso de trofeo',
    resumen: 'Logros individuales que se reinician cada año (con logros ocultos), racha de días en los perfiles y aviso de logro desbloqueado con sonido.',
    items: [
      { t: 'nuevo', texto: 'Logros: 30 logros por persona (Primera vez?, Egocéntrico, Esquizofrenia, Basura, Planeador, FLASHBANG, Trabajo en equipo y más). Los de Estadísticas pasaron acá y ahora cuentan solo lo tuyo. Se reinician todos los 1 de enero.' },
      { t: 'nuevo', texto: 'Logros ocultos: no se ve su nombre ni qué hay que hacer hasta desbloquearlos (SixSeven y Yo también te quiero).' },
      { t: 'nuevo', texto: 'Aviso de logro desbloqueado estilo trofeo: baja desde arriba, muestra el nombre y la descripción y suena como una notificación.' },
      { t: 'nuevo', texto: 'En cada perfil: la racha de días seguidos entrando (arriba a la derecha, a la altura del nombre) y un contenedor con la barra de logros "X de N" que lleva a la pantalla de Logros.' },
      { t: 'mejora', texto: 'Estadísticas: la lista de logros se movió a la pantalla Logros (queda un botón "Ver mis logros").' },
    ],
  },
  {
    // [v3.4.1] Entrada nueva: animaciones fluidas en todo lo de la 3.4, cumpleaños del calendario y arreglos.
    version: '3.4.1', fecha: '2026-11-29', titulo: 'Animaciones fluidas y cumpleaños del calendario',
    resumen: 'Animaciones suaves en todo lo nuevo, animación blanca/gris para los cumpleaños del calendario y arreglos de errores en celular y PC.',
    items: [
      { t: 'nuevo', texto: 'Los días con la etiqueta "Cumpleaños" del calendario también muestran la animación (en tonos blancos y grises) con el texto "Hoy es: [nombre del día]". Una vez por día; si es el cumple de M o xB se muestra el suyo.' },
      { t: 'mejora', texto: 'Animaciones fluidas en lo nuevo: banner, accesos rápidos, Un día como hoy, Estadísticas (números que suben y barras que crecen), Álbum (fotos que aparecen), ideas (entrada, tildado, salida y sorteo con confeti) y alfiler de fijar con reordenado suave.' },
      { t: 'mejora', texto: 'Todas respetan Ajustes → Animaciones (Completas / Reducidas / Ninguna).' },
      { t: 'arreglo', texto: 'Estadísticas: al cambiar de período mientras cargaba podía quedar mostrando el anterior.' },
      { t: 'arreglo', texto: 'Álbum: las fotos de perfil ahora aparecen sin tener que reabrirlo. Ideas: ya no se repite la animación en cada actualización y el tildado siempre afecta a la idea correcta.' },
      { t: 'arreglo', texto: 'Si la app queda abierta pasada la medianoche, el banner y los cumpleaños se actualizan solos.' },
    ],
  },
  {
    version: '3.4.0', fecha: '2026-11-29', titulo: 'Cumpleaños, estadísticas, álbum e ideas',
    resumen: 'Animación de cumpleaños, banner de días importantes, Estadísticas, Álbum de fotos, ¿Qué hacemos hoy?, publicaciones fijadas y arreglos en el celular.',
    items: [
      { t: 'nuevo', texto: 'Animación de cumpleaños: la torta aparece en el medio con el fondo brillando del color de quien cumple (M el 18 de febrero, xB el 10 de diciembre). Se muestra una vez por día, sin sonido, y se cierra sola o al tocarla.' },
      { t: 'nuevo', texto: 'Banner de días importantes arriba del muro: las fechas de hoy y, más chicas, las de mañana. Tocarlo abre ese día en el calendario; la X lo cierra hasta mañana.' },
      { t: 'nuevo', texto: 'Estadísticas: corazones, publicaciones, comentarios, ediciones y compartidas, uso de la app (veces que entró, promedio por día, quién pasa más tiempo), récords y logros, con barras enfrentadas (M azul arriba, xB rojo abajo), selector Semana / Mes / Año / Todo y los días desde que empezaron a hablar y desde que son pareja.' },
      { t: 'nuevo', texto: 'Álbum de fotos: todas las fotos del muro y de los perfiles juntas, por mes, con filtro por persona.' },
      { t: 'nuevo', texto: '¿Qué hacemos hoy?: lista de ideas compartida y botón para sortear una.' },
      { t: 'nuevo', texto: 'Un día como hoy: recuerdos de publicaciones de hace meses o años y aviso cuando se cumplen meses (días 3 y 27).' },
      { t: 'nuevo', texto: 'Fijar publicaciones: el alfiler de cada publicación la deja arriba del muro para los dos (hasta 3 fijadas).' },
      { t: 'mejora', texto: 'El botón "atrás" del celular ahora vuelve al muro desde el Calendario, los Perfiles y las pantallas nuevas, en vez de salirse de la página.' },
      { t: 'arreglo', texto: 'Al tocar una fecha en la pestaña "Fechas" del calendario ahora se abre su información (en el celular la página se ensanchaba y la ventana quedaba fuera de la pantalla).' },
      { t: 'arreglo', texto: 'Corregidos los desbordes laterales que se veían en el celular.' },
    ],
  },
  {
    version: '3.3.0', fecha: '2026-11-29', titulo: 'Publicaciones que los 2 pueden editar',
    resumen: 'Al publicar hay un interruptor para que la otra persona también pueda editar la publicación.',
    items: [
      { t: 'nuevo', texto: 'Al crear una publicación hay un interruptor en el centro ("Los 2 pueden editar"), apagado por defecto. Si lo activas, la otra persona también puede editarla después; las publicaciones compartidas llevan un iconito de grupo.' },
      { t: 'mejora', texto: 'En el formulario, Cancelar quedó fijo a la izquierda, el interruptor en el medio y Publicar a la derecha.' },
      { t: 'mejora', texto: 'Solo quien subió la publicación puede activar o desactivar el interruptor y borrarla.' },
    ],
  },
  {
    version: '3.2.1', fecha: '2026-11-28', titulo: 'Arreglos',
    resumen: 'Cerrar "Agregar fecha" ya no cierra la página y se corrigieron otros errores.',
    items: [
      { t: 'arreglo', texto: 'Al cerrar el menú para agregar una fecha al calendario ya no se cierra la página.' },
      { t: 'arreglo', texto: 'Las casillas que estaban esperando sus 10 segundos ya no se pierden si cierras sesión justo después de marcarlas.' },
      { t: 'arreglo', texto: 'El servidor ya no da error cuando recibe datos vacíos o inválidos.' },
    ],
  },
  {
    version: '3.2.0', fecha: '2026-11-27', titulo: 'Editor visual y notificaciones como en WhatsApp',
    resumen: 'Las tablas y el texto con formato se ven dibujados mientras escribes, los avisos aparecen flotando y las casillas ya no mandan notificaciones por accidente.',
    items: [
      { t: 'nuevo', texto: 'Editor visual: el texto se ve ya con su formato (sin símbolos) y solo el párrafo que tocas muestra las marcas. Las tablas se dibujan y se editan celda por celda, con botones para agregar o quitar filas y columnas.' },
      { t: 'nuevo', texto: 'Avisos flotantes dentro de la app: una tarjeta arriba con la foto, el tipo de aviso y el mensaje en máximo 2 renglones; se descarta deslizándola hacia un lado y al tocarla te lleva a lo nuevo.' },
      { t: 'nuevo', texto: 'Las notificaciones del celular se juntan en una sola, como en WhatsApp, en vez de ocupar un lugar cada una.' },
      { t: 'mejora', texto: 'Las casillas de las listas esperan 10 segundos sin cambios y solo envían lo que de verdad cambió: marcar y desmarcar por accidente ya no llena de notificaciones a la otra persona.' },
      { t: 'mejora', texto: 'El resaltador usa el color de quien escribió el texto (azul para Mely, rojo para Bruu) en lugar de amarillo.' },
      { t: 'mejora', texto: 'Al abrir una publicación nueva el cursor queda en el título, en vez de seleccionar el texto.' },
      { t: 'mejora', texto: 'La ventanita que aparece al mantener apretado un día en un plan ahora se puede tocar y abre el detalle completo del día, con su descripción.' },
      { t: 'mejora', texto: 'El tono de las notificaciones suena a la mitad del volumen.' },
      { t: 'arreglo', texto: 'Las líneas y los puntos del calendario ya quedan bien alineados con sus días.' },
    ],
  },
  {
    version: '3.1.0', fecha: '2026-11-27', titulo: 'Animaciones, sonidos y un calendario más completo',
    resumen: 'Todas las fechas importantes cargadas, líneas con flecha entre los días unidos, animaciones con nivel ajustable, sonidos y cerrar sesión en Ajustes.',
    items: [
      { t: 'nuevo', texto: 'Ajustes: botón de Cerrar sesión, selector de animaciones (Completas / Reducidas / Ninguna) y un interruptor de sonidos.' },
      { t: 'nuevo', texto: 'Suena el tono de inicio de sesión justo cuando se ilumina tu foto, y las notificaciones nuevas dentro de la app tienen su tono.' },
      { t: 'nuevo', texto: 'Animaciones nuevas en el calendario (días en cascada, el mes se desliza al cambiar, líneas que se dibujan), en Ajustes, Novedades y notificaciones.' },
      { t: 'nuevo', texto: 'Se agregaron todas las fechas importantes del calendario original: cumpleaños, aniversarios, fechas de pareja y más feriados.' },
      { t: 'mejora', texto: 'Los días unidos (planes y fechas de varios días como la Semana de la Dulzura) se unen con una línea del color de esos días; si el siguiente cae en otra semana, el calendario deja un espacio y una flecha baja hasta él.' },
      { t: 'mejora', texto: 'Las casillas sin marcar ahora tienen el fondo transparente.' },
      { t: 'arreglo', texto: 'La barra de formato flotante se puede deslizar con el dedo y sus botones funcionan en el celular.' },
      { t: 'arreglo', texto: 'Las negritas de las descripciones de las fechas ya no muestran los asteriscos dobles (**).' },
    ],
  },
  {
    version: '3.0.0', fecha: '2026-11-27', titulo: 'El calendario de amor y un editor nuevo',
    resumen: 'Calendario de amor con avisos, editor con formato en vivo, editor de imágenes, listas con responsables y mucho más.',
    items: [
      { t: 'nuevo', texto: 'Calendario de amor: botón nuevo en la barra superior con el mes, la lista de fechas, buscador, categorías, feriados y detalle de cada fecha.' },
      { t: 'nuevo', texto: 'Avisos del calendario: "Faltan 3 días para…", "Faltan 2 días…", "¡MAÑANA es el gran día de…!" y "¡HOY es…!" llegan a los dos por notificación.' },
      { t: 'nuevo', texto: 'Cada día de un plan aparece solo en el calendario, unido con una línea a los demás días del mismo plan, y cambia o desaparece con el plan.' },
      { t: 'nuevo', texto: 'Al elegir los días de un plan se ven en color las fechas importantes que ya tienen; manteniendo apretado un día se abre una ventanita con el detalle.' },
      { t: 'nuevo', texto: 'Formato en vivo como en WhatsApp: al escribir *así* se ve en negrita al instante y las marcas quedan en gris. Los cuadros de texto crecen solos.' },
      { t: 'nuevo', texto: 'Barra de formato completa: títulos, negrita, cursiva, tachado, subrayado, resaltado, código, cita, listas, link, línea separadora, tabla y nota al pie.' },
      { t: 'nuevo', texto: 'Editor de imágenes: recortar, dibujar y poner texto antes de agregar una foto.' },
      { t: 'nuevo', texto: 'Listas con responsable por elemento y casillas del color de quien las completó.' },
      { t: 'nuevo', texto: 'Estado "Expirado" (gris oscuro): planes ya pasados, fechas de una sola vez y listas o encuestas con fecha límite. Las encuestas vencidas no se pueden votar.' },
      { t: 'nuevo', texto: 'Perfiles: las entradas se acomodan solas para coincidir con las del otro perfil y se pueden reordenar arrastrando desde el borde derecho.' },
      { t: 'nuevo', texto: 'Ajustes: este menú reemplaza al botón del tema, que ahora es un interruptor. Acá también ves las novedades.' },
      { t: 'nuevo', texto: 'Las notificaciones del celular tienen un ícono según su tipo (por ejemplo, un corazón del color de quien lo dio).' },
      { t: 'mejora', texto: 'Las animaciones ahora se ven también en la computadora y las ventanas se adaptan a pantallas grandes.' },
      { t: 'mejora', texto: 'En el celular la barra de formato queda pegada arriba del teclado.' },
      { t: 'mejora', texto: 'Si cierras una ventana con cambios sin guardar (X, Cancelar, tocar afuera, Esc o "atrás") te pregunta antes de perderlos.' },
      { t: 'mejora', texto: 'En los formularios de creación el título va primero y después el ícono.' },
    ],
  },
  {
    version: '2.10.1', fecha: '2026-11-23', titulo: 'Likes más lindos',
    resumen: 'Arreglos en la animación del corazón y en la aparición de las entradas de perfil.',
    items: [
      { t: 'arreglo', texto: 'La animación de Like (corazoncitos que vuelan) ya no se ve cortada.' },
      { t: 'mejora', texto: 'Las entradas del perfil aparecen más fluidas y una por una.' },
    ],
  },
  {
    version: '2.10.0', fecha: '2026-11-22', titulo: 'Perfil estilo Steam',
    resumen: 'El perfil se ve solo, con selector de cartas y animaciones.',
    items: [
      { t: 'nuevo', texto: 'Perfil estilo Steam: solo se ve el perfil y la campanita pasa a "volver al muro".' },
      { t: 'nuevo', texto: 'Animación de Like con corazoncitos; M siempre aparece a la derecha de xB.' },
      { t: 'mejora', texto: 'Selector de perfiles con las cartas y más íconos disponibles.' },
    ],
  },
  {
    version: '2.9.0', fecha: '2026-11-20', titulo: 'Hilos de comentarios',
    resumen: 'Respuestas a comentarios y barras de formato debajo del campo.',
    items: [
      { t: 'nuevo', texto: 'Se puede responder a un comentario (hilos).' },
      { t: 'mejora', texto: 'La barra de formato va debajo del cuadro de texto y las entradas de perfil muestran un círculo de carga.' },
    ],
  },
  {
    version: '2.8.0', fecha: '2026-11-18', titulo: 'Perfiles',
    resumen: 'Perfiles con frase, entradas con ícono, texto con formato e imágenes.',
    items: [
      { t: 'nuevo', texto: 'Pestaña Perfiles: frase, entradas con ícono, título, texto con formato e imágenes. Cerrar sesión pasó al perfil propio.' },
      { t: 'arreglo', texto: 'El tachado de las listas se ve bien en varias líneas.' },
    ],
  },
  {
    version: '2.7.0', fecha: '2026-11-15', titulo: 'Todo al instante',
    resumen: 'Cambios instantáneos, lista completada en verde y escena de inicio de sesión.',
    items: [
      { t: 'nuevo', texto: 'Todo se actualiza al instante; si el servidor falla se deshace y avisa.' },
      { t: 'nuevo', texto: 'Lista completada en verde, descripción en listas y encuestas, y escena de inicio de sesión.' },
      { t: 'mejora', texto: 'Formato de texto en todos los campos y animaciones más fluidas.' },
    ],
  },
  {
    version: '2.5.0', fecha: '2026-11-10', titulo: 'Notificaciones',
    resumen: 'Campanita y avisos del celular.',
    items: [
      { t: 'nuevo', texto: 'Notificaciones: campanita dentro de la app y avisos del celular cuando la otra persona hace algo.' },
    ],
  },
  {
    version: '2.3.0', fecha: '2026-11-05', titulo: 'Planes',
    resumen: 'Nuevo tipo de publicación "plan".',
    items: [
      { t: 'nuevo', texto: 'Tipo "plan" con días posibles, ideales, descartados y un día seguro, hora y lugar.' },
    ],
  },
];
export const ULTIMA = NOVEDADES[0];
