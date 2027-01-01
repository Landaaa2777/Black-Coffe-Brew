# Pedidos: implementación

**Actualizado:** 2026-12-17 · [Diseño](design.md) · [Pruebas](testing.md)

## Enfoque
Las reglas de pago están en `economy.js` (`orderPay`, `tipShare`, `serve`, `par`). `cafe.js` lleva el riel y el pedido en curso, y `game.js` le avisa cuando una preparación empieza, tiene un error o termina. Módulos y guardado: [Arquitectura](../../ARCHITECTURE.md).

## Mapa del código
| Archivo | Papel en esta función |
|---|---|
| `kitchen/idle/economy.js` | `orderPay`, `tipShare`, `par`, `serve` |
| `kitchen/idle/cafe.js` | `tickets`, `order`, `fillRail`, `take`, `begin`, `mistake`, `served`, `next`; dibuja `.cafe__rail` |
| `kitchen/game.js` | `next()` llama a `cafe.served()`; `reset()` a `cafe.begin(method)`; `chooseGrade()` a `cafe.mistake()`; `nextOrder()` |
| `styles.css` | `.cafe__rail`, `.cafe__ticket` |

## Datos y configuración
- **Constantes:** `ORDERS.manualValue`, `ORDERS.incomeFloor`, `ORDERS.maxTip`, `ORDERS.secondsPerStep`, `ORDERS.rigSeconds`; los `runs` de cada método en `METHOD_ORDER`; `RAIL = 3` en `cafe.js`.
- **Persistencia:** ninguna propia; el riel y el pedido en curso no se guardan.

## Diferencias con el diseño
- **Regla 2:** E, Enter o el botón "Next order" empiezan el primer ticket. Los tickets se pulsan con el ratón libre (Esc); T funciona siempre, salvo durante una acción. Entrar por el selector de métodos pone ese método como pedido.
- **Cambiar de método** coloca al jugador delante de las herramientas de ese método.
- **Regla 5:** el ticket se repone al instante, sin los 2 s de espera.
- **Práctica:** preparar un método bloqueado desde el selector no paga (no estaba en el diseño; se mantiene mientras exista el selector).
- **Caso límite "salir de la pestaña":** el pedido en curso no se guarda y el tiempo sigue corriendo; al recargar el pedido empieza de nuevo.

## Historial
- 2026-12-16: implementada para espresso (M1), sin commit todavía.
- 2026-12-17: tickets que se pueden elegir (M2), sin commit todavía.
