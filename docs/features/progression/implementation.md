# Progresión: implementación

**Actualizado:** 2026-12-17 · [Diseño](design.md) · [Pruebas](testing.md)

## Enfoque
Comprar es cosa de `economy.js` (`unlock`, `buyRig`, `canUnlock`); la tienda de `cafe.js` solo llama a esas funciones. Lo que hace una máquina pro en la cocina está en `RIGS` de `game.js`: qué pasos se quedan y cómo dejar la cocina como si los demás ya estuvieran hechos. Los 11 métodos de la isla comparten una sola regla: se queda el último paso y `lab.preset()` deja el kit listo (agua, café molido, infusión, hielo). Módulos y guardado: [Arquitectura](../../ARCHITECTURE.md).

## Mapa del código
| Archivo | Papel en esta función |
|---|---|
| `kitchen/idle/config.js` | `METHOD_ORDER` (el orden), `methodsFrom` (precios por nivel) |
| `kitchen/idle/economy.js` | `canUnlock`, `unlock`, `buyRig` |
| `kitchen/idle/cafe.js` | `shopRows`, `openShop`; tecla B y botón "Shop" |
| `kitchen/game.js` | `RIGS`, `recipeFor`, y `recipe.rig?.setup()` dentro de `reset()` |
| `kitchen/fx/brew-lab.js` | `preset`: el estado del kit antes del último paso |

## Datos y configuración
- **Constantes:** `TIER.stationBase`, `TIER.stationTierGrowth`, `TIER.unlockFactor`, `TIER.rigFactor`.
- **Persistencia:** `unlocked` y `rig` de cada método, en el guardado versión 1.

## Diferencias con el diseño
- **Regla 4:** en V60, prensa y moka el paso único es un clic: coger y verter van seguidos.
- **La tienda se abre con B o con el botón "Shop"**, no haciendo clic en una caja registradora 3D (función Caja registradora).
- **Comprar la máquina pro a mitad de un pedido** se aplica en el pedido siguiente.

## Historial
- 2026-12-16: implementada para espresso (M1), sin commit todavía.
- 2026-12-17: V60, prensa francesa y moka (M2), sin commit todavía. `grounds.js` gana `fill(nombre, gramos)` para dejar el café ya molido en el filtro.
- 2026-12-17: los 11 métodos de la isla (M3), sin commit todavía.
