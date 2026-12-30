# Caja registradora y sensación de juego: pruebas

**Actualizado:** 2026-12-29 · [Diseño](design.md) · [Implementación](implementation.md)

Las pruebas de `tools/kitchen-tests/` necesitan Chrome y el servidor en el puerto 5180. Aquí se dice qué comprueba cada una; no se ejecutaron para escribir este documento.

## Criterios de aceptación
- [x] Mirar la encimera no es mirar la caja; con la caja bajo la mira, al alcance y sin nada delante, un clic abre la tienda. *(`tools/kitchen-tests/till.mjs`: apunta a la ventanilla de la caja con `aimAtPoint`, comprueba `atTill` y llama a `use`)*
- [x] La tecla B abre y cierra la tienda. *(`tools/kitchen-tests/cafe.mjs`: `B opens the shop` y `B closes the shop`)*
- [ ] Con algo en la mano, el clic en la caja no abre la tienda. *(no probado: ninguna prueba hace clic en la caja llevando algo)*
- [ ] Una pieza de un kit delante de la caja se coge antes de que la caja reciba el clic. *(no probado: `till.mjs` solo apunta con el camino despejado)*
- [x] En modo libre el clic en la caja no abre nada. *(`tools/kitchen-tests/till.mjs` › `in free play a click on the till opens nothing`)*
- [x] Al pagar con 9 monedas, a los 0.4 s el cajón está fuera (más de 0.8 de su recorrido) y hay 9 monedas en el aire; 4.5 s después el cajón está cerrado y no queda ninguna. *(`tools/kitchen-tests/till.mjs`: llama a `till().pay(9)` y lee `open()` y `flying()`)*
- [ ] Servir un pedido pagado hace sonar la campana, suelta de 3 a 12 monedas según la propina y muestra «+lo cobrado» y «propina +x». *(no probado: la prueba llama a `till().pay(9)` directamente; ninguna sirve un pedido y mira las monedas o los números, y ninguna escucha el sonido)*
- [x] Comprar una máquina pro y una estación muestra dos números «−precio» junto a las monedas. *(`tools/kitchen-tests/till.mjs` › `each purchase shows its price by the coins`)*
- [x] Comprar el molino de muelas muestra «−400» junto a las monedas. *(`tools/kitchen-tests/upgrades.mjs` › `the price shows by the coins`)*
- [ ] Al comprar suena una moneda. *(no probado: las pruebas no escuchan el sonido)*
- [x] Una estación a la vista suelta vapor al menos una vez mientras dura la prueba. *(`tools/kitchen-tests/till.mjs`: `stations().puffed() >= 1`)*
- [ ] El vapor sale justo al 85 % del ciclo. *(no probado: la prueba cuenta nubes, no el momento)*
- [ ] Con «reducir movimiento», los números aparecen y se desvanecen sin moverse. *(no probado: ninguna prueba emula `prefers-reduced-motion`)*
- [ ] Si el modelo de la caja no carga, la tienda sigue abriéndose con B. *(no probado: ninguna prueba corta la carga de `models/till.glb`)*
- [ ] La caja no se puede coger ni empujar y lo que se lanza la atraviesa. *(no probado: ninguna prueba lanza nada contra la caja)*
- [x] El guardado sale de la tienda como una línea `BCB1.…`; en ese cuadro la tecla B escribe una letra y no cierra nada; un texto que no es un guardado se rechaza con su aviso y sin tocar las monedas. *(`tools/kitchen-tests/till.mjs`)*
- [x] Pegado con espacios y un salto de línea en una cafetería vacía, el texto carga la misma cafetería (máquina pro, estaciones, monedas) y queda guardado al momento. *(`tools/kitchen-tests/till.mjs`)*
- [x] `exportText` da una sola línea que `importText` lee de vuelta, también con espacios y saltos de línea o como JSON; lo que no es un guardado da `null`. *(`tools/idle-tests.mjs` › the save as a text: out and back in, and what is not a save)*

El guardado como texto es de [Arquitectura](../../ARCHITECTURE.md#guardado); sus criterios están aquí porque los prueba `till.mjs`.

## Comprobaciones a mano
1. Sin nada en la mano, mirar la ventanilla «Tienda» de la caja al fondo de la isla y hacer clic: se abre la tienda. Repetirlo con la tetera en la mano: no se abre.
2. Servir un espresso rápido y otro muy lento: suena la campana las dos veces, el cajón sale, y con la propina completa saltan más monedas que sin propina. Junto a las monedas sube «+…» y luego «propina +…».
3. Comprar una estación: suena una moneda y «−precio» baja junto a las monedas.
4. Activar «reducir movimiento» en el sistema y repetir el paso 3: el número aparece y se desvanece sin moverse.

## Historial
- 2026-12-29: criterios escritos a partir del código y de las pruebas existentes.
- 2026-12-30: `till.mjs` 11/15 con Chrome sin tarjeta gráfica. Las cuatro que fallan miden con el reloj real: el cajón a 400 ms (aquí va por 0.45 de su recorrido), su cierre, el vapor de las estaciones y las monedas entre dos lecturas (las estaciones siguen cobrando mientras el navegador contesta). Falta verlas pasar en una máquina rápida.
