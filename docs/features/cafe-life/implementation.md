# Vida de la cafetería: implementación

**Actualizado:** 2026-12-29 · [Diseño](design.md) · [Pruebas](testing.md)

## Enfoque
Las cinco cosas se reparten igual que el resto del café: las reglas que tocan monedas están en `economy.js` como funciones puras, y `cafe.js` pone el reloj, la pantalla y las teclas. El especial del día recibe el día como número (`today()` lo calcula en hora local), así que sus reglas se prueban sin reloj. La hora punta vive solo en `cafe.js`, como dos contadores que no se guardan. Los logros que el estado demuestra por sí mismo los concede `checkFeats` cada 250 ms; los que dependen de un momento (`perfect`, `rush`, `untouched`) se conceden donde ocurren con `grant`. Los clientes son un módulo de dibujo, `customers.js`, que lee de `cafe.js` cuánto lleva esperando el pedido. La siguiente empresa reutiliza al rival: `nextRival` lo reinicia un nivel más arriba. Módulos, reloj y guardado: [Arquitectura](../../ARCHITECTURE.md).

## Mapa del código
| Archivo | Papel en esta función |
|---|---|
| `kitchen/idle/config.js` | `DAILY`, `RUSH`, `FEAT`, `FEATS`, `RIVALS`, y de `RIVAL`: `nextWorth` y `bonus` |
| `kitchen/idle/economy.js` | Especial: `dailyOpen`, `dailyMethod`, `dailyStreak`, `dailyPay`, `serveDaily`. Logros: `checkFeats`, `grant`, `featMult`. Empresas: `nextRival`, `rivalName`, `rivalWorth`, `companies`, `rivalMult`. `serve` recibe en `times` lo que multiplican el especial y la hora punta; `newCafe` conserva logros, pedidos servidos, racha y rival |
| `kitchen/idle/cafe.js` | `today`, `takeSpecial`, `take` y el botón `[data-cafe-special]` (tecla G); `rush`, `rushIn`, `rushGap` y `times`, dentro del `setInterval` de 250 ms; `cheer`, `feats`, `featRow` y la tarjeta `.cafe__hall`; `rivalRow` con el botón `[data-cafe-next]`; `served` concede `perfect` y `rush`; `mood()` y `rail()` para los clientes |
| `kitchen/idle/customers.js` | `createCustomers(k)`: `update(dt, wait, open, count, people)` pone la cara del primero según `MOOD`; `served(share, made)` le lleva la taza o lo hace irse; `createRoutes` busca los caminos |
| `kitchen/idle/people.js` | el cuerpo de los clientes (`loadPeople`, `makePerson`, `pose`), de `models/person.glb` |
| `kitchen/game.js` | crea los clientes en `build()` y los actualiza en `frame()` con `cafe.mood()`, `cafe.open()` y `cafe.rail()`; los avisos `paid` y `gone` llaman a `customers.served`; `rush` y `feat` hacen sonar la campana (`sound.till`) |
| `kitchen/idle/save.js` | `encode` y `decode` de `served`, `feats`, `daily` y `rival.level`; `MIGRATIONS[3]` |
| `kitchen/idle/story.js` | `STORY` y `tale`: la historia de cada empresa, en el orden de `RIVALS` |
| `tower/game.js` | `rank` sale de `state.rival.level` y, con `RANK` de `tower/config.js`, sube salud y daño; concede `untouched` al despejar el piso `MANAGER.floor` sin recibir un golpe |

## Datos y configuración
- **Constantes de `kitchen/idle/config.js`:** `DAILY.pay`, `DAILY.streak`, `DAILY.maxStreak`; `RUSH.every`, `RUSH.lasts`, `RUSH.pay`; `FEAT.bonus`, `FEAT.regular`, `FEAT.line`, `FEAT.team`, `FEAT.week`; `FEATS` (los doce, con id, nombre y texto); `RIVAL.nextWorth`, `RIVAL.bonus`; `RIVALS` (los nombres).
- **Constantes de `kitchen/idle/cafe.js`:** `FEAT_SHOWN` = segundos que un logro se queda en pantalla.
- **Constantes de `kitchen/idle/customers.js`:** `MOOD` = pares de espera a los que el cliente tamborilea (`tap`) y cruza los brazos (`cross`); `STAY` = cuánto se queda con la taza.
- **Persistencia:** `served`, `feats`, `daily: { day, streak }`, `rival.level` y `rival.perks`, desde el guardado versión 4; la versión actual es `SAVE_VERSION` = 9. La hora punta (`rush`, `rushIn`) no se guarda.

## Diferencias con el diseño
- **Regla 4:** `customers.js` sigue siendo solo imagen, pero el cliente de cada ticket ya cambia números: se cansa y se va sin pagar, trae condiciones, puede ser crítico o infiltrado (`E.rollGuest`, `patience` en `cafe.js`, aviso `gone`). Esas reglas son de [Clientes más difíciles](../guests/design.md) ([D-026](../../GDD.md#decisiones)).
- **Regla 6:** el especial no siempre es el cuarto ticket: el riel tiene `E.queueSize(state)` tickets (de 3 en adelante, según la reputación) y el especial es uno más.
- **Reglas 5 y 6:** el especial tampoco se ofrece con la cafetería cerrada ni antes de que pida el primer cliente (`shut()`, `quiet()`).
- **Reglas 10 y 11:** la hora punta tampoco avanza con la cafetería cerrada ni con el juego en pausa, y como no se guarda, cada carga empieza una espera nueva al azar.
- **Regla 12:** además de con el especial, se multiplica con lo que paga de más la parte del día (`E.dayPart(state).pay`), de [El día de la cafetería](../day/design.md).
- **Casos límite, el reloj hacia atrás:** `dailyOpen` solo compara el día guardado con el de hoy. Con el reloj en un día anterior vuelve a ofrecerse un especial (el de ese día), y servirlo deja la racha en 1.
- **Preguntas abiertas, «los clientes son de sculta-3d»:** su cuerpo es `models/person.glb`, el de toda la gente (`people.js`). Ningún código carga `models/customer.glb`.

## Historial
- 2026-12-29: documento escrito a partir del código.
