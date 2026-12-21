# Nueva cafetería

**Status:** in progress · **Actualizado:** 2026-12-17 · [GDD](../../GDD.md) · [Implementación](implementation.md) · [Pruebas](testing.md)

Cuando el crecimiento se estanca, abres una cafetería nueva: empiezas otra vez con espresso, pero tus estrellas suben todos los ingresos para siempre y llegas más rápido y más lejos que la vez anterior.

## Reglas
1. Las estrellas salen de las monedas ganadas en toda la vida del guardado: ⌊√(total / `starScale`)⌋ ([D-004](../../GDD.md#decisiones)).
2. Cada estrella suma `bonusPerStar` a todos los ingresos: estaciones y pedidos.
3. Se puede abrir con `minStars` estrellas o más, y solo si da más estrellas que las actuales.
4. Se pierden monedas, métodos, máquinas pro y estaciones. Se conservan las estrellas y el total de toda la vida.
5. La tienda muestra la fila "A new café" desde la primera estrella: cuántas estrellas da, o cuántas monedas faltan (principio 3). Antes de abrir se pide confirmación.

## Números
En `PRESTIGE`, `kitchen/idle/config.js`.

| Nombre | Valor | Unidad | Qué mirar en las pruebas |
|---|---|---|---|
| `starScale` | 5 × 10^7 | monedas | La primera cafetería nueva, tras 1 h de juego |
| `bonusPerStar` | 0.1 | parte de los ingresos por estrella | |
| `minStars` | 5 | estrellas | Que la primera vez se note: +50 % |

El jugador simulado espera a doblar sus estrellas; el juego no lo exige.

## Casos límite
- Abrir con un pedido a medias: ese pedido se descarta sin pagar, y el primero de la cafetería nueva empieza en cuanto termina la animación en curso.
- "Start over" borra también las estrellas; lo avisa antes.

## Preguntas abiertas
- El final se dispara: desde la cafetería 10 más o menos, las estrellas se doblan con cada una. Ver los riesgos del [GDD](../../GDD.md#preguntas-abiertas).
- ¿Debe la tienda aconsejar cuándo conviene abrir (por ejemplo, al doblar las estrellas)?

## Historial
- 2026-12-17: diseñada y en código (M3).
