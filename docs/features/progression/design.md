# Progresión

**Status:** in progress · **Actualizado:** 2026-12-17 · [GDD](../../GDD.md) · [Implementación](implementation.md) · [Pruebas](testing.md)

Los 15 métodos se desbloquean uno tras otro. Un método nuevo se prepara a mano hasta que compras su máquina pro: la máquina pro convierte toda la receta en un paso y te deja comprar [Estaciones](../stations/design.md) de ese método. A lo largo de una partida, el espresso pasa de 3 pasos a pulsar un botón (principios 1 y 2).

## Reglas
1. Los métodos se desbloquean en este orden: Espresso, V60, Prensa francesa, Moka, Cafetera de filtro, Hario Switch, Café de vaquero, Café turco, Nel drip, Percoladora, Phin vietnamita, Sifón japonés, Cuccumella, Cold brew, Kyoto cold drip ([D-005](../../GDD.md#decisiones); del 5.º en adelante [ASSUMPTION]).
2. Solo se puede desbloquear el siguiente método bloqueado. El espresso viene desbloqueado.
3. La máquina pro de un método se puede comprar en cuanto está desbloqueado; sus estaciones, solo después de la máquina pro.
4. Con la máquina pro, la receta manual del método es un solo paso, el último gesto del método: pulsar el botón (espresso), verter el agua (V60), servir en la taza (prensa, moka) o el último paso de la receta en los 11 métodos de la isla (por ejemplo, abrir la válvula del Switch o colar el cold brew sobre el hielo). Lo anterior ya está hecho.
5. La tienda muestra el siguiente método bloqueado, en gris, con su precio, para que la meta siempre se vea (principio 3).

## Números
El método `i` es su posición en el orden (0 a 14). Todos en `TIER`, `kitchen/idle/config.js`.

| Nombre | Valor | Unidad | Qué mirar en las pruebas |
|---|---|---|---|
| Precio de la primera estación, nivel `i` (`stationBase × stationTierGrowth^i`) | 4 × 13^i | monedas | |
| Precio de desbloqueo (`unlockFactor`) | 30 × primera estación | monedas | Esperas entre métodos |
| Precio de la máquina pro (`rigFactor`) | 15 × primera estación (60 para espresso) | monedas | Unos 3 espressos a mano antes de la primera máquina pro |

Ritmo simulado (`node tools/idle-sim.mjs 12`, 4 × 30 min al día, jugador codicioso):

| Momento | Tiempo jugado |
|---|---|
| Máquina pro de espresso y primera estación | 2 min |
| 4.º método (moka) | 15 min |
| Primera cafetería nueva | 1 h |
| Los 15 métodos | 14 h (día 8) |

## Casos límite
- Una cafetería nueva bloquea todos los métodos menos el espresso y quita las máquinas pro; las estrellas se quedan.
- Desbloquear un método cuyo kit 3D falta (métodos de laboratorio sin escena completa): no debe entrar en el orden hasta que se pueda preparar.

## Preguntas abiertas
- ¿Un 6.º método el día 1 es suficiente novedad, o la primera partida debería ser más corta?
- ¿Deberían las máquinas pro sobrevivir a una cafetería nueva, como mejora permanente comprada con estrellas?

## Historial
- 2026-12-16: diseñada; números del simulador.
- 2026-12-16: en código para espresso (M1).
- 2026-12-17: nuevo orden (D-005); la regla 4 describe el último gesto de cada método.
- 2026-12-17: ritmo simulado otra vez con `rigSeconds` 15: moka a los 15 min, los 15 métodos el día 8.
- 2026-12-17: los 15 métodos con máquina pro (M3).
