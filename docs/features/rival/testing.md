# Rival: pruebas

**Actualizado:** 2026-12-22 · [Diseño](design.md) · [Implementación](implementation.md)

## Criterios de aceptación
- [x] El rival abre cafeterías con el reloj, al 50 % mientras no estás. *(`tools/idle-tests.mjs` › the rival opens cafés with the clock, at the offline share while away)*
- [x] La compra se abre con la mitad del mercado, cuesta monedas, solo se paga una vez y detiene al rival. *(`tools/idle-tests.mjs` › the takeover opens at half the market, costs coins and stops the rival)*
- [x] Los pisos van en orden, el último compra la empresa y el bono sobrevive a una cafetería nueva. *(`tools/idle-tests.mjs` › tower floors go in order and the last one buys the company for good)*
- [x] En el juego: la caja muestra mercado y rival; la tienda no deja comprar por debajo de la mitad, compra al llegar y lleva a la torre. *(`tools/kitchen-tests/tower.mjs`, 2026-12-22)*
- [ ] La compra llega hacia el día 4 de un jugador real. *(no probado: hace falta una persona jugando)*

## Historial
- 2026-12-22: criterios escritos.
