# Nueva cafetería: pruebas

**Actualizado:** 2026-12-17 · [Diseño](design.md) · [Implementación](implementation.md)

## Criterios de aceptación
- [x] Se abre desde 5 estrellas, y no dos veces con las mismas. *(`tools/idle-tests.mjs` › a new café opens from 5 stars, and only when it brings more)*
- [x] Se conservan las estrellas y el total de toda la vida, y las estrellas suben los ingresos. *(`tools/idle-tests.mjs` › a new café keeps the stars and the lifetime, and stars raise income)*
- [x] En el juego, la tienda la ofrece, pide confirmación, vacía cocina y tienda, y el primer pedido es un espresso completo que paga con el bono. *(`tools/kitchen-tests/cafe-island.mjs`, 2026-12-17: 12 estrellas puestas por código, pedido de 20 × 2.2 más propina = 66 monedas)*
- [x] Abrir con una animación en curso descarta el pedido sin pagar y empieza el nuevo al terminar. *(`tools/kitchen-tests/cafe-island.mjs`, 2026-12-17)*
- [ ] La primera cafetería nueva llega tras 1 h de juego, con un margen de ×2. *(no probado: hace falta una persona jugando)*
- [x] La cafetería dejada paga renta, guarda a su gente y a su encargada; sin encargada, la mitad; mandar a alguien; rutas; guardado y reparación; más de cuarenta. (`tools/idle-tests.mjs`)
- [x] Los problemas en los locales paran la renta hasta mandar a Beto, gratis, sin perder ningún local. (`tools/idle-tests.mjs`)
- [x] En la cocina: la renta entra al abrir, la tarjeta, mandar encargada, el sabotaje y el guardado. (`tools/kitchen-tests/locals.mjs`, 11 comprobaciones, Chrome sin ventana)
- [ ] La renta se nota sin romper el ritmo. *(no probado: solo simulador)*

## Comprobaciones a mano
1. Con la primera estrella (50 millones de monedas ganadas en total), la tienda muestra arriba "The next branch" y cuántas monedas faltan para 5.

## Historial
- 2026-12-17: criterios escritos.
- 2026-12-26: criterios de las cafeterías que siguen abiertas.
