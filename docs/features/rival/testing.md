# Rival: pruebas

**Actualizado:** 2026-12-29 · [Diseño](design.md) · [Implementación](implementation.md)

## Criterios de aceptación
- [x] El rival abre cafeterías con el reloj, al 50 % mientras no estás. *(`tools/idle-tests.mjs` › the rival opens cafés with the clock, at the offline share while away)*
- [x] La compra se abre con la mitad del mercado, cuesta monedas, solo se paga una vez y detiene al rival. *(`tools/idle-tests.mjs` › the takeover opens at half the market, costs coins and stops the rival)*
- [x] Los pisos van en orden, el último compra la empresa y el bono sobrevive a una cafetería nueva. *(`tools/idle-tests.mjs` › tower floors go in order and the last one buys the company for good)*
- [x] En el juego: la caja muestra mercado y rival; la tienda no deja comprar por debajo de la mitad, compra al llegar y lleva a la torre. *(`tools/kitchen-tests/tower.mjs`, 2026-12-22)*
- [x] Contestar que sí: la llamada tiene tres respuestas; la tercera deja a Brandt satisfecho, muestra el final falso con su tarjeta, da el logro y no guarda la llamada; su botón devuelve a antes de la llamada y el teléfono vuelve a sonar. *(`tools/kitchen-tests/dialogue.mjs` › `the call ends in three replies`, `3 says yes, and he takes it`, `a yes is a false ending: its card, an achievement, and the call not saved`, `its button goes back to before the call: the phone rings again`)*
- [x] La radio lee un anuncio de la empresa entre las noticias, con «On the radio:» delante, y su aparato está en la barra de preparación, encendido mientras habla. *(`tools/kitchen-tests/extras.mjs` › `the radio reads an advert of the rival between the news`, `its set stands on the brew bar, lit while it speaks`; foto `radio.jpg`)*
- [ ] Los anuncios cambian al pasar el 20 % y el 40 % del mercado, y callan con la empresa comprada o el contrato firmado. *(no probado: la prueba solo lee el primero)*
- [ ] El aviso sonoro de la radio. *(no probado: las pruebas no escuchan)*
- [ ] La compra llega hacia el día 4 de un jugador real. *(no probado: hace falta una persona jugando)*

## Historial
- 2026-12-22: criterios escritos.
- 2026-12-29: contestar que sí; `dialogue.mjs` 32/33 con Chrome sin tarjeta gráfica (la que falla, `his line is written letter by letter`, mide 400 ms de reloj real y a 3 cuadros por segundo solo alcanza a ver tres letras). La prueba ya no depende del reloj: antes de la segunda noticia pone a cero el reloj del rival, que en una corrida lenta crecía hasta devolver la cuota por debajo del 25 % y el teléfono no sonaba.
- 2026-12-29: la radio; `extras.mjs` 23/23.
