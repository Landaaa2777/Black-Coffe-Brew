# Vida de la cafetería: pruebas

**Actualizado:** 2026-12-29 · [Diseño](design.md) · [Implementación](implementation.md)

Las pruebas de `tools/kitchen-tests/` necesitan Chrome y el servidor en el puerto 5180. Aquí se dice qué comprueba cada una; no se ejecutaron para escribir este documento.

## Criterios de aceptación

### Clientes
- [x] Entran tres clientes, cada uno con un asiento distinto, y el primero espera tranquilo (`calm`). *(`tools/kitchen-tests/extras.mjs`: lee `customers().list()`)*
- [x] Con el pedido muy pasado de tiempo (`mood()` ≥ 2) el primero cruza los brazos (`cross`). *(`tools/kitchen-tests/extras.mjs` › `an order that takes too long shows on their face`)*
- [ ] Al llegar al par, tamborilea. *(no probado: la prueba salta de tranquilo a brazos cruzados)*
- [x] Tras servir, siguen esperando tres: el servido deja la cola y entra otro. *(`tools/kitchen-tests/extras.mjs` › `a customer served leaves and the next steps up`)*
- [ ] El servido se va contento si la propina pasó de la mitad. *(no probado: ninguna prueba lee la cara `glad`)*
- [ ] El clic atraviesa a los clientes y no estorban el paso. *(no probado: ninguna prueba apunta ni camina a través de uno)*
- [ ] Si el modelo de los clientes no carga, el riel sigue diciendo quién espera. *(no probado: ninguna prueba corta la carga del modelo)*

Cubierto en [El salón](../salon/testing.md): los asientos, las rutas, el mozo y las entregas.

### Especial del día
- [x] Se ofrece junto al riel con su método y lo que paga: «Special of the day · G: Espresso ×10». *(`tools/kitchen-tests/extras.mjs`)*
- [x] Su método es uno desbloqueado y otro distinto al día siguiente. *(`tools/idle-tests.mjs` › the special of the day: once a day, many orders, and a streak)*
- [ ] Cambia a medianoche, hora local. *(no probado: `today()` no tiene prueba; hace falta cambiar el reloj del sistema)*
- [x] G lo toma: un cuarto ticket, marcado, en la mano, a diez veces el pago; su botón desaparece. *(`tools/kitchen-tests/extras.mjs` › `G takes it: an extra ticket in hand, marked, at ten times the pay`)*
- [ ] El botón junto al riel lo toma igual que G. *(no probado: la prueba solo usa la tecla)*
- [x] Paga `DAILY.pay` pedidos, un `DAILY.streak` más por cada día seguido anterior y deja de crecer a los `DAILY.maxStreak` días; solo se sirve una vez al día. *(`tools/idle-tests.mjs` › the special of the day: once a day, many orders, and a streak)*
- [x] Servido en el juego, paga al menos diez pedidos, empieza la racha en 1, desaparece hasta mañana, deja tres tickets y queda guardado. *(`tools/kitchen-tests/extras.mjs`: `served, it pays ten orders and starts the streak` y `and it is gone until tomorrow`)*
- [x] Un pedido normal no lo gasta. *(`tools/kitchen-tests/extras.mjs` › `a plain order does not use it up`)*
- [ ] Al cambiar de ticket con el especial en la mano, vuelve a su botón. *(no probado: ninguna prueba cambia de ticket con el especial tomado)*
- [x] Saltarse un día pone la racha a cero; la racha sobrevive al guardado y a una cafetería nueva. *(`tools/idle-tests.mjs` › the special of the day: once a day, many orders, and a streak)*
- [ ] No se ofrece en modo libre. *(no probado: `extras.mjs` mira en modo libre a los clientes y las mejoras, no el botón del especial)*
- [ ] Atrasar o adelantar el reloj del sistema. *(no probado: hace falta cambiar el reloj; lo que hace el código está en [Implementación](implementation.md#diferencias-con-el-diseño))*

### Hora punta
- [x] Con una hora punta en marcha la pantalla dice «Rush hour: orders pay ×2 · N s» y el ticket en la mano muestra el doble. *(`tools/kitchen-tests/extras.mjs`, que la empieza con `cafeDebug.rush(60)`)*
- [x] Se acaba sola: al agotarse su tiempo el aviso desaparece. *(`tools/kitchen-tests/extras.mjs` › `the rush ends by itself`)*
- [ ] Empieza sola cada 300 a 600 s de juego y suena la campana. *(no probado: la prueba la fuerza; ninguna espera 5 min ni escucha el sonido)*
- [ ] Solo cuenta el tiempo jugado: ni la ausencia ni el modo libre. *(no probado: ninguna prueba deja pasar tiempo fuera con el contador en marcha)*
- [ ] Se multiplica con el especial del día. *(no probado junto: `tools/idle-tests.mjs` › the special of the day: once a day, many orders, and a streak comprueba que `serve` paga las veces que se le dicen, pero ninguna prueba sirve el especial en hora punta)*

### Logros
- [x] Un logro se concede una sola vez, suma `FEAT.bonus` a los ingresos y sobrevive al guardado y a una cafetería nueva; comprobado con `team` y `regular` (por el estado) y `untouched` (con `grant`). *(`tools/idle-tests.mjs` › achievements: reached once, they add to the income and stay in a new café)*
- [x] Servir un pedido en hora punta concede `rush`, y junto a las monedas aparece «Achievement: Rush hour · +2 % income». *(`tools/kitchen-tests/extras.mjs` › `an order served in it is an achievement, shown by the coins`)*
- [x] Despejar el piso 5 de la torre sin recibir un golpe concede `untouched`. *(`tools/kitchen-tests/tower.mjs` › `floor 5 cleared without a scratch is an achievement`)*
- [x] `line`, `chain`, `menu`, `tree`, `week`, `star` y `owner` se conceden cada uno con su condición, una sola vez, y no a falta de uno. *(`tools/idle-tests.mjs` › the achievements the café shows by itself: each from its own condition, and no other)*
- [ ] `perfect` se concede al servir un espresso con la propina completa y sin errores. *(no probado: lo concede `cafe.js` al servir, y ninguna prueba de cocina lo mira)*
- [x] La tienda cuenta los logros y lo que suman, y su tarjeta lista los trece con los conseguidos marcados. *(`tools/kitchen-tests/extras.mjs`: `the shop counts the achievements and what they add` y `their card lists the twelve, those reached marked`)*
- [x] «Vendido» se concede al contestar que sí a una oferta de Brandt. *(`tools/kitchen-tests/dialogue.mjs` › `a yes is a false ending: its card, an achievement, and the call not saved`)*
- [ ] Al conseguir uno suena la campana y el aviso se va a los pocos segundos. *(no probado: las pruebas no escuchan ni esperan a que desaparezca)*

### La siguiente empresa
- [x] `nextRival` solo funciona con la empresa comprada; la siguiente empieza de cero en el nivel 1, vale `RIVAL.nextWorth` veces más, y los ingresos siguen multiplicados por `RIVAL.bonus` por cada empresa comprada. *(`tools/idle-tests.mjs` › after one company, the next: bigger, and each one bought multiplies the income)*
- [x] Los nombres salen de `RIVALS` en orden y al acabarse vuelven con un número; el nivel sobrevive al guardado y a una cafetería nueva. *(`tools/idle-tests.mjs` › after one company, the next: bigger, and each one bought multiplies the income)*
- [x] En el juego, con la empresa comprada la tienda nombra la siguiente; al aceptarla empieza de cero, se conserva el ×1.5 y la caja pasa a seguir al nuevo rival. *(`tools/kitchen-tests/extras.mjs`, tres últimas comprobaciones antes del modo libre)*
- [x] En la torre de la segunda empresa el director general tiene 1500 × 1.35 de salud y un golpe de 10 quita 12.5. *(`tools/kitchen-tests/tower.mjs` › `and a harder tower: its CEO has more health and everything hits harder`)*
- [x] Hay una historia por empresa, con sus noticias y sus diez notas de piso, y se repiten con los nombres. *(`tools/idle-tests.mjs` › every company has its story: its news, ten floors, a way in and an end)*

### Guardado y modo libre
- [x] Un guardado de la versión 3 empieza sin logros, con 0 pedidos servidos y en la primera empresa. *(`tools/idle-tests.mjs` › achievements: reached once, they add to the income and stay in a new café)*
- [x] Un guardado dañado pierde los logros que no existen o están repetidos, la racha con un día inválido y las ventajas de torre que pasan de los pisos despejados. *(`tools/idle-tests.mjs` › achievements: reached once, they add to the income and stay in a new café)*
- [x] En modo libre no hay clientes a la vista. *(`tools/kitchen-tests/extras.mjs` › `in free play nobody queues and nothing of the tree shows`)*

## Comprobaciones a mano
1. Dejar un pedido sin servir: al llegar al tiempo par el primer cliente tamborilea, y al doble cruza los brazos.
2. Pulsar G: aparece un ticket más, marcado, con el pago multiplicado. Con otro método ya desbloqueado, pulsar T para cambiar de ticket: el especial vuelve a su botón.
3. Jugar entre 5 y 10 minutos seguidos: suena la campana, aparece «Rush hour» con su cuenta atrás de 60 s y los tickets muestran el doble.
4. Servir un espresso dentro del par y sin errores: aparece el logro «Perfect espresso» junto a las monedas unos 7 s y suena la campana.

### El lote de la caficultora
- [x] Con el lote, los tres pedidos siguientes pagan el triple y una línea junto a las monedas lo cuenta. *(`tools/kitchen-tests/cafe.mjs` › `the lot of the grower: three orders that pay three times, and its line by the coins`, vista pasar el 2026-12-30)*
- [ ] Llega cada 10 a 20 minutos de juego, solo con Beto de vuelta y sin contrato. *(no probado: la prueba lo trae a mano con `cafeDebug.lot()`)*

### El modo sin fin
- [x] Con la cuarta empresa comprada, Beto explica por qué hay otra, una sola vez. *(`tools/kitchen-tests/dialogue.mjs` › `with the last company bought, Beto says why another one is there`)*

## Historial
- 2026-12-29: criterios escritos a partir del código y de las pruebas existentes.
- 2026-12-29: trece logros, «Vendido» y el modo sin fin; `extras.mjs` 23/23 y `dialogue.mjs` 32/33 con Chrome sin tarjeta gráfica.
