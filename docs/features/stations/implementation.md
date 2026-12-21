# Estaciones: implementación

**Actualizado:** 2026-12-17 · [Diseño](design.md) · [Pruebas](testing.md)

## Enfoque
Los ingresos y lo que se ve están separados: `economy.js` calcula los ingresos de forma continua (monedas por segundo), no ciclo a ciclo, y `cafe.js` los suma con su reloj. `stations.js` solo dibuja: al cargar la cocina copia las herramientas de cada método, une sus piezas por material y las muestra al comprar la primera. Los cuatro métodos de la encimera se copian del modelo de la cocina; los 11 de la isla se construyen con `buildKit`, el mismo kit con el que se prepara. Las 15 estaciones y las repisas son 148 mallas. El tiempo fuera se paga al cargar. Módulos, reloj y guardado: [Arquitectura](../../ARCHITECTURE.md).

## Mapa del código
| Archivo | Papel en esta función |
|---|---|
| `kitchen/idle/economy.js` | `methodRate`, `income`, `stationCost`, `buyStation`, `speed`, `nextMilestone`, `tick`, `away` |
| `kitchen/idle/stations.js` | `PLACES` (métodos de la encimera: qué se copia y cómo se gira), `SHELF` y `ROWS` (repisas: dónde va cada uno), `buildShelved`, `prepare`, `update` |
| `kitchen/fx/kit.js` | `buildKit`: los kits de los 11 métodos de la isla |
| `kitchen/game.js` | crea las estaciones en `build()` y las actualiza en `frame()` |
| `kitchen/idle/save.js` | `secondsAway` |
| `kitchen/idle/cafe.js` | el `setInterval` que llama a `tick` o `away`; la fila de estación de la tienda; el aviso `.cafe__away` |

## Datos y configuración
- **Constantes:** `TIER.cycleBase`, `TIER.cycleGrowth`, `TIER.valueBase`, `TIER.valueGrowth`, `TIER.stationGrowth`, `MILESTONES`, `OFFLINE.efficiency`, `OFFLINE.capHours`.
- **Persistencia:** `n` (estaciones) de cada método y `savedAt`, en el guardado versión 1.

## Diferencias con el diseño
- **Regla 4:** el café sube una vez por ciclo en la taza, la jarra y la prensa; la moka no es transparente y no muestra nada. Los ciclos de menos de 1.2 s se dibujan a 1.2 s. No tienen vapor. Las tazas de las repisas son de cristal, no de esmalte como en la isla, para que se vea el café.
- **Son decorado:** no se pueden coger y los objetos lanzados las atraviesan.
- **Regla 6:** el resumen al volver es un aviso bajo la caja, no una pantalla que detenga el juego; sus 12 s empiezan con el primer pedido.
- **Pestaña en segundo plano:** un salto de más de 5 s del reloj se paga como tiempo fuera (50 %), no como juego.

## Historial
- 2026-12-16: implementada como números para espresso (M1), sin commit todavía.
- 2026-12-17: visibles en la encimera para los cuatro primeros métodos (M2), sin commit todavía.
- 2026-12-17: 11 estaciones en dos repisas (M3), sin commit todavía.
- 2026-12-21: las 15 en las repisas; las de la encimera chocaban con el kit de la cafetera de filtro del repositorio original.
