# El salón, el malecón y su gente · Implementación

**Status:** in progress · **Actualizado:** 2026-12-30 · [Diseño](design.md)

## Dónde está cada cosa

| Qué | Archivo |
| --- | --- |
| Salón, barra divisoria, almacén, restos de abandono | `tools/blender/cafe_build.py` → `models/cafe.glb`, `models/cafe_lightmaps/` |
| Terraza, barranco, costa, mar, ciudad, cartel | `tools/blender/vista_build.py` → `models/vista.glb`, `models/vista_lightmaps/` |
| El cuerpo de toda la gente | `tools/blender/people_build.py` → `models/person.glb` |
| Utilidades de Blender (materiales, horneado, exportar) | `tools/blender/lib.py` |
| Vestir y mover a una persona | `kitchen/idle/people.js` |
| Clientes, mozos, barista, lo que dicen | `kitchen/idle/customers.js` |
| Reparto, películas, fotos, televisor, despejar | `kitchen/idle/world.js` |
| La planta del rival, su humo y la mancha en el mar | `kitchen/idle/shore.js` (hecha en código, sin Blender) |
| La playa, el mar, los botes, el barranco y la pista | `kitchen/fx/coast-life.js`, que reúne `beach.js`, `shorewater.js` y `cliff.js` (en código, sin Blender) |
| La forma de la costa, las piezas y su luz; la gente vista de lejos | `kitchen/fx/coast.js`, `kitchen/fx/crowd.js` |
| La ventana que se abre y su película | `kitchen/idle/world.js` (`setWindow`, `FILMS.window`), hojas `Cafe_Window_Leaf_0/1` de `cafe.glb`. `fx/salon.js` quita el fondo opaco `Cafe_Window_Back` al cargar |
| Los habituales: dónde se sientan y qué dicen | `kitchen/idle/world.js` (`runRegulars`), `story.js` (`REGULARS`), `cafe.js` (`talkTo`, `SEA_MID`, `SEA_CLEAN`), `people.js` (`LOOKS.lucho`, `LOOKS.carmen`, `LOOKS.ines`, `LOOKS.ofelia`) |
| Las conversaciones por cuota de mercado (D-048) | `story.js` (`REGULARS.*.talks`), `config.js` (`TALKS`, `REP.talk`), `cafe.js` (`talkTo`, `toldOn`: una por día, sin guardar), `economy.js` (`heard`). Rosa no es de `world.js`: `customers.js` da dónde está (`baristaAt`) y `world.js` › `ahead` la ofrece para hablar. Quién se sienta de madrugada o con el lote: `world.js` (`REGULARS`, campo `when`; `comes`) |
| Palanca y teclas táctiles | `kitchen.html` (`.pad`), `kitchen/game.js` (`pad`, `push`), `styles.css` (`.is-touch`) |
| Textos de las escenas | `kitchen/idle/story.js` (`SCENES.opening`, `SCENES.envoy`, `BETO_HELLO`, `GOSSIP`) |
| Cuándo empieza cada escena, qué se guarda | `kitchen/idle/cafe.js` (`film`, `talkTo`, `tidy`) |
| Sentarse, hablar, despejar con E; borde blanco; pasos solos | `kitchen/game.js` |
| La gente de la torre | `tower/people.js` |

## La costa con vida

- `render.js` la monta con la vista lejana (`mountExtra`), la mueve en `updateVista` y la quita del dibujo cuando la cámara da la espalda al mar.
- `coast.js` repite las fórmulas de la costa de `vista_build.py` (`ground`, `head`). Si cambian allá, cambian aquí: la prueba `coast.mjs` avisa si alguien queda en el aire.
- Cada cosa repetida es una sola malla con instancias (`pool` en `crowd.js`): unas mil personas, 60 dibujos y unos 385 mil triángulos en el nivel alto. `stay` dice quién se va primero al vaciarse la playa y `rank` quién sobra en un nivel bajo.
- La luz de la tarde se calcula en los vértices, sin luces de la escena. `hours.js` la oscurece después, así que lo que brilla de noche lleva un color más alto.
- Los carros quietos de `vista.glb` y su primera franja de espuma se ocultan al cargar.
- `tools/kitchen-tests/coast.html` abre solo la costa en un par de segundos, para mirarla mientras se cambia.

## Ajustes al cargar la escena

- `kitchen/fx/salon.js` conserva los nombres de los asientos que siguen en uso. Ajusta sus triángulos, puntos de asiento y obstáculos antes de construir las rutas. La geometría horneada original sigue en `cafe.glb`. Si se vuelve a exportar, hay que revisar las alturas y coordenadas con las [pruebas del salón](testing.md).
- El escritorio, los sacos, las cajas y sus obstáculos se colocan en `tools/blender/cafe_build.py`. El almacén usa su propio mapa de luz de 1024 × 1024. La tela con el grano de café se comparte entre los 35 sacos. La marca `anc_beto` indica la posición de su taburete, que no se reserva para clientes. Los objetos sueltos descansan sobre las superficies del mobiliario y las cajas de paso se usan para caminar.
- `storeroom.js` monta la corredera del almacén. `pocket-doors.js` usa la anchura expuesta de cada hoja para la imagen, el paso del jugador y la colisión de objetos. Las medias puertas de cocina se empujan. Las contraventanas giran con sus bisagras.
- `cleanup.js` prepara cajas, periódicos y restos. `idle/world.js` conserva los identificadores guardados y comunica las pilas y fundas al jugador, los clientes y los mozos. Al recoger las pilas se desactivan sus colisiones en Rapier. Las fundas añaden un margen de 12 cm para la tela, además de los 20 cm del cuerpo. Al cargar una partida se restauran estos obstáculos antes de repartir los asientos.
- `buenavista-facade.js`, `terrace-roof.js` y `buenavista-mural.js` separan el acceso central, los vidrios fijos y la ventana lateral. La visita `?visita=mural` mueve la única pieza a los sofás y acorta la lámpara sobre la mesa baja.
- `idle/people.js` conserva las articulaciones de cada cliente y agrupa las mallas repetidas a partir de cuatro clientes. `idle/customers.js` espacia las llegadas en la puerta, reutiliza cinco geometrías para la vajilla, mantiene separados los movimientos de taza y plato y libera los materiales de cada persona al salir.
- `looks.js` da al parqué un acabado satinado. En `fx/daylight.js` la integración de luz se limita a la parte del rayo que atraviesa el haz. En calidad baja, `fx/look.js` reconstruye las normales desde la profundidad de la escena.

## Los modelos

Se construyen con Blender como módulo de Python (`bpy`). Unidades en metros, Z arriba; en el juego `z = -y`.

- Los materiales que ya existen en `kitchen.glb` se toman de ahí por nombre: así el salón es la cocina. Los nuevos llevan su color o su textura dentro del archivo.
- La luz se hornea con Cycles (directa e indirecta) a un atlas por zona; `render.js` la aplica como en la cocina.
- Nombres que el juego entiende: `col_*` (cajas que cortan el paso, no se dibujan), `walk_*` (rectángulos por donde se camina), `seat_*` (asientos, con hacia dónde miran), `anc_*` (puntos: puertas, el pase, Beto), `Cafe_Mess_<n>_*` (lo que se despeja).

Para rehacerlos:

```bash
python tools/blender/cafe_build.py --lm 2048 --samples 96
```

```bash
python tools/blender/vista_build.py --lm 2048 --samples 64
```

## La partida

Nada cambia de versión. Lo despejado se guarda entre las escenas vistas, como `tidy:<nombre>`; el saludo de Beto como `beto:hello`; el enviado como `envoy`.

## Rendimiento

- La vista lejana (`vista.glb`: terraza, barranco, mar, ciudad) se carga con el juego ya en marcha (`render.js › loadLater`): se monta oculta, recibe su luz, compila sus sombreadores y recién entonces se muestra. En una partida nueva se carga todo de una vez, porque la película de apertura empieza afuera.
- La gente no entra en el mapa de sombras: una sola persona caminando hacía redibujar las sombras de toda la cocina en cada cuadro. Llevan un disco oscuro a los pies (`people.js › blobMaterial`).
- El rayo de la mira se prueba solo contra las mallas al alcance de la mano (`game.js › within`), no contra toda la escena.
- `node tools/kitchen-tests/perf.mjs` da las llamadas de dibujo y los triángulos de un cuadro desde cinco lugares. `scene-perf.mjs` [compara series completas](testing.md#comparar-el-rendimiento) con carga controlada.
- El exterior lejano no proyecta ni recibe sombras y el cielo es el fondo de la escena.
- El hollín y el fuego solo miran la cocina (`fx/burn.js` salta lo que viene de `cafe.glb` y `vista.glb`).
- Las fotos de las charlas se toman una vez por cara y se guardan en memoria.
