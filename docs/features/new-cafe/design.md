# Nueva cafetería

**Status:** in progress · **Actualizado:** 2026-12-30 · [GDD](../../GDD.md) · [Implementación](implementation.md) · [Pruebas](testing.md)

Cuando el crecimiento se estanca, abres la próxima sucursal de tu compañía, Black Coffe Brew, y vas tú a ponerla en marcha ([D-051](../../GDD.md#decisiones)): empiezas otra vez con espresso, pero tus estrellas suben todos los ingresos para siempre y llegas más rápido y más lejos que la vez anterior.

## Reglas
1. Las estrellas salen de las monedas ganadas en toda la vida del guardado: ⌊√(total / `starScale`)⌋ ([D-004](../../GDD.md#decisiones)).
2. Cada estrella suma `bonusPerStar` a todos los ingresos: estaciones y pedidos. Las primeras `full` cuentan enteras; pasadas esas, el total que cuenta es `full` × (estrellas / `full`)^`fade` ([D-029](../../GDD.md#decisiones)).
3. Se puede abrir con `minStars` estrellas o más, y solo si da más estrellas que las actuales.
4. En la cafetería nueva empiezas sin monedas, métodos, máquinas pro ni estaciones. Se conservan las estrellas, el total de toda la vida, la reputación, la logística de Beto y la **cafetera** con sus accesorios ([D-036](../../GDD.md#decisiones)).
5. La tienda muestra la fila "The next branch" desde la primera estrella: cuántas estrellas da, o cuántas monedas faltan (principio 3). Antes de abrir se pide confirmación.
6. **La cafetería que dejas sigue abierta, como sucursal de la compañía** ([D-025](../../GDD.md#decisiones), [D-051](../../GDD.md#decisiones)): así la nombran la tienda, el mapa de la ciudad, Beto y Don Anselmo. Paga una **renta** por segundo: `LOCAL.rent` de lo que ganaban sus estaciones al dejarla, sin contar las rentas que ella cobraba ni un sabotaje en curso. La renta entra desde el primer segundo, también mientras estás fuera.
7. **Su gente se queda** en ese local. En el nuevo contratas desde cero y al precio inicial. Todos cuentan para la salud en [la torre](../tower/design.md).
8. **Encargada:** si había alguien contratado, una de esas personas queda al mando. Un local sin nadie paga `LOCAL.noLead` de su renta, hasta que mandas a una persona de tu equipo actual desde la tarjeta "The city".
9. Las **rutas** de Beto suben la renta igual que las estaciones.
10. **Sabotaje «problemas en los locales»:** solo con algún local dejado. Para toda la renta `SABOTAGE.locals.lasts` segundos, o hasta que mandas a Beto (tecla K, gratis). Nunca cierra un local ni te lo quita. Ver [Sabotajes](../sabotage/design.md).
11. Los locales no se pierden nunca. Pasados `LOCAL.kept`, los dos más antiguos se cuentan como uno, con su renta y su gente sumadas.
12. **Algo más en cada local:** desde la segunda cafetería hay un segundo piso, que abre con una máquina a la altura. Reglas y números en [Reputación y cafeteras](../reputation/design.md) (regla 11). La confirmación de la tienda avisa de que la cafetera va contigo, y al abrir se dice si el segundo piso está abierto o qué máquina pide.

## Números
En `PRESTIGE` y `LOCAL`, `kitchen/idle/config.js`.

| Nombre | Valor | Unidad | Qué mirar en las pruebas |
|---|---|---|---|
| `starScale` | 5 × 10^7 | monedas | La primera cafetería nueva, tras 1 h de juego |
| `bonusPerStar` | 0.1 | parte de los ingresos por estrella | |
| `full` / `fade` | 100 / 0.5 | estrellas / exponente | Los 15 métodos hacia el día 7 |
| `minStars` | 5 | estrellas | Que la primera vez se note: +50 % |
| `LOCAL.rent` | 0.01 | parte de los ingresos de las estaciones | Simulador: primera empresa a las 4 h 00 (sin renta, 4 h 43) |
| `LOCAL.noLead` | 0.5 | parte de la renta | |
| `LOCAL.kept` | 40 | locales en la lista | |
| `SABOTAGE.locals.lasts` | 240 | s | |

El jugador simulado espera a doblar sus estrellas; el juego no lo exige.

## Casos límite
- Abrir con un pedido a medias: ese pedido se descarta sin pagar, y el primero de la cafetería nueva empieza en cuanto termina la animación en curso.
- "Start over" borra también las estrellas; lo avisa antes.

- Abrir sin nadie contratado: el local queda sin encargada.
- La renta no cuenta para lo que paga un pedido a mano: ese pago mira solo las estaciones de la cafetería actual.
- Abrir durante un apagón o un corte: la renta se calcula como si no lo hubiera.
- Un guardado anterior (versión 7) no tiene locales: los que dejó ya estaban cerrados.

## Preguntas abiertas
- [ASSUMPTION] La historia proponía 5 % de renta. Con 5 % el simulador compraba la primera empresa a las 3 h 36 (más de una hora antes) y al tercer día iba por la cafetería 26 en vez de la 10; con 1 % va por la 13. Sigue siendo un jugador que no falla: falta probar con una persona.
- La encargada no se elige ni tiene cara: es una de las contratadas. Su nombre y el del local salen del [mapa](../city/design.md).
- El sabotaje de los locales para la renta de todos a la vez, no la de uno.
- El final se dispara: desde la cafetería 10 más o menos, las estrellas se doblan con cada una. Ver los riesgos del [GDD](../../GDD.md#preguntas-abiertas).
- ¿Debe la tienda aconsejar cuándo conviene abrir (por ejemplo, al doblar las estrellas)?

## Historial
- 2026-12-17: diseñada y en código (M3).
- 2026-12-26: la cafetería que dejas sigue abierta: renta, personal, encargada (reglas 6 a 11).
- 2026-12-30: los textos hablan de sucursales de Black Coffe Brew ([D-051](../../GDD.md#decisiones)): la fila es "The next branch" y las cafeterías dejadas son "your branches". Ni las reglas ni los números cambian.
