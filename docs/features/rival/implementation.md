# Rival: implementación

**Actualizado:** 2026-12-22 · [Diseño](design.md) · [Pruebas](testing.md)

## Enfoque
El rival no se simula: es un reloj (`rival.age`, en segundos) y todo lo demás sale de él con funciones puras. `tick` y `away` avanzan el reloj hasta que la compra está pagada.

## Mapa del código
| Archivo | Papel en esta función |
|---|---|
| `kitchen/idle/config.js` | `RIVAL` |
| `kitchen/idle/economy.js` | `rivalCafes`, `rivalStaff`, `rivalWorth`, `marketShare`, `takeoverPrice`, `canTakeover`, `coinsToTakeover`, `takeover`, `clearFloor`, `rivalMult` |
| `kitchen/idle/cafe.js` | `rivalRow` (la fila de la tienda en sus cuatro estados), la línea de mercado en la caja, el salto a `tower.html` |
| `kitchen/idle/save.js` | `rival` en el guardado; `MIGRATIONS[1]` |
| `tools/idle-sim.mjs` | Anota cuándo se llega a la mitad del mercado; da la torre por ganada al momento |

## Datos y configuración
- **Estado:** `rival: { age, paid, floor, bought }`.
- **Persistencia:** guardado versión 2. Al cargar, `floor` solo cuenta si `paid`, y `bought` se deduce de `floor`.

## Diferencias con el diseño
- El nombre "MegaBrew Corp." está escrito en `cafe.js` y en `tower/game.js`, igual en todos los idiomas.

## Historial
- 2026-12-22: implementado.
