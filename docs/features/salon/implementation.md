# El salón, el malecón y su gente · Implementación

**Status:** in progress · **Actualizado:** 2026-12-27 · [Diseño](design.md)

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
| La ventana que se abre y su película | `kitchen/idle/world.js` (`setWindow`, `FILMS.window`), piezas sueltas `Cafe_Window_Leaf_0/1` y `Cafe_Window_Back` en `cafe.glb` |
| Los habituales: dónde se sientan y qué dicen | `kitchen/idle/world.js` (`runRegulars`), `story.js` (`REGULARS`), `cafe.js` (`talkTo`, `SEA_MID`, `SEA_CLEAN`), `people.js` (`LOOKS.lucho`, `LOOKS.carmen`) |
| Palanca y teclas táctiles | `kitchen.html` (`.pad`), `kitchen/game.js` (`pad`, `push`), `styles.css` (`.is-touch`) |
| Textos de las escenas | `kitchen/idle/story.js` (`SCENES.opening`, `SCENES.envoy`, `BETO_HELLO`, `GOSSIP`) |
| Cuándo empieza cada escena, qué se guarda | `kitchen/idle/cafe.js` (`film`, `talkTo`, `tidy`) |
| Sentarse, hablar, despejar con E; borde blanco; pasos solos | `kitchen/game.js` |
| La gente de la torre | `tower/people.js` |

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
- Para medir: `node tools/kitchen-tests/perf.mjs` da las llamadas de dibujo y los triángulos de un cuadro desde cinco lugares.

- El exterior lejano no proyecta ni recibe sombras y el cielo es el fondo de la escena.
- El hollín y el fuego solo miran la cocina (`fx/burn.js` salta lo que viene de `cafe.glb` y `vista.glb`).
- Las fotos de las charlas se toman una vez por cara y se guardan en memoria.
