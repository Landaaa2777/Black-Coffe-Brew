# Árbol de mejoras: pruebas

**Actualizado:** 2026-12-29 · [Diseño](design.md) · [Implementación](implementation.md)

Las pruebas de `tools/kitchen-tests/` necesitan Chrome y el servidor en el puerto 5180. Aquí se dice qué comprueba cada una; no se ejecutaron para escribir este documento.

## Criterios de aceptación
- [x] Cada mejora se compra una sola vez, solo después de la que necesita, nunca sin monedas, y una que no existe se rechaza; en `TECH` ningún id se repite y cada una va después de la que necesita. *(`tools/idle-tests.mjs` › the upgrade tree: each one once, after the one it needs, and never on credit)*
- [x] El árbol tiene nueve mejoras: una arriba, cuatro debajo y una más debajo de cada una de esas. *(`tools/kitchen-tests/upgrades.mjs` › `nine upgrades: one at the top, four under it, one more under each`)*
- [x] Lo que da cada mejora: las tres de estaciones se multiplican entre sí (×1.12 × 1.22 × 1.41), los pedidos pagan ×1.22, la propina completa ×1.41, cada persona aporta ×1.41, las estaciones cuestan ×0.92, la ausencia paga ×1.22 y cuenta ×1.41 horas. *(`tools/idle-tests.mjs` › what each upgrade gives)*
- [x] El reloj del rival no cambia con las mejoras de la noche: sigue contando 8 h a la mitad. *(`tools/idle-tests.mjs` › what each upgrade gives, última comprobación)*
- [x] Las mejoras sobreviven a un guardado; uno de la versión 2 empieza sin ninguna; uno dañado pierde la mejora sin la que necesita, la que no existe y la repetida; una cafetería nueva empieza con el árbol vacío. *(`tools/idle-tests.mjs` › upgrades survive a save, an older save has none, and a new café starts the tree again)*
- [x] La tienda tiene una fila que cuenta las mejoras («0 of 9 bought»), que abre el árbol en lugar de la tienda; el botón de volver regresa a la tienda con la cuenta al día, y B cierra el árbol. *(`tools/kitchen-tests/upgrades.mjs`)*
- [ ] Esc cierra el árbol. *(no probado: la prueba solo pulsa B)*
- [x] Sin monedas no se puede comprar nada y solo el molino está al alcance; una mejora bloqueada no responde al clic. *(`tools/kitchen-tests/upgrades.mjs`)*
- [x] El molino se compra con un clic, cuesta 400 monedas y las estaciones ganan ×1.12; queda marcado como comprado y las cuatro de debajo pasan a estar al alcance. *(`tools/kitchen-tests/upgrades.mjs`)*
- [x] Los precios de las nueve mejoras son los de la tabla del diseño. *(`tools/idle-tests.mjs` › the upgrades cost what their design says)*
- [x] Lo comprado está en `localStorage` al momento y sigue ahí al volver a la página. *(`tools/kitchen-tests/upgrades.mjs`: `and it is saved at once` y `the upgrades are there on a return`)*
- [x] Todas las mejoras caben en su tarjeta a 1600×900, y a 420×800 el árbol cabe en la pantalla sin que ningún botón se desborde. *(`tools/kitchen-tests/upgrades.mjs`: `every upgrade fits in the card` y `on a narrow screen the tree still fits`)*
- [ ] En pantalla estrecha las cuatro ramas van en dos columnas, sin las líneas de arriba. *(no probado: la prueba mide que cabe, no las columnas; guarda la captura `upgrades_narrow.jpg`, sin revisar para este documento)*
- [x] En la cocina no hay ninguna mejora a la vista al empezar, y con las nueve compradas se ven las nueve; el clic las atraviesa hasta la caja y en modo libre no se ve ninguna. *(`tools/kitchen-tests/extras.mjs`)*
- [x] Con mejoras compradas, un pedido nunca paga menos de 30 s de ingresos. *(`tools/idle-tests.mjs` › with every upgrade an order still pays 30 seconds of income at least, and time away never more than all of it)*
- [x] Los ingresos en ausencia nunca pasan del 100 %. *(`tools/idle-tests.mjs` › with every upgrade an order still pays 30 seconds of income at least, and time away never more than all of it: con las nueve mejoras el reparto es 0.61; el tope se fuerza subiendo `OFFLINE.efficiency` a 0.9 dentro de la prueba)*
- [ ] Reiniciar el árbol en cada cafetería nueva se siente como volver a elegir, no como perder algo. *(no probado: hace falta una persona jugando)*

## Comprobaciones a mano
1. Abrir la tienda con B y pulsar «Open» en la fila de mejoras: se ve el molino arriba y cuatro ramas de dos debajo, con líneas entre ellas.
2. Con una estación ya comprada, comprar el molino con 400 monedas: «−400» baja junto a las monedas, el botón dice «Bought», los ingresos por segundo suben un 25 % y un molino aparece al fondo de la isla.
3. Pulsar Esc con el árbol abierto: se cierra y el ratón vuelve a la cocina.
4. Estrechar la ventana por debajo de 640 px: las cuatro ramas pasan a dos columnas y las líneas de arriba desaparecen.

## Historial
- 2026-12-29: criterios escritos a partir del código y de las pruebas existentes.
- 2026-12-30: `upgrades.mjs` 14/15 con Chrome sin tarjeta gráfica: `the price shows by the coins` busca el «−400», que dura 1.1 s en pantalla, y a 3 cuadros por segundo la lectura llega después. Falta verla pasar en una máquina rápida.
