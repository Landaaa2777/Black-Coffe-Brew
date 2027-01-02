# Arquitectura

**Actualizado:** 2026-12-22 · [GDD](GDD.md)

Solo lo que comparten varias funciones del juego de cafetería. La cocina 3D (render, física, sonido) está descrita en el README.

## Módulos
| Archivo | Papel |
|---|---|
| `kitchen/idle/config.js` | Todos los números de la economía ([D-003](GDD.md#decisiones)), y el árbol de mejoras (`TECH`) |
| `kitchen/idle/story.js` | Los textos de la [historia](../historia.md), por empresa: noticias, entrada de la torre, notas de piso y final; y las escenas (`SCENES`): la apertura, las llamadas de Brandt, los consejos de Don Anselmo en la primera compra de cada tipo (`advice`) y el habitual que da cara a cada empresa (`faces`); lo que se oye en la torre (`TOWER`): megafonía, voz grabada y Beto; y lo que Beto explica de cada sabotaje (`BETO_SAYS`). Lo leen `cafe.js` y `tower/game.js` |
| `kitchen/idle/economy.js` | Las reglas como funciones puras sobre un objeto de estado: sin DOM, sin three.js, sin reloj |
| `kitchen/idle/dialogue.js` | Las escenas en 2D sobre la cocina: retrato, nombre y una línea escrita letra a letra, con respuestas a elegir. `play(escena)` devuelve qué se respondió. La inicia `cafe.js` (`tell`) |
| `kitchen/idle/portraits.js` | Los retratos de las escenas como SVG, con tres caras cada uno y lo que Brandt se pone para pasar por otro |
| `kitchen/idle/save.js` | El estado como texto JSON con versión; `encode`/`decode` puros, `store`/`restore` en `localStorage`, `exportText`/`importText` para llevarlo como texto |
| `kitchen/idle/cafe.js` | La pantalla (caja, riel, tienda), el reloj de las estaciones y el enlace con la cocina |
| `kitchen/idle/stations.js` | Las estaciones en 3D: copias de las herramientas en la encimera y en las repisas, y su vapor; solo decorado |
| `kitchen/idle/till.js` | La caja registradora de la isla: abre la tienda con un clic; su cajón y sus monedas al cobrar. Modelo: `models/src/till.sculta` → `models/till.glb` |
| `kitchen/fx/look.js` | La imagen de la cocina (`KitchenLookPass`) y su lente sola (`LensPass`), que usa la torre |
| `kitchen/looks.js` | Las doce capas sobre el salón y su gente: lo que se añade a los materiales (`dress`) y las pasadas de niebla, profundidad de campo, resplandor y curva; `set(n)` deja las capas hasta `n` |
| `kitchen/game.js` | La cocina; llama a `cafe.begin`, `cafe.mistake`, `cafe.served`, `cafe.next`, `cafe.hasRig`, `cafe.stations`, `cafe.shop`; recibe `paid` y `spent` para la caja y el sonido |
| `kitchen/idle/customers.js` | Los clientes del salón (entran, se sientan, piden, toman y se van), los mozos, el barista y lo que comentan. Caminos por una rejilla del suelo libre |
| `kitchen/idle/people.js` | El cuerpo de toda la gente (`models/person.glb`): vestirlo y moverlo |
| `kitchen/idle/world.js` | El reparto con nombre (Beto, Don Anselmo, el enviado), las películas (la llegada por la calle, el cierre del día), las fotos de las charlas, el televisor, lo que se despeja del salón, el tablero de luz, la caja de herramientas y la media puerta de la cocina |
| `kitchen/fx/deeper.js` | La cocina más honda que su modelo: al cargar corre los muebles `BACK` metros hacia atrás y alarga piso, techo y paredes. Todo lo que tiene su sitio escrito en la cocina le suma `BACK` |
| `kitchen/fx/hours.js` | La hora del día sobre la luz horneada: el cielo (un cubo pintado por un shader, con sol, luna y estrellas), un pase de pantalla completa que oscurece lo que está fuera del edificio según la profundidad de cada píxel, y los faroles con el brillo del aire a su alrededor. Apagado, y sin costo, mientras es la tarde |
| `kitchen/fx/sea.js` | El mar de la vista lejana: oleaje por píxel sobre la lámina plana, cielo reflejado y destellos del sol y de la luna. `hours.js` le da el sol, la luna y el cielo de cada hora |
| `tools/blender/*.py` | Construyen `models/cafe.glb`, `models/vista.glb` y `models/person.glb` y hornean su luz. `street.py` hace la calle de atrás (locales, plaza, carros, faroles) dentro de `vista_build.py`, que hornea tres atlas: `LM_Terrace`, `LM_Street` y `LM_Vista`. Se corren con Blender 5.3 (`blender --background --python tools/blender/vista_build.py`; `cafe_build.py -- --lm 2048`); Blender necesita Pillow en su carpeta de módulos. `--preview archivo.png --views a,b` saca vistas sin hornear |
| `tower/people.js` | La gente de la torre, con el mismo cuerpo |
| `kitchen/idle/upgrades.js` | Las mejoras compradas, a la vista en la cocina. Modelo: `models/src/upgrades.sculta` → `models/upgrades.glb`, un nodo por mejora |
| `kitchen/idle/machines.js` | La cafetera comprada, a la vista sobre el murete de la barra. Modelo: `models/src/machines.sculta` → `models/machines.glb` (con `--scene`), un nodo por modelo de `MACHINES` |
| `kitchen/fx/dirt.js` | Lo que el día deja en el salón: café, migas, pisadas, vasos, arena y mesas usadas, en diez sitios. Solo la imagen; qué está sucio lo cuenta `economy.js` |
| `kitchen/fx/coast-life.js` | Lo que vive en la vista lejana: la playa (`beach.js`), el agua, los botes, el muelle y las aves (`shorewater.js`), el barranco y la pista (`cliff.js`). `coast.js` tiene la forma de la costa, el constructor de piezas y su luz; `crowd.js`, la gente vista de lejos y las mallas con instancias |
| `kitchen/idle/upstairs.js`, `kitchen/fx/deck-sets.js` | El segundo piso: las seis mesas, doce sillas y seis sombrillas del mirador, abiertas o atadas según `cafe.upstairs()`. `deck-sets.js` dice dónde va cada una y qué sombra da la lona; quién se sienta lo decide `customers.js`. Modelo: `models/src/upstairs.sculta` → `models/upstairs.glb`, un nodo por pieza |
| `kitchen/idle/radio.js` | La radio de la cocina, sobre la barra de preparación de la derecha: se enciende y tiembla mientras `cafe.onAir()` es cierto (una noticia o un anuncio del rival, `config.js › RADIO`). Modelo: `models/src/radio.sculta` → `models/radio.glb` (con `--scene`), nodos `radio` y `lamp` |
| `kitchen/fx/rooms.js` | Las habitaciones hechas de cajas: paredes, marcos, ventanas y muebles en una sola malla con la luz en los vértices. Lo comparten la vivienda junto a la cafetería (`residence.js`) y el depa del dueño (`apartment.js`) |
| `kitchen/fx/old-job.js` | La cafetería donde trabajaba el dueño, decorado del recuerdo de la primera película (`world.js › wake`): antes y después de MegaBrew (`taken`), y el sobre de la liquidación (`buildEnvelope`). Todo son cajas de `rooms.js`; los letreros y el sobre se dibujan en un lienzo |
| `kitchen/fx/old-car.js` | El carro viejo del dueño, separado de los demás carros de la calle (`vista.glb`) para esconderlo mientras todavía lo maneja (`world.js › drive`) |
| `kitchen/fx/apartment.js` | El depa del dueño, de madrugada y de mañana (`hour`), decorado de la primera película (`world.js › wake`): dormitorio, baño y sala. Modelo de los muebles, el edredón y las puertas: `models/src/apartment.sculta` → `models/apartment.glb` (con `--scene`), un nodo por pieza |
| `tower.html`, `tower/game.js` | La torre: una página y una escena propias; comparte con la cocina el guardado, `economy.js`, los textos de `story.js` y los retratos de `portraits.js` |
| `tower/config.js` | Los números de la pelea de la torre |
| `tower/sound.js` | El sonido de la torre, sintetizado con Web Audio |
| `kitchen/speech.js` | Las voces, en la cocina y en la torre: una grabación por línea e idioma, buscada por su texto en inglés en `kitchen/assets/voice/index.json`. `tools/voice/` las hace; `node tools/voice/lines.mjs` dice cuáles faltan o cambiaron |
| `models/src/tower/*.sculta` → `models/tower/*.glb` | Los modelos de la torre, generados con sculta-3d |
| `index.html`, `menu.css`, `menu.js` | El menú del juego: lee el guardado, sus opciones son las de `kitchen/options.js` y sus objetos son los cuadros de `images/seq/` (`SCENES`) |
| `i18n/i18n.js` | Los idiomas: traduce la página, `I18N.t()` para el código y el selector; ver [Idiomas](#idiomas) |
| `i18n/es.js`, `i18n/pt.js` | Un diccionario por idioma: texto en inglés → traducción |
| `tools/idle-sim.mjs` | Simulador de ritmo; ejecuta `economy.js` |
| `tools/idle-tests.mjs` | Tests de `economy.js` y `save.js` en Node |
| `tools/kitchen-tests/cafe.mjs` | Prueba del ciclo en Chrome sin ventana (servidor en el puerto 5180) |
| `tools/kitchen-tests/cafe-methods.mjs` | Lo mismo para los cuatro métodos, las estaciones en 3D y el tiempo fuera |
| `tools/kitchen-tests/opening.mjs` | El primer día a mano: tablero, limpieza completa, primer pedido con E y la vuelta a la isla |
| `tools/kitchen-tests/cafe-island.mjs` | Los 11 métodos de la isla con máquina pro, las repisas y la nueva cafetería |
| `tools/kitchen-tests/till.mjs` | La caja, los números junto a las monedas, el vapor y el guardado como texto |
| `tools/kitchen-tests/upgrades.mjs` | El árbol de mejoras en la tienda |
| `tools/kitchen-tests/extras.mjs` | Clientes, especial del día, hora punta, logros, mejoras a la vista y la siguiente empresa |
| `tools/kitchen-tests/tower.mjs` | Personal, sucursal y compra del rival en la tienda; la torre hasta el director general |
| `tools/kitchen-tests/guests.mjs` | Clientes más difíciles: cola, condiciones, crítico, infiltrado, paciencia |
| `tools/kitchen-tests/locals.mjs` | Las cafeterías que siguen abiertas: renta, tarjeta, encargada, su sabotaje, guardado |
| `tools/kitchen-tests/reputation.mjs` | Reputación y cafeteras sobre la cocina: nivel, tarjeta, compras, guardado |
| `tools/kitchen-tests/sabotage.mjs` | Sabotajes y logística sobre la cocina: tarjeta, aviso, escena de Beto, respuestas con K, guardado |
| `tools/kitchen-tests/tower-story.mjs` | La historia en la torre: robots apagados, megafonía, gerente general, emboscada del piso 8 y Beto |
| `tools/i18n-tests.mjs` | Comprueba en Node que no falte ni sobre ninguna traducción y que conserven los números |
| `tools/kitchen-tests/languages.mjs` | El cambio de idioma en Chrome: web, selector, 15 recetas y tienda, y que nada se desborde |

## Estado
`{ coins, earned, lifetime, stars, staff, branches, tech: [id], served, feats: [id], daily: { day, streak }, rival: { age, paid, floor, bought, level, perks: [id] }, methods: [{ unlocked, rig, n }] }`, un elemento de `methods` por método, en el orden de `METHOD_ORDER`. Solo `economy.js` lo modifica.

## Guardado
- Clave de `localStorage`: `black-coffee-brew.cafe`. Versión actual: `SAVE_VERSION = 9` (la 8 no tenía el día, la cata ni los granos: `MIGRATIONS[8]` abre en la primera mañana; la 7 no tenía los locales dejados: `MIGRATIONS[7]` los deja vacíos; la 6 no tenía reputación ni cafetera; `MIGRATIONS[6]` da la reputación de los pedidos y pisos ya hechos. la 4 no tenía escenas; `MIGRATIONS[4]` las añade. La 5 no tenía logística ni pruebas; `MIGRATIONS[5]` las añade en cero. Antes: la 1 no tenía personal, sucursales ni rival; `MIGRATIONS[1]` los añade en cero. La 2 no tenía mejoras; `MIGRATIONS[2]` añade el árbol vacío. La 3 no tenía pedidos servidos, logros, especial del día ni empresas sucesivas; `MIGRATIONS[3]` los añade en cero).
- Formato: `{ v, savedAt, coins, earned, lifetime, stars, staff, branches, rival, methods: { <id>: { unlocked, rig, n } } }`. Los métodos van por id, no por posición, para que cambiar el orden no rompa partidas.
- Se guarda cada 10 s, al ocultar la pestaña, al salir y tras cada compra o pedido servido. La torre guarda al despejar cada piso y al ocultar la pestaña, y antes paga el tiempo pasado como tiempo fuera.
- Al cargar, cada número se comprueba (NaN o negativo → 0) y no se aceptan estados imposibles (método desbloqueado tras uno bloqueado, estaciones sin máquina pro, pisos de la torre sin la compra pagada).
- Como texto: `exportText` da `BCB1.` + el guardado en base64, en una línea; `importText` lo lee (también el JSON tal cual) y devuelve `null` si no es un guardado. En la tienda: «Exportar o importar». Al cargar uno se paga el tiempo pasado desde que se escribió, como en cualquier vuelta.
- Versión 5: `scenes`, las escenas ya vistas con lo que se respondió (`{ opening: 0, 'call:0': 1 }`): 0 sin respuesta, 1 o más la respuesta elegida, −1 una llamada que nadie contestó. Un guardado anterior que ya ganó algo da la apertura por vista.
- Cambiar el formato: subir `SAVE_VERSION` y añadir `MIGRATIONS[versión anterior]`. Nunca borrar una migración.

## Reloj
`cafe.js` avanza la economía con un `setInterval` de 250 ms, separado de los fotogramas del 3D. Un salto de más de 5 s entre dos avances (pestaña dormida) cuenta como tiempo fuera, igual que el tiempo con la página cerrada.

## Idiomas
- Inglés (la fuente), español neutro y portugués de Brasil. Lo comparten la web y el juego.
- El texto en inglés es la clave: se queda en el HTML y en el código. Un texto sin traducción se ve en inglés.
- En el código: `t('For {name} choose {n} · {grade}.', { name, n, grade })`. Una palabra con dos traducciones lleva contexto en el HTML: `data-i18n="verb"` busca `verb|Grind`.
- La lógica nunca compara textos visibles: usa la clave del método (`pourover`) o el id del paso.
- La elección se guarda en `localStorage`, clave `black-coffee-brew.lang`; sin elección, manda el idioma del navegador.
- Al cambiar de idioma, `I18N.onChange` avisa a `menu.js` y a `game.js`, que reescriben sus textos sin reiniciar la preparación.
- Añadir un idioma: un diccionario nuevo en `i18n/`, su `<script>` en las tres páginas y su entrada en `LANGS` y `LOCALES`.
- Al cambiar o añadir un texto, ejecutar `node tools/i18n-tests.mjs`.

## Depuración
Solo en desarrollo (Vite): `document.querySelector('[data-kitchen]').cafeDebug` (`state()`, `give(monedas)`, `edit(fn)`, `buy(tipo, id)`, `rate()`, `save()`, `erase()`, `tell('opening' o número de llamada)`, `talk.peek()`). En la torre: `document.querySelector('[data-tower]').towerDebug`, y `tower.html?floor=7` para abrir un piso sin guardar.

Las pruebas de navegador apagan las escenas (`keep-mouse.mjs` pone `black-coffee-brew.scenes = off` en `localStorage`) para que ninguna empiece sola; `tools/kitchen-tests/dialogue.mjs` las enciende y las recorre (29 comprobaciones).
