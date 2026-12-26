# Reputación y cafeteras: implementación

**Actualizado:** 2026-12-26 · [Diseño](design.md) · [Pruebas](testing.md)

## Archivos
| Archivo | Qué hace |
|---|---|
| `kitchen/idle/config.js` | `REP`, `MACHINES`, `MACHINE`, `LOGISTICS.rep` |
| `kitchen/idle/economy.js` | `repFor`, `repLevel`, `repShare`; `machinePar`, `machineOpen`, `machineCost`, `buyMachine`, `fittingCost`, `buyFitting`; `logisticsRep`. `par`, `orderPay` y `serve` leen la máquina |
| `kitchen/idle/cafe.js` | El nivel bajo las monedas (`reputation`), la tarjeta de la cafetera (`bar`, `machineRows`), el aviso al subir de nivel |
| `kitchen/idle/save.js` | Versión 7: `rep` y `machine` |
| `tools/idle-sim.mjs` | Compra cafetera, accesorios y rutas cuando cuestan un tercio de la caja |

Solo en desarrollo, `cafeDebug` gana `machine()` y `fitting()`.

## Historial
- 2026-12-26: primera versión.
