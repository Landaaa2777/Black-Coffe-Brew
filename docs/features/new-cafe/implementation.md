# Nueva cafetería: implementación

**Actualizado:** 2026-12-17 · [Diseño](design.md) · [Pruebas](testing.md)

## Enfoque
Las reglas son funciones puras de `economy.js`. `cafe.js` cambia el estado por el de `newCafe`, vacía el riel y pide a la cocina el primer pedido; si hay una animación en curso, lo vuelve a pedir en cada vuelta de su reloj. "Start over" usa el mismo camino (`startOver`).

## Mapa del código
| Archivo | Papel en esta función |
|---|---|
| `kitchen/idle/economy.js` | `starsFor`, `canNewCafe`, `coinsToStars`, `newCafe`, `starMult` |
| `kitchen/idle/cafe.js` | `newCafeRow`, `startOver`; las estrellas en la caja (`.cafe__stars`) |

## Datos y configuración
- **Constantes:** `PRESTIGE.starScale`, `PRESTIGE.bonusPerStar`, `PRESTIGE.minStars`.
- **Persistencia:** `stars` y `lifetime`, en el guardado versión 1.

## Diferencias con el diseño
- La confirmación es la ventana del navegador, no una propia del juego.

## Historial
- 2026-12-17: implementada (M3), sin commit todavía.
