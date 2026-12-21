# Nueva cafetería: pruebas

**Actualizado:** 2026-12-17 · [Diseño](design.md) · [Implementación](implementation.md)

## Criterios de aceptación
- [x] Se abre desde 5 estrellas, y no dos veces con las mismas. *(`tools/idle-tests.mjs` › a new café opens from 5 stars, and only when it brings more)*
- [x] Se conservan las estrellas y el total de toda la vida, y las estrellas suben los ingresos. *(`tools/idle-tests.mjs` › a new café keeps the stars and the lifetime, and stars raise income)*
- [x] En el juego, la tienda la ofrece, pide confirmación, vacía cocina y tienda, y el primer pedido es un espresso completo que paga con el bono. *(`tools/kitchen-tests/cafe-island.mjs`, 2026-12-17: 12 estrellas puestas por código, pedido de 20 × 2.2 más propina = 66 monedas)*
- [x] Abrir con una animación en curso descarta el pedido sin pagar y empieza el nuevo al terminar. *(`tools/kitchen-tests/cafe-island.mjs`, 2026-12-17)*
- [ ] La primera cafetería nueva llega tras 1 h de juego, con un margen de ×2. *(no probado: hace falta una persona jugando)*

## Comprobaciones a mano
1. Con la primera estrella (50 millones de monedas ganadas en total), la tienda muestra arriba "A new café" y cuántas monedas faltan para 5.

## Historial
- 2026-12-17: criterios escritos.
