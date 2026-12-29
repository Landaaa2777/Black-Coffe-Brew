# Caja registradora y sensación de juego: implementación

**Actualizado:** 2026-12-29 · [Diseño](design.md) · [Pruebas](testing.md)

## Enfoque
La caja es decorado con un único uso: `till.js` la coloca en la isla, y `game.js` pregunta en cada clic si la primera malla bajo la mira es suya antes de buscar otra cosa que usar. El dinero no pasa por ella: `cafe.js` avisa a la cocina con `hooks.paid` y `hooks.spent`, y la cocina responde con sonido, cajón y monedas. Los números junto a las monedas son elementos del HUD que `cafe.js` crea y CSS anima; el vapor sale de `stations.js`, que ya sabe en qué punto del ciclo va cada estación. Módulos, reloj y guardado: [Arquitectura](../../ARCHITECTURE.md).

## Mapa del código
| Archivo | Papel en esta función |
|---|---|
| `kitchen/idle/till.js` | `createTill(k, reach)`: carga `models/till.glb` (nodo `drawer`) y devuelve `label` (el cartel «Shop»), `owns`, `aimed`, `pay`, `update`, `open`, `flying` |
| `kitchen/game.js` | crea la caja en `build()`; en `use()` un clic sobre ella llama a `cafe.shop()`; `till.update(dt)` en `frame()`; los avisos `paid`, `spent`, `rush` y `feat` que pasa a `createCafe` |
| `kitchen/idle/cafe.js` | `shop()` y `openShop` (también con la tecla B); `float` (el número que sube o baja), `bought` (el precio y `hooks.spent`), `served` (lo cobrado, la propina y `hooks.paid`) |
| `kitchen/idle/stations.js` | `puff`: la nube de cada estación al llenarse su taza; `puffed` la cuenta |
| `kitchen/sound.js` | `till()` (cajón y campana) y `coin()`, sintetizados |
| `styles.css` | `.cafe__float` con sus animaciones `cafe-float`, `cafe-sink`, `cafe-bump` y, con movimiento reducido, `cafe-fade` |
| `models/src/till.sculta` | el modelo, hecho con sculta-3d: dos nodos, `drawer` y `till` |

## Datos y configuración
- **Constantes de `kitchen/idle/till.js`:** `PLACE` = sitio y giro de la caja, `DRAWER` = recorrido, ritmo al abrir y al cerrar, y tiempo que queda fuera; `COINS` = monedas a la vez; `GRAVITY` = caída de las monedas.
- **Constantes de `kitchen/idle/stations.js`:** `PUFFS` = nubes a la vez, `PUFF` = vida, subida, tamaño y opacidad de cada una.
- **Monedas por pedido:** `3 + Math.round(share * 9)` en el aviso `paid` de `kitchen/game.js`, donde `share` es la parte de la propina completa que se ganó.
- **Persistencia:** ninguna. La tienda guarda con `store` tras cada compra; el formato es de [Arquitectura](../../ARCHITECTURE.md#guardado).

## Diferencias con el diseño
- **Regla 3:** durante un sabotaje de reseñas la propina completa vale 0 (`E.maxTip`): el pedido se cobra sin propina y saltan 3 monedas, las de un pedido sin propina. Hasta el 2026-12-29 ahí se dividía 0 entre 0 y no saltaba ninguna.
- **Regla 3:** «propina +x» solo aparece si la propina llega a 1 moneda, 350 ms después de lo cobrado.

Lo demás coincide. La regla 4 vale igual para las tarjetas que se abren desde la tienda (mejoras, logística, cafetera): todas pasan por `bought`. La campana de `rush` y `feat` es de [Vida de la cafetería](../cafe-life/design.md).

## Historial
- 2026-12-29: documento escrito a partir del código.
- 2026-12-29: corregido el cobro sin propina durante las reseñas falsas (`cafe.js`, en `served`).
