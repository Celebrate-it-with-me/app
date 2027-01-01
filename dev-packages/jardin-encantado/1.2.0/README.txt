JARDÍN ENCANTADO · QUINCEAÑERA — 1.2.0
Paquete premium de nivel 1, sin JavaScript. Autor: Quinvite.

DISEÑO
Un jardín al anochecer: flores pintadas a mano (arco, esquinas, guirnalda, coronas),
pétalos, hojas y mariposas sueltas, luciérnagas (solo se ven sobre la paleta Azul noche)
y la foto de la quinceañera como protagonista. Todo lo decorativo es arte ilustrado;
el CSS solo maqueta, pone la tipografía y mueve.

PORTADA (variante "hero")
arch (por defecto)  la foto dentro del arco de enredadera
half                la foto en la mitad superior, fundida con el papel o el cielo, con guirnalda
full                la foto a pantalla completa con degradado y flores en las esquinas
Las tres funcionan sin foto (iniciales). La foto es dinámica (q-cover-photo); no hay foto fija.
El cierre ya no reutiliza la foto de portada: sin foto propia es solo el papel (o el cielo) con el ramo y la guirnalda.

PALETAS
Lila y salvia, Rosa empolvado, Azul noche (cielo nocturno y luciérnagas solo aquí).

12 SECCIONES
cover, itinerary, locations, dress_code, padrinos, gallery, rsvp (variante paper), comments,
tables, suggested_music, music, closing.

NOTAS
- El papel es un grano transparente que tiñe la paleta: las tres texturas de papel
  aprobadas comparten el mismo grano y solo cambian de tono.
- La galería es un carrusel de ventanas en arco (border-radius); el motor no permite
  máscaras por foto en bloques.

CAMBIOS EN LA 1.1.0
- Foto de fondo de la organizadora (opcional, plan de pago, hasta 4 por evento, lo controla la API) en las 5 secciones:
  itinerary, locations, dress_code, padrinos y closing. Sin foto, esas secciones se ven como en la 1.0.0.
- Con foto: velo del color de la paleta (papel en Lila y Rosa, cielo en Azul noche) y el panel de papel pasa a vidrio esmerilado
  (88 % del color de la paleta, desenfoque 14 px), de modo que el texto cumple AA sobre cualquier foto. Parallax suave.
- Cierre: tiene su propia foto de fondo (campo closing_image) y el texto va en una tarjeta de vidrio sobre ella.
- El título de portada por defecto pasa de "Mis XV años" a "Te invito a celebrar" para no repetir "XV" con el nombre del evento
  ("Los XV de ..."). Los eventos ya creados conservan el que tengan.
- Código de vestimenta: el tipo ("Formal") mezcla el primario con la tinta de la paleta (casi igual que antes en Lila y Rosa); en Azul noche era casi negro sobre azul.
- editable.json: grupo "Fotos de fondo" con 5 campos image (plan full); la ayuda de la foto de portada ya no dice que se usa en el cierre.

CAMBIOS EN LA 1.1.1
- Se quita la entrada animada "telón de jardín" de la 1.1.0 (telón, bruma de la foto, nombre escrito, entradas escalonadas de título,
  frase, mariposas y luciérnagas) y sus dos imágenes (curtain-left/right.webp). La portada vuelve a ser la de la 1.0.0: el mismo
  data-reveal en el escenario y la foto, y el mismo movimiento de ambiente (balanceo de mariposas, caída de pétalos, parpadeo de luciérnagas).
- Se conserva todo lo demás de la 1.1.0: fotos de fondo en 5 secciones con vidrio al 88 %, cierre con foto propia, título
  "Te invito a celebrar" y el color del código de vestimenta en Azul noche.

CAMBIOS EN LA 1.2.0
- Apertura en vídeo de la portada ("capullo que florece"): compuerta con el póster a pantalla completa, el título, el nombre y la frase encima,
  "Toca para abrir" / "Abrir sin animación", música desde el mismo toque, destello crema y fundido con la invitación. Requiere motor 2
  (engineMin 2). El paquete no lleva JavaScript: solo data-entrance="video", los roles y manifest.entrance.
- Archivos nuevos: assets/video/opening.mp4 y opening.webm, y assets/img/opening-poster.webp. Con "reducir movimiento" o ahorro de datos
  no se descarga el vídeo: queda un botón simple.
- El vídeo es lila en las tres paletas. Las copias de los tres textos sobre el vídeo usan tinta oscura y halo crema (también en Azul noche);
  en la invitación vuelven a las tintas de la paleta.
- El escenario y la foto ya no usan data-reveal: la entrada del motor decide cuándo se ven.
- Todo lo demás, igual que la 1.1.1.
