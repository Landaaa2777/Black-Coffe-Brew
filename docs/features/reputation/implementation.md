# Reputación y cafeteras: implementación

**Actualizado:** 2026-12-29 · [Diseño](design.md) · [Pruebas](testing.md)

## Archivos
| Archivo | Qué hace |
|---|---|
| `kitchen/idle/config.js` | `REP`, `MACHINES`, `MACHINE`, `UPSTAIRS`, `LOGISTICS.rep` |
| `kitchen/idle/economy.js` | `repFor`, `repLevel`, `repShare`; `machinePar`, `machineOpen`, `machineCost`, `buyMachine`, `fittingCost`, `buyFitting`; `logisticsRep`. `par`, `orderPay` y `serve` leen la máquina. `complaints`, `complaintCost` y `closeDay` para las quejas; `upstairsNeeds` y `upstairsOpen`, que leen `methodRate` y `queueSize`; `newCafe` copia `machine` |
| `kitchen/idle/cafe.js` | El nivel bajo las monedas (`reputation`), la tarjeta de la cafetera (`bar`, `machineRows`), el aviso al subir de nivel; la fila del segundo piso (`upstairsText`, `upstairsWord`) y la de quejas en el cierre |
| `kitchen/idle/machines.js` | La cafetera comprada sobre el murete: un nodo por modelo de `models/machines.glb` (fuente `models/src/machines.sculta`, sculta-3d con `--scene`), y su vapor |
| `kitchen/idle/save.js` | Versión 7: `rep` y `machine` |
| `tools/idle-sim.mjs` | Compra cafetera, accesorios y rutas cuando cuestan un tercio de la caja |

Solo en desarrollo, `cafeDebug` gana `machine()` y `fitting()`, y `kitchenDebug.machines()` da el decorado (`shown()`, `loaded()`).

El segundo piso no se guarda: sale de `cafes(s)` y de `machine.model`.

## Historial
- 2026-12-26: primera versión.
- 2026-12-29: quejas al cierre, segundo piso, la máquina viaja, `machines.js`.
