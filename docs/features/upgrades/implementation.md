# Árbol de mejoras: implementación

**Actualizado:** 2026-12-29 · [Diseño](design.md) · [Pruebas](testing.md)

## Enfoque
El árbol es una lista plana, `TECH`, en la que cada mejora nombra la que necesita y lo que da (`gives`: un tipo y un factor). `economy.js` no guarda efectos: cada fórmula pregunta `tech(s, tipo)`, que multiplica los factores de las mejoras compradas de ese tipo y da 1 si no hay ninguna. Así una mejora nueva es una línea de `TECH`. El estado solo lleva los ids comprados (`state.tech`). `cafe.js` dibuja el árbol recorriendo `needs`, en una tarjeta aparte de la tienda, y `upgrades.js` muestra en la cocina un modelo por cada id comprado. Módulos, reloj y guardado: [Arquitectura](../../ARCHITECTURE.md).

## Mapa del código
| Archivo | Papel en esta función |
|---|---|
| `kitchen/idle/config.js` | `TECH`: id, nombre, `needs`, `price` y `gives` de las nueve |
| `kitchen/idle/economy.js` | `hasTech`, `tech`, `canTech`, `buyTech`. Donde entra cada tipo: `methodRate` (`stations`), `stationCost` (`prices`), `orderPay` (`orders`), `maxTip` (`tips`), `staffBonus` (`staff`), `awayShare` (`away`), `awayHours` (`hours`). `newCafe` empieza con `tech` vacío |
| `kitchen/idle/cafe.js` | `techRow` (la fila «Upgrades» de la tienda), `techNode` y `gives` (cada botón y su texto), la tarjeta `.cafe__lab` y su clic (`E.buyTech`, `bought`, `store`); Esc y B la cierran; `tech()` da los ids a la cocina |
| `kitchen/idle/save.js` | `encode` escribe `tech` en el orden de `TECH`; `decode` descarta la que no existe o no tiene la que necesita; `MIGRATIONS[2]` |
| `kitchen/idle/upgrades.js` | `createUpgrades(k)`: carga `models/upgrades.glb` (un nodo por id), `SPOTS` (dónde va cada una) y `update(dt, owned, open)`, que la hace aparecer al comprarla; `shown`, `loaded`, `place` |
| `kitchen/game.js` | crea las mejoras a la vista en `build()` y las actualiza en `frame()` con `cafe.tech()` y `cafe.open()` |
| `styles.css` | `.cafe__lab`, `.cafe__tree`, `.cafe__node`; por debajo de 40rem de ancho, dos columnas sin líneas |
| `tools/idle-sim.mjs` | `TREE` y `techGain`: el simulador compra las mejoras por lo que tardan en pagarse; `--no-tech` lo desactiva |
| `models/src/upgrades.sculta` | los nueve modelos, hechos con sculta-3d |

## Datos y configuración
- **Constantes:** `TECH[n].price` = el precio de cada mejora; `TECH[n].gives` = lo que da (el factor de la tabla del diseño); `TECH[n].needs` = la que tiene encima. Se combinan con `OFFLINE.efficiency`, `OFFLINE.capHours`, `ORDERS.maxTip`, `ORDERS.incomeFloor` y `STAFF.bonus`, que son de otras funciones.
- **En `kitchen/idle/upgrades.js`:** `SPOTS` (posición y giro de cada modelo), `POP` (lo que tarda en aparecer) y `TOP` (altura de la isla).
- **Persistencia:** `tech`, la lista de ids comprados, desde el guardado versión 3; la versión actual es `SAVE_VERSION` = 9. Se guarda tras cada compra.

## Diferencias con el diseño
- **Casos límite, ingresos en ausencia:** el tope del 100 % (`awayShare`) se aplica sobre `income`, que suma a las estaciones la renta de las cafeterías que se dejaron, no solo sobre las estaciones.

## Historial
- 2026-12-29: documento escrito a partir del código.
