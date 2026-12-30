# Preparación: implementación

**Actualizado:** 2026-12-29 · [Diseño](design.md) · [Pruebas](testing.md)

## Enfoque
Todo el juego de la cocina está en `kitchen/game.js`: una receta es una lista de pasos con `id`, y `step` dice cuál toca. Un clic (o E) sobre la herramienta que da `wanted()` ejecuta el paso; `next()` avanza y, al acabar la lista, llama a `cafe.served()`. Hay tres clases de paso: los que hace el jugador, los `prep` (se encuentran hechos al empezar el pedido, `prepare()`) y los `auto` (se hacen solos cuando les toca, `autoStep()`). La tarjeta solo enumera los primeros. Servir lo lleva `kitchen/pouring.js`, que mide lo que cae en mililitros; las 11 recetas de la isla comparten el laboratorio de `kitchen/fx/brew-lab.js`. Lo que une la cocina con el café (pedidos, máquina pro): [Arquitectura](../../ARCHITECTURE.md) y [Pedidos](../orders/implementation.md).

## Mapa del código
| Archivo | Papel en esta función |
|---|---|
| `kitchen/game.js` | `RECIPES` (las cuatro de la encimera, escritas a mano) y `specialties` (las 11 de la isla, de las que un bucle arma sus pasos); `GRADES` (las 7 posiciones del dial) y `AUTO` (acciones de la isla que se hacen solas) |
| `kitchen/game.js` | `use` (clic o E), `wanted` (la herramienta del paso), `ACTS` y `PARTS` (qué hace cada pieza), `next`, `prepare`, `autoStep`, `recipeFor`, `nextOrder`, `showRecipe` |
| `kitchen/game.js` | `chooseGrade` (dial: lista, teclas 1 a 7, rueda sobre el molino), `focusOn` y `findNext` (Q), `walk`, `pourStep` y `counterPours` (qué se sirve, de dónde, adónde y cuánto) |
| `kitchen/game.js` | Roturas: `USES` (qué necesita cada paso), `lost`, `doomed`, `tellLost`, `gather` (devuelve a su sitio lo movido antes del paso), `reset` y `startOver` (Retroceso) |
| `kitchen/pouring.js` | `createPouring`: el chorro con el botón derecho o R, cuánto sale y cuánto llega a cada recipiente |
| `kitchen/physics.js` | `createPhysics`: coger, lanzar, posar y romper; `propLabel` |
| `kitchen/fx/brew-lab.js` | `createLab`: los kits de la isla y sus acciones (`lab.run`, `lab.pour`, `lab.pieces`) |
| `kitchen/fx/kit.js` | `buildKit`: las piezas de cada kit |
| `kitchen/fx/cooler.js` | `createCooler`: el agua fría y el hielo del refrigerador (`ColdWater`, `CubedIce`) |
| `kitchen/render.js` | `createKitchen`: carga `models/kitchen.glb` y da los nodos que usan los pasos |
| `kitchen/idle/config.js` | `METHOD_ORDER`: los 15 métodos con sus `steps` y `runs` |

## Datos y configuración
- **Constantes de `kitchen/game.js`:** `EYE` = altura de los ojos, `REACH` = alcance, `SPEED` = velocidad al caminar. Fuera de la tabla del diseño: `RUN` (multiplica `SPEED` con Mayús), `JUMP`, `GRAVITY` y `RADIUS` (el cuerpo del jugador).
- **Constantes de `kitchen/pouring.js`:** `KETTLE` (ml de la tetera llena) y `ENOUGH` (parte de la cantidad de la receta con la que el paso se da por hecho al soltar).
- **`METHOD_ORDER` (`kitchen/idle/config.js`):** `steps` = pasos por método, contando los `prep` y los `auto`; `runs` = lo que tarda en ejecutarse la receta. Las cantidades de cada receta (gramos, ml, molienda) van en `RECIPES` y `specialties`.
- **Persistencia:** ninguna. La cocina se monta entera en cada carga; de cada método `kitchen/idle/save.js` guarda solo `unlocked`, `rig` y `n`, que son de [Progresión](../progression/design.md).

## Diferencias con el diseño
- **Regla 1 ([D-008](../../GDD.md#decisiones)):** la tarjeta muestra 4 o 5 pasos por método, no de 5 a 12. Los pasos `prep` (agua caliente, granos en la tolva, vaso bajo el molino, dial, lo que va antes de echar el café en la isla) están hechos al empezar el pedido, y los `auto` (esperas, tapas, tarar la báscula, el émbolo, el dispensador) se hacen solos y van ocultos en la lista. Contando todos siguen siendo de 5 a 12, que es lo que guarda `METHOD_ORDER` y con lo que se calcula el par. Entró en el commit `74cfd1a` (2026-12-27).
- **Regla 2:** lo roto no vuelve cuando un paso lo necesita: el paso se niega y pide reiniciar (`tellLost`). Vuelve entero con `reset`, es decir, con Retroceso, con «Restart the recipe» del menú de pausa o al empezar el siguiente pedido. Lo que solo se movió o se volcó sí vuelve a su sitio antes del paso (`gather`).
- **Regla 3:** el café turco no usa la preparación común: no tiene granos, vaso dosificador ni molino, sino su molinillo de mano (acción `mill`).
- **Regla 4:** el paso del dial sigue siendo `prep` en las 11 recetas de la isla: `recipeFor` lo quita y `prepare` deja puesta la molienda correcta, así que ninguna receta se detiene en el dial y la rama de `chooseGrade` para ese paso no se ejecuta. El error se cuenta en `grind()`: si la posición del dial no es `recipe.grade` y la receta no es libre, llama a `cafe.mistake()` y muestra «For {name} choose {n}».

## Historial
- 2026-12-29: documento escrito a partir del código.
- 2026-12-29: `grind()` cuenta la molienda equivocada.
