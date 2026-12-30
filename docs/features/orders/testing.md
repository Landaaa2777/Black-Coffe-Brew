# Pedidos: pruebas

**Actualizado:** 2026-12-17 · [Diseño](design.md) · [Implementación](implementation.md)

## Criterios de aceptación
- [x] Un espresso a mano en el tiempo par paga 20 ciclos más la propina completa (50 %). *(`tools/idle-tests.mjs` › a hand-brewed espresso at par pays 20 cycles plus the full tip)*
- [x] El factor de propina es 1 en par, 0.5 en 1.5 × par, 0 en 2 × par, y baja 0.1 por error. *(`tools/idle-tests.mjs` › the tip falls to nothing at twice par and with mistakes)*
- [x] Un pedido nunca paga menos de 30 s de ingresos. *(`tools/idle-tests.mjs` › an order never pays less than 30 seconds of income)*
- [x] Un pedido de un método bloqueado no paga. *(`tools/idle-tests.mjs` › an order of a locked method pays nothing)*
- [x] En la cocina, tres espressos seguidos a mano pagan 30 monedas cada uno y Enter inicia el siguiente pedido. *(`tools/kitchen-tests/cafe.mjs`, 2026-12-16: Chrome sin ventana, 1600×900, bloqueo de ratón simulado)*
- [x] Una molienda equivocada resta propina dentro de la cocina. *(`tools/kitchen-tests/cafe.mjs` › `a wrong grind takes a tenth of the full tip`: la propina sobre el pago baja de 0.50 a 0.45; vista pasar el 2026-12-29)*
- [x] Al desbloquear un método aparece un ticket suyo en el riel, y pulsarlo carga su receta completa. *(`tools/kitchen-tests/cafe-methods.mjs`, 2026-12-17: Chrome sin ventana, 1600×900, bloqueo de ratón simulado)*
- [x] V60, prensa francesa y moka, preparados a mano desde su ticket, se pagan. *(`tools/kitchen-tests/cafe-methods.mjs`, 2026-12-17: Chrome sin ventana, 1600×900, bloqueo de ratón simulado)*
- [x] T coge un ticket de otro método y devuelve el actual al riel. *(`tools/kitchen-tests/cafe-methods.mjs`, 2026-12-17: Chrome sin ventana, 1600×900, bloqueo de ratón simulado)*

## Comprobaciones a mano
1. Partida nueva, preparar un espresso: abajo aparece "Espresso served: +30 coins, tip +10" y las monedas suben (escritorio, Chrome).
2. Tardar más de 54 s en un espresso: paga 20, sin propina.

## Qué medir
- Segundos que una persona tarda entre paso y paso a mano (el par supone 4 s) y en total con máquina pro (supone 15 s). La prueba automática, que no pierde tiempo apuntando, tarda 31 s (V60), 31 s (prensa) y 37 s (moka) a mano, y 12, 6 y 6 s con máquina pro.

## Historial
- 2026-12-16: criterios escritos.
- 2026-12-17: criterios de M2.
