# Personal y sucursales: pruebas

**Actualizado:** 2026-12-22 · [Diseño](design.md) · [Implementación](implementation.md)

## Criterios de aceptación
- [x] Cada persona cuesta más que la anterior y sube estaciones y pedidos. *(`tools/idle-tests.mjs` › each person hired costs more and adds to every income)*
- [x] Una sucursal pide su personal antes y multiplica los ingresos. *(`tools/idle-tests.mjs` › a branch needs its people first, then multiplies the income)*
- [x] Sobreviven al guardado, y un guardado de la versión 1 los gana en 0. *(`tools/idle-tests.mjs` › people, branches and the rival survive a save; a version 1 save gains them)*
- [x] En el juego: sin monedas no se compra nada; cinco personas y una sucursal desde la tienda; la segunda pide diez personas. *(`tools/kitchen-tests/tower.mjs`, 2026-12-22)*
- [ ] El ritmo real se parece al simulado (primera persona al minuto 2, primera sucursal al minuto 27). *(no probado: hace falta una persona jugando)*

## Historial
- 2026-12-22: criterios escritos.
