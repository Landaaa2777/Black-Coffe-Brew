# Personal y sucursales: implementación

**Actualizado:** 2026-12-22 · [Diseño](design.md) · [Pruebas](testing.md)

## Enfoque
Dos contadores en el estado (`staff`, `branches`) y un multiplicador común. `economy.js › mult` reúne estrellas, personal, sucursales y el bono del rival; `methodRate` y `orderPay` lo usan en lugar de `starMult`.

## Mapa del código
| Archivo | Papel en esta función |
|---|---|
| `kitchen/idle/config.js` | `STAFF`, `BRANCH` |
| `kitchen/idle/economy.js` | `staffCost`, `hire`, `branchCost`, `branchStaff`, `canBranch`, `openBranch`, `staffMult`, `branchMult`, `mult` |
| `kitchen/idle/cafe.js` | `chainRows`: las filas "Hire a person" y "Buy a closed café" de la tienda |
| `tools/idle-sim.mjs` | El jugador simulado contrata y abre sucursales cuando se pagan antes que una estación |

## Datos y configuración
- **Persistencia:** `staff` y `branches`, en el guardado versión 2. Un guardado de la versión 1 migra con 0 en ambos.

## Diferencias con el diseño
- Ninguna.

## Historial
- 2026-12-22: implementada.
