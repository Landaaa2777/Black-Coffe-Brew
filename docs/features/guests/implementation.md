# Clientes más difíciles: implementación

**Actualizado:** 2026-12-26 · [Diseño](design.md) · [Pruebas](testing.md)

## Archivos
| Archivo | Qué hace |
|---|---|
| `kitchen/idle/config.js` | `GUESTS` |
| `kitchen/idle/economy.js` | `queueSize`, `patience`, `guestPar`, `spiesOn`, `rollGuest`, `refuse`; `serve` recibe al cliente |
| `kitchen/idle/cafe.js` | Cada ticket es `{ i, g }`; `gone`, `look`, `turnAway`, `patience`; teclas V y N; la tarjeta del cliente |
| `kitchen/idle/story.js` | `GUEST_SAYS.spy`, la escena de Beto |
| `kitchen/idle/customers.js` | Hasta cinco personas en la cola |
| `kitchen/game.js` | `hooks.gone`: el cliente se va sin su pedido |

El cliente de cada ticket no se guarda: al recargar se sortean de nuevo. Solo en desarrollo, `cafeDebug` gana `guests()`, `guest(g)`, `look()`, `looking()`, `turnAway()`, `tired(s)`, `justTaken()` y `tellGuest()`.

## Historial
- 2026-12-26: primera versión.
