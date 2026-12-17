# Estaciones: pruebas

**Actualizado:** 2026-12-17 · [Diseño](design.md) · [Implementación](implementation.md)

## Criterios de aceptación
- [x] Una estación de espresso gana su valor (1) en cada ciclo (3 s), y con 10 estaciones el método va el doble de rápido. *(`tools/idle-tests.mjs` › one espresso station earns its value every cycle, and a milestone doubles it)*
- [x] Cada estación cuesta 1.12 veces la anterior. *(`tools/idle-tests.mjs` › each station costs 1.12 times the one before)*
- [x] El tiempo fuera paga el 50 %, con un máximo de 8 h, y nada con un tiempo negativo, cero, NaN o infinito. *(`tools/idle-tests.mjs` › time away pays half, capped at 8 hours, and never for a bad clock)*
- [x] Una hora de guardado en el futuro no paga nada. *(`tools/idle-tests.mjs` › a save time in the future pays nothing)*
- [x] Un guardado dañado se repara o se rechaza: números inválidos a 0, sin estaciones sin máquina pro. *(`tools/idle-tests.mjs` › a damaged save is repaired or refused, never trusted)*
- [x] En el juego, una estación de espresso da unas 2 monedas en 6.5 s, y monedas, máquina pro y estación siguen ahí tras recargar. *(`tools/kitchen-tests/cafe.mjs`, 2026-12-16: Chrome sin ventana, 1600×900, bloqueo de ratón simulado)*
- [x] Los números se muestran cortos y nunca como "1000.0K". *(`tools/idle-tests.mjs` › numbers read short and never as 1000.0K)*
- [x] Volver tras 1 h paga el 50 % de 1 h de ingresos, y el aviso sigue en pantalla al empezar a jugar. *(`tools/kitchen-tests/cafe-methods.mjs`, 2026-12-17: la hora se simula retrasando `savedAt` en el guardado)*
- [x] Las cuatro primeras estaciones se ven en la encimera con su número. *(`tools/kitchen-tests/cafe-methods.mjs` comprueba que están visibles; aspecto revisado en la captura `stations.jpg`, 2026-12-17)*
- [x] Las 15 estaciones se ven en la cocina. *(`tools/kitchen-tests/cafe-island.mjs` comprueba que están visibles; aspecto revisado en la captura `shelves.jpg`, 2026-12-17)*

## Comprobaciones a mano
1. Comprar una estación de espresso: la caja sube 1 moneda cada 3 s y muestra "0.3 a second".
2. Cerrar la pestaña 10 min y volver: aparece "While you were away the stations made … coins".

## Historial
- 2026-12-16: criterios escritos.
- 2026-12-17: criterios de M2.
- 2026-12-17: criterio de M3.
