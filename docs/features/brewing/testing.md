# Preparación: pruebas

**Actualizado:** 2026-12-29 · [Diseño](design.md) · [Implementación](implementation.md)

Las pruebas de `tools/kitchen-tests/` necesitan Chrome y el servidor en el puerto 5180. Aquí se dice qué comprueba cada una; no se ejecutaron para escribir este documento.

## Criterios de aceptación
- [x] El espresso se prepara de principio a fin apuntando a cada herramienta y usándola: 4 pasos hechos. *(`tools/kitchen-tests/espresso.mjs`; `run-all.mjs` exige 4 pasos y ningún error de consola)*
- [x] El V60 se prepara de principio a fin, sirviendo a mano la tetera: 5 pasos hechos. *(`tools/kitchen-tests/pourover.mjs`; `run-all.mjs` exige 5)*
- [x] La prensa francesa se prepara de principio a fin (6 pasos) y un recipiente lleno se puede llevar en la mano. *(`tools/kitchen-tests/frenchpress.mjs`; `run-all.mjs` exige 6 y `carry`)*
- [x] La moka se prepara de principio a fin: 8 pasos hechos. *(`tools/kitchen-tests/moka.mjs`; `run-all.mjs` exige 8)*
- [x] Los 11 métodos de la isla se preparan de principio a fin, y cada vertido deja entre el 90 % y el 115 % de la cantidad de la receta. *(`tools/kitchen-tests/methods.mjs`)*
- [x] Los 15 métodos se completan a pie y solo con teclas: W, A, S y D mueven al jugador, Q llega a la herramienta de cada paso, E la usa, el botón derecho sirve, los pasos ocultos se hacen solos y el jugador no atraviesa nada sólido. *(`tools/kitchen-tests/walking.mjs`, primera parte)*
- [x] Servir es a mano y se mide: nada cae sin el botón derecho, soltar antes deja el paso abierto con lo ya servido, lo que sale de la tetera es lo que llega, fuera del recipiente se derrama y no cuenta, y un recipiente lleno rebosa. *(`tools/kitchen-tests/pouring.mjs`, comprobaciones 1, 2, 3, 5, 6 y 9)*
- [x] Una herramienta rota no vuelve sola, el paso que la necesita no avanza y el aviso dice «is broken. Restart (Backspace)»; reiniciar lo devuelve todo entero sin borrar los trozos. En los 15 métodos. *(`tools/kitchen-tests/breakage.mjs`)*
- [x] Las piezas de los kits se pueden coger y romper, lo roto deja de verse entero y al empezar de nuevo el método vuelve a estar en su sitio. *(`tools/kitchen-tests/physics.mjs`, comprobación `kitsOk`)*
- [x] Mientras el molino muele, el dial no cambia: ni con la tecla 7 ni con la lista, que queda desactivada. *(`tools/kitchen-tests/walking.mjs` › `grind dial turned while grinding`)*
- [x] En modo libre no hay pasos ni pedidos, lo roto no vuelve y Retroceso lo devuelve todo entero dejando los trozos. *(`tools/kitchen-tests/free.mjs`, comprobaciones 2, 7 y 8)*
- [x] El espresso de un pedido tiene 4 pasos en la tarjeta y el café turco, preparado a mano desde un ticket, 6 contando los ocultos. *(`tools/kitchen-tests/cafe-island.mjs`: `the first order of the new café is a full espresso` y `Turkish coffee: brewed by hand from a ticket and paid`)*
- [x] Moler con el dial en otra posición que la de la receta dice cuál pedía y cuenta como error en un pedido pagado. *(`tools/kitchen-tests/cafe.mjs` › `grinding at the wrong setting says which one the recipe asks for` y `a wrong grind takes a tenth of the full tip`, vistas pasar el 2026-12-29; ninguna receta se detiene en un paso del dial, ver [Implementación](implementation.md#diferencias-con-el-diseño))*
- [ ] La altura de los ojos, el alcance y la velocidad valen 1.65 m, 2.3 m y 1.8 m/s. *(no probado: las pruebas colocan la cámara a 1.65 y piden sitio a 2.3 como datos de entrada; ninguna mide la velocidad)*
- [ ] Las recetas tardan de 15 a 36 s en ejecutarse. *(no probado: `runs` se midió antes de servir a mano y ninguna prueba lo vuelve a medir)*
- [ ] Preparar a mano el pedido número 50 sigue interesando. *(no probado: hace falta una persona jugando)*

## Comprobaciones a mano
1. Tomar un pedido de espresso: la tarjeta muestra 4 pasos y la tolva ya tiene granos. Hacer clic en cada herramienta resaltada hasta «Espresso served».
2. Tomar un pedido de V60, llegar al paso de florecer, coger la tetera, apuntar al cono y mantener el botón derecho: el agua cae solo mientras se mantiene, y el paso se cierra al soltar con unos 50 g servidos.
3. Romper la taza durante un espresso (lanzarla contra el suelo): el paso de extraer se niega y pide reiniciar; con Retroceso vuelve una taza entera y los trozos siguen en el suelo.
4. Alejarse de la encimera y pulsar Q: el jugador camina hasta ver la herramienta del paso.

## Historial
- 2026-12-29: criterios escritos a partir del código y de las pruebas existentes.
