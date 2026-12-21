# Estaciones

**Status:** in progress · **Actualizado:** 2026-12-17 · [GDD](../../GDD.md) · [Implementación](implementation.md) · [Pruebas](testing.md)

Una estación es un juego de herramientas de un método que prepara solo, una y otra vez, y echa monedas en la caja. Las estaciones están a la vista, en dos repisas, así que la cocina se llena a medida que crece la cafetería, y siguen preparando mientras no estás (principios 3 y 4).

## Reglas
1. Una estación del método `i` termina un ciclo cada `cycle` segundos y paga su `value`, × el bono de estrellas.
2. Cada estación comprada cuesta `stationGrowth` × la anterior del mismo método.
3. Tener una cantidad de hito de estaciones de un método reduce a la mitad el tiempo de ciclo de ese método, una vez por hito.
4. En 3D, la primera estación de cada método aparece como un kit clonado; las demás se muestran como un número en una tarjeta delante de ella. Las 15 van en dos repisas en la pared detrás de la isla, en orden de desbloqueo ([D-006](../../GDD.md#decisiones)): el extremo izquierdo de la encimera, donde iban los cuatro primeros, lo ocupa ahora el kit de la cafetera de filtro. Las repisas se ven vacías desde el principio: cada hueco es una meta (principio 3).
5. Fuera del juego, las estaciones ganan `efficiency` × sus ingresos durante `capHours` como máximo. Una hora de guardado en el futuro cuenta como ahora (no paga nada).
6. Al volver, un resumen muestra las monedas ganadas fuera antes de seguir jugando.

## Números
Todos en `TIER`, `MILESTONES` y `OFFLINE`, `kitchen/idle/config.js`.

| Nombre | Valor | Unidad | Qué mirar en las pruebas |
|---|---|---|---|
| Ciclo, nivel `i` (`cycleBase × cycleGrowth^i`) | 3 × 1.5^i (de 3 s a 875 s) | s | Que los niveles lentos se sientan idle, no atascados |
| Valor por ciclo, nivel `i` (`valueBase × valueGrowth^i`) | 7^i | monedas | |
| Crecimiento del precio (`stationGrowth`) | 1.12 | × por estación | Demasiadas compras baratas al principio |
| Hitos | 10, 25, 50, 100, 150, 200, 300, 400 | estaciones | Jugadores apuntando al siguiente |
| `efficiency` sin conexión | 0.5 | parte | |
| `capHours` sin conexión | 8 | h | |

## Casos límite
- Los ingresos pueden pasar de 2^53 al final de una partida; los números siguen siendo doubles (hasta ~1.8 × 10^308). No se esperan valores mayores en una semana de juego, pero el guardado rechaza NaN e infinito.
- Los números se muestran con K, M, B, T, Qa… y se redondean antes de elegir el sufijo (nada de "1000.0K").

## Preguntas abiertas
- Ninguna por ahora.

## Historial
- 2026-12-16: diseñada; números del simulador.
- 2026-12-16: en código para espresso (M1).
- 2026-12-17: un kit por método con el número en una tarjeta (M2).
- 2026-12-17: las otras 11 estaciones, en dos repisas (M3, D-006).
- 2026-12-21: las cuatro de la encimera pasan también a las repisas: con el repositorio original, ahí está el kit de la cafetera de filtro.
