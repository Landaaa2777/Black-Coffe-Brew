# Preparación

**Status:** implemented · **Actualizado:** 2026-12-17 · [GDD](../../GDD.md)

La cocina en primera persona que ya existe: eliges un método y sigues su receta en 3 o 4 pasos, con un clic por paso; las herramientas reales de la encimera se mueven solas. En el juego de cafetería, así se prepara a mano cada pedido (principio 1, "Primero tus manos").

## Reglas
1. Una receta tiene 3 o 4 pasos, los que muestra la tarjeta. Hacer clic en la herramienta del paso actual lo ejecuta entero: sus acciones (coger, moler, verter, esperar) se suceden solas y un aviso dice cuál va ([D-007](../../GDD.md#decisiones)). Código: `RECIPES` en `kitchen/game.js`; `stages` son los pasos y `steps` sus acciones.
   - Si la siguiente acción ocurre fuera de la vista, la cámara gira hacia ella.
   - Mientras un paso se ejecuta no se puede coger ni usar otra cosa.
2. 4 métodos tienen receta completa (espresso, V60, prensa francesa, moka); los otros 11 usan una preparación común (granos, vaso dosificador, dial de molienda, moler) más sus propias acciones. En todos, el primer paso es moler.
3. El dial de molienda tiene 7 posiciones, de extrafina a muy gruesa. Al hacer clic en el molino se pone solo en la correcta. También se puede elegir a mano: la correcta inicia el paso; la equivocada muestra cuál es, no avanza y resta propina.
4. Los objetos se pueden coger, lanzar, inclinar para servir y romper (física Rapier).

## Números
| Nombre | Valor | Unidad | Qué mirar en las pruebas |
|---|---|---|---|
| Altura de los ojos (`EYE`) | 1.65 | m | |
| Alcance (`REACH`) | 2.3 | m | Jugadores que no llegan a los objetos |
| Velocidad al caminar (`SPEED`) | 1.8 | m/s | Tiempo perdido caminando entre herramientas |
| Pasos por método | 3 (espresso, cafetera de filtro) o 4 (los demás) | clics | Si con tan pocos clics preparar a mano sigue interesando |
| Lo que tarda en ejecutarse una receta | 15 (espresso) a 36 (moka) | s | Esperas que se hacen largas; entra en el par de [Pedidos](../orders/design.md) |

## Historial
- 2026-12-16: escrita a partir del código actual.
- 2026-12-17: de 5–12 acciones con un clic cada una a 3 o 4 pasos de un clic (D-007).
