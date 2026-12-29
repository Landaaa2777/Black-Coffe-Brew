# Clientes más difíciles

**Status:** in progress · **Actualizado:** 2026-12-29 · [GDD](../../GDD.md) · [Implementación](implementation.md) · [Pruebas](testing.md) · [Historia](../../../historia.md)

Preparar sigue igual de sencillo. Lo que sube, con la [reputación](../reputation/design.md), es la cola: más tickets, pedidos con condición, clientes que se cansan, un crítico y los infiltrados del rival. Es el paso 6 de la [historia](../../../historia.md) y cambia D-018 ([D-026](../../GDD.md#decisiones)).

## Reglas
1. **Cola:** tres tickets; cuatro y cinco con la reputación de `GUESTS.queue`. En la cocina se ven hasta cinco personas.
2. **Quién pide:** desde la reputación `condRep`, cada ticket nuevo lleva un cliente: normal, crítico o infiltrado. El especial del día no lleva ninguno.
3. **Condición:** un cliente normal puede traer una (`condChance`), nunca dos. Se lee en el ticket.
   - **Doble:** paga más, deja menos margen para la propina.
   - **Para llevar:** menos margen todavía, paga algo más.
   - **Sin prisa pero perfecto:** el doble de margen; con un error que la máquina no perdone, no hay propina.
4. **Prueba del vaso:** un cliente con un café del rival; reglas en [El día](../day/design.md).
5. **Paciencia:** desde la reputación `patience.rep`, el cliente en mano se va sin pagar si espera más de `patience.pars` veces el margen de su pedido. Baja `perCafe` por cada [cafetería dejada](../new-cafe/design.md), con un mínimo. El siguiente pedido espera en pantalla hasta que se toma. Una escena de diálogo no cuenta. En el momento no pierdes nada más: queda como queja y pesa en la reputación al [cerrar caja](../day/design.md) ([D-035](../../GDD.md#decisiones)).
6. **El crítico:** se ve en el ticket. Con la propina completa da `critic.gain` de reputación; con menos, ninguna.
7. **El infiltrado:** un robot del rival, mientras haya rival que actúe (los mismos requisitos que los [sabotajes](../sabotage/design.md)) y desde la reputación `spy.rep`. No se ve en el ticket.
8. **Mirar (V):** muestra tres señales del cliente que tienes delante: si parpadea, cómo pide, cómo paga. Un infiltrado tiene dos o tres raras; una persona, una como mucho. **Las señales no mienten nunca.**
9. **Echar (N, mientras miras):** si era un infiltrado, Beto guarda una prueba y ganas reputación. Si era una persona, pierdes `spy.wrong` puntos de reputación, sin bajar nunca del nivel alcanzado.
10. **Servir a un infiltrado:** paga como cualquiera, pero el reloj del rival adelanta `spy.ahead` segundos.
11. Beto lo explica una vez, en una escena, en cuanto pueden empezar a venir.
12. La empresa cuyo sabotaje preferido es el infiltrado (la cuarta) los manda el doble de veces (`spy.liked`).

## Números
En `GUESTS`, `kitchen/idle/config.js`. Todos son [ASSUMPTION]: el simulador no juega a los clientes.

| Nombre | Valor | Unidad | Qué mirar en las pruebas |
|---|---|---|---|
| `queue` | 3 y 6 | reputación | Cuarto y quinto ticket |
| `condRep` / `condChance` | 1 / 0.3 | reputación / proporción | |
| Doble | margen ×0.8, pago ×1.5 | | |
| Para llevar | margen ×0.7, pago ×1.2 | | |
| Sin prisa pero perfecto | margen ×2, pago ×1.2 | | Un error: sin propina |
| `patience` | desde reputación 3; 4 márgenes, −0.15 por cafetería, mínimo 2.5 | | Con máquina pro: 75 s en la primera cafetería |
| `critic` | desde reputación 4; 6 % de los tickets; +15 | | |
| `spy.chance` / `liked` | 0.07 / 0.14 | proporción de tickets | |
| `spy.gain` / `wrong` / `ahead` | 5 / 10 / 120 | puntos / puntos / s | |
| `spy.quirk` | 0.25 | personas con una señal rara | |

## Casos límite
- Coger otro ticket (T) no cambia quién hay detrás de cada uno.
- Preparar un método distinto del ticket en mano lo convierte en un pedido sin cliente especial.
- Con la compra del rival ya pagada, servir a un infiltrado no adelanta nada.
- Echar a un cliente con el pedido a medias: el pedido se descarta sin pagar.

## Preguntas abiertas
- La reputación baja por dos cosas: echar a una persona y las quejas del cierre. Nunca por debajo de cero.
- El infiltrado no se distingue en la cocina 3D: las señales solo salen en la tarjeta de la tecla V. La historia hablaba también del vaho en invierno; no hay invierno.
- El margen de paciencia no cuenta el tiempo con la tienda abierta como pausa: el cliente se puede ir mientras compras.
- Las condiciones no cambian la receta: «doble» no pide dos tazas.
- Decidido el 2026-12-29: el cliente que se cansa se va sin pagar; la reputación baja al cierre, no en el momento.

## Historial
- 2026-12-26: diseñada y en código.
- 2026-12-29: el cliente que se va queda como queja para el cierre (D-035).
