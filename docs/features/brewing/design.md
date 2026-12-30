# Preparación

**Status:** implemented · **Actualizado:** 2026-12-21 · [GDD](../../GDD.md) · [Implementación](implementation.md) · [Pruebas](testing.md)

La cocina en primera persona: eliges un método y sigues su receta paso a paso con las herramientas reales de la cocina. Cada paso es un clic, salvo servir, que se hace a mano ([D-008](../../GDD.md#decisiones)). En el juego de cafetería, así se prepara a mano cada pedido (principio 1, "Primero tus manos").

## Reglas
1. Una receta tiene de 5 a 12 pasos, los que muestra la tarjeta. Código: `RECIPES` en `kitchen/game.js`.
   - Hacer clic en la herramienta del paso actual lo hace: coger, moler, encajar, encender, esperar.
   - Servir es a mano: con el recipiente del paso en la mano, se apunta al otro y se mantiene el botón derecho (o R) hasta la cantidad de la receta. Todo se mide en mililitros (`kitchen/pouring.js`).
   - Q mira la siguiente herramienta y, si está lejos o tapada, camina hasta un sitio desde donde se ve.
2. Las herramientas de los 15 métodos están siempre en la cocina. Se pueden coger, lanzar y romper; lo roto sigue roto hasta que un paso lo necesita.
3. 4 métodos tienen receta propia en la encimera (espresso, V60, prensa francesa, moka); los otros 11 usan una preparación común (granos, vaso dosificador, dial de molienda, moler) más las acciones de su kit.
4. El dial de molienda tiene 7 posiciones, de extrafina a muy gruesa. Al empezar un pedido el dial queda en la posición de la receta. Si el jugador lo mueve y muele en otra, la cocina dice cuál pedía la receta, el café se hace igual y, en un pedido pagado, cuenta como un error que resta propina. En modo libre no cuenta.

## Números
| Nombre | Valor | Unidad | Qué mirar en las pruebas |
|---|---|---|---|
| Altura de los ojos (`EYE`) | 1.65 | m | |
| Alcance (`REACH`) | 2.3 | m | Jugadores que no llegan a los objetos |
| Velocidad al caminar (`SPEED`) | 1.8 | m/s | Tiempo perdido caminando entre herramientas |
| Pasos por método | 5 (espresso) a 12 (cuccumella, Kyoto) | pasos | Si preparar a mano el pedido número 50 sigue interesando |
| Lo que tarda en ejecutarse una receta | 15 (espresso) a 36 (moka) [ASSUMPTION] | s | Medido antes de servir a mano; volver a medir. Entra en el par de [Pedidos](../orders/design.md) |

## Historial
- 2026-12-16: escrita a partir del código actual.
- 2026-12-17: de 5–12 acciones con un clic cada una a 3 o 4 pasos de un clic (D-007).
- 2026-12-21: al unir el repositorio original (servir a mano, todos los kits en la cocina, roturas que duran), vuelven los pasos uno a uno y servir es a mano (D-008).
- 2026-12-29: regla 4 reescrita: el error de molienda se cuenta al moler, no en un paso del dial.
