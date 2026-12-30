# Vida de la cafetería

**Status:** in progress · **Actualizado:** 2026-12-23 · [GDD](../../GDD.md) · [Arquitectura](../../ARCHITECTURE.md) · [Implementación](implementation.md) · [Pruebas](testing.md)

Cinco cosas que dan motivos para volver y para seguir después del final: clientes a la vista, el especial del día, la hora punta, los logros y las empresas rivales que vienen después de la primera.

## Reglas

### Clientes
1. Los clientes del salón son los de los tickets del riel: sus reglas están en [el salón](../salon/design.md). El primero espera el pedido que tienes en la mano.
2. Su cara dice cuánto lleva esperando, medido contra el tiempo par del pedido: tranquilo, luego tamborilea (al llegar al par), luego cruza los brazos (al doble del par).
3. Al cobrar, el mozo le lleva la taza; se queda un rato y se va, contento si la propina pasó de la mitad.
4. Son solo imagen de lo que ya cuenta `cafe.js`: no pagan ni cambian nada. No estorban el paso y el clic los atraviesa.

### Especial del día
5. Una vez al día hay un pedido extra, de un método desbloqueado que cambia cada día. Cambia a medianoche, hora local.
6. Se toma con G o con su botón junto al riel: es un cuarto ticket, marcado, que va a la mano.
7. Paga `DAILY.pay` pedidos de su método, y un `DAILY.streak` más por cada día seguido anterior, hasta `DAILY.maxStreak` días.
8. Un pedido normal no lo gasta. Si cambias de ticket con el especial en la mano, vuelve a su botón.
9. Saltarse un día pone la racha a cero.

### Hora punta
10. Cada `RUSH.every` segundos de juego (al azar entre los dos valores) empieza una hora punta de `RUSH.lasts` segundos: todos los pedidos pagan ×`RUSH.pay`. Suena la campana y la pantalla lo dice con su cuenta atrás.
11. Solo cuenta el tiempo jugado: ni la ausencia ni el modo libre.
12. Se multiplica con el especial del día.

### Logros
13. Trece logros. Cada uno suma `FEAT.bonus` a todos los ingresos, para siempre: una cafetería nueva los conserva.
14. Al conseguir uno aparece junto a las monedas unos segundos y suena la campana. La tienda tiene una fila con su tarjeta.

### El lote de la caficultora
19. Cada `LOT.every` segundos de juego (al azar entre los dos valores) Beto trae un saco del mejor lote de la caficultora: los siguientes `LOT.orders` pedidos hechos a mano pagan ×`LOT.pay`. Lo dice junto a las monedas y una línea cuenta los que quedan.
20. Solo cuenta el tiempo jugado, con la cafetería abierta y con algún pedido ya pedido. Beto lo trae: no llega antes de que él vuelva ni después de firmar el contrato.
21. Se multiplica con la hora punta, la parte del día y el especial. No se guarda: al recargar, el saco empezado se pierde y el reloj del siguiente empieza de nuevo.

### La siguiente empresa
15. Con una empresa comprada, la tienda ofrece enfrentarse a la siguiente. Empieza de cero (su reloj, su compra, su torre) y vale `RIVAL.nextWorth` veces más que la anterior.
16. Cada empresa comprada multiplica los ingresos por `RIVAL.bonus`, y lo ya ganado se conserva al pasar a la siguiente.
17. Su torre es más dura: por cada empresa ya comprada, todos tienen más salud y pegan más ([La torre](../tower/design.md)).
18. Los nombres salen de `RIVALS`, en orden; al acabarse la lista vuelve a empezar con un número. Cada empresa tiene su propia [historia](../../../historia.md) (`STORY`, en el mismo orden), que se repite con los nombres.

22. Comprada la cuarta empresa, Beto explica por qué siempre hay otra (escena `endless`, una vez): el programa que era Brandt nunca se apagó y sigue fundando empresas solo. Queda en la tarjeta de la historia.

## Números
En `kitchen/idle/config.js`.

| Nombre | Valor | Qué mirar |
|---|---|---|
| `DAILY.pay` / `streak` / `maxStreak` | 10 / 0.1 / 7 | Con 7 días de racha paga 17 pedidos |
| `RUSH.every` / `lasts` / `pay` | 300–600 s / 60 s / ×2 | [ASSUMPTION] Una cada 5 a 10 min |
| `LOT.every` / `orders` / `pay` | 600–1200 s / 3 / ×3 | [ASSUMPTION] Sin medir en el simulador: unos 9 pedidos triples por hora jugada |
| `FEAT.bonus` | 0.02 | Los trece juntos: +26 % |
| `FEAT.regular` / `line` / `team` / `week` | 50 / 100 / 10 / 7 | pedidos / estaciones / personas / días |
| `RIVAL.nextWorth` | 10 000 | [ASSUMPTION] Sin medir en el simulador |

Los logros: espresso perfecto (propina completa y sin errores), 50 pedidos, servir en hora punta, 100 estaciones, 10 personas, una sucursal, los quince métodos, todas las mejoras, siete días de especial, una cafetería nueva, el piso 5 de una torre sin recibir un golpe, comprar una empresa.

## Casos límite
- Si el modelo de los clientes no carga, el riel sigue diciendo quién espera.
- El especial no se ofrece en modo libre.
- Un guardado anterior (versión 3) empieza sin logros, sin racha y con la primera empresa.
- Un guardado no puede traer más ventajas de torre que pisos despejados, ni logros que no existen.
- Cambiar el reloj del sistema hacia atrás no devuelve el especial de hoy si ya se sirvió ese día; hacia delante sí da el de mañana.

## Preguntas abiertas
- [ASSUMPTION] Nada de esto está en el simulador: los logros (+24 %), el especial y la hora punta aceleran la partida respecto a sus tiempos. Volver a medir.
- [ASSUMPTION] `RIVAL.nextWorth` sale de cálculo. Tras comprar la primera empresa las estrellas se disparan, así que la segunda puede llegar demasiado pronto o demasiado tarde.
- La cola de clientes cabe solo junto a la puerta: delante de la isla estorbaría al preparar.
- Los clientes son de sculta-3d ([D-012](../../GDD.md#decisiones)): se ven más simples que la cocina.
- El reloj del especial es el del sistema: adelantarlo da especiales de más. No se defiende contra eso.

## Pruebas
`tools/idle-tests.mjs`: empresas sucesivas, especial y racha, logros, guardado versión 4. `tools/kitchen-tests/extras.mjs` (23 comprobaciones): la cola y su cara, el especial con G, la hora punta, la tarjeta de logros, el anuncio de la radio, las mejoras en la cocina, la siguiente empresa y el modo libre.

## Historial
- 2026-12-23: diseñada y en código.
- 2026-12-29: el lote de la caficultora (reglas 19 a 21, [D-042](../../GDD.md#decisiones)), la explicación del modo sin fin (regla 22, D-046) y el logro «Vendido» (trece logros).
