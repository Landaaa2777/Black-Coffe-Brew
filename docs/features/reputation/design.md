# Reputación y cafeteras

**Status:** in progress · **Actualizado:** 2026-12-26 · [GDD](../../GDD.md) · [Implementación](implementation.md) · [Pruebas](testing.md) · [Historia](../../../historia.md)

La reputación es la experiencia del juego: sube con lo que haces a mano y nunca se pierde. Abre las cinco cafeteras de la barra y los niveles de la [logística](../sabotage/design.md). Es el paso 4 de la [historia](../../../historia.md) ([D-024](../../GDD.md#decisiones)).

## Reglas
1. **Reputación:** un número de puntos que solo sube y no se gasta. Se muestra como nivel, con una barra, bajo las monedas. Una cafetería nueva la conserva.
2. **De dónde sale:** un pedido servido a mano da `REP.order`, y `REP.full` más si lleva la propina completa; abrir una cafetería nueva, `REP.cafe`; un sabotaje respondido, `REP.sabotage`; un piso de torre despejado, `REP.floor`. Las estaciones no dan nada.
3. **Niveles:** el nivel n se alcanza con `REP.step` × n × (n + 1) / 2 puntos. Al subir, la caja lo dice y avisa si ya se puede comprar una cafetera.
4. **Cafeteras:** cinco modelos (`MACHINES`), comprados en orden con monedas. Cada uno pide un nivel de reputación; el quinto, además, una empresa comprada. Cada modelo conserva lo que daban los anteriores.
5. **Qué dan:** más margen de tiempo antes de que baje la propina (`par`), que el pedido a mano pague más (`pay`) y errores que la propina perdona (`forgive`). No cambian los pasos ni los tiempos de la receta en la cocina.
6. **Accesorios:** tres por máquina (`MACHINE.fittings`), los mismos en todos los modelos, comprados en orden. Cada uno da `MACHINE.fitPar` más de margen. Una máquina nueva llega sin ellos.
7. **Al abrir cafetería nueva:** vuelves a la palanca y sin accesorios. Un modelo que ya compraste alguna vez cuesta `MACHINE.again` de su precio; la reputación ya la tienes.
8. **Logística:** cada nivel de una línea de Beto pide la reputación de `LOGISTICS.rep`.
9. Las cafeteras conviven con el [árbol de mejoras](../upgrades/design.md): sus bonos se multiplican.

## Números
En `kitchen/idle/config.js` (`REP`, `MACHINES`, `MACHINE`, `LOGISTICS.rep`). Medidos con `node tools/idle-sim.mjs 7` (4 sesiones de 30 min al día, jugador que no falla).

| Nombre | Valor | Unidad | Qué mirar en las pruebas |
|---|---|---|---|
| `REP.step` | 25 | puntos | Niveles 1, 2, 4, 7, 10 a los 25, 75, 250, 700 y 1375 puntos |
| `REP.order` / `full` | 1 / 1 | puntos | Nivel 2 con unos 40 pedidos |
| `REP.cafe` / `sabotage` / `floor` | 10 / 5 / 5 | puntos | Una torre entera: 50 |
| Semiautomática | reputación 2 · 500K · margen ×1.25 | | Simulador: a los 23 min |
| Dos grupos | reputación 4 · 500M · pedidos ×1.5 | | Simulador: a 1 h 51 |
| Multicaldera | reputación 7 · 1T · perdona un error | | Simulador: a 5 h 07, tras la primera empresa (4 h 43) |
| Competición | reputación 10 y una empresa · 1Qa · margen ×1.5, pedidos ×2.5 | | Simulador: a 7 h 30 |
| `MACHINE.fitPar` | 0.08 | proporción por accesorio | ×1.24 con los tres |
| `MACHINE.fitPrice` | 0.1 / 0.3 / 0.9 | del precio del modelo | En la palanca: 2K, 6K, 18K |
| `MACHINE.again` | 0.5 | del precio | |
| `LOGISTICS.rep` | 0, 1, 3, 5, 8 | reputación | Para los niveles 1 a 5 |

## Casos límite
- Un guardado anterior (versión 6) recibe la reputación de sus pedidos servidos y de los pisos despejados, y la palanca.
- El mejor modelo comprado se conserva para siempre; el guardado no admite un modelo mejor que ese.
- Con dos errores, la multicaldera perdona uno: la propina baja un 10 %, no un 20 %.
- La reputación sube también con un pedido sin propina.
- Los puntos de un piso de torre se dan una sola vez por piso.

## Preguntas abiertas
- [ASSUMPTION] Con cafeteras y rutas el simulador compra la primera empresa a las 4 h 43 de juego; antes eran 5 h 30. Es un jugador que no falla y lo compra todo al instante; falta probar con una persona.
- [ASSUMPTION] La historia situaba la reputación 4 hacia la sexta cafetería; en el simulador llega en la segunda. Los niveles van por pedidos, no por cafeterías: revisar si se quiere más lento.
- Las cafeteras no aceleran la preparación de verdad: los pasos de la cocina son los mismos con todas. Dan margen, pago y perdón. «Dos pedidos a la vez» es hoy un ×1.5 del pago.
- El modelo 3D de la barra no cambia con la máquina comprada.
- Los tres accesorios son los mismos para los cinco modelos; la historia pedía tres propios de cada uno.
- [Por confirmar](../../../historia.md#decisiones-por-confirmar): si al mudarte la máquina se queda (como está) o va contigo, y si las cafeteras sustituyen a la rama de máquinas del árbol.
- La reputación aún no abre los clientes difíciles (paso 6) ni sube con los habituales.

## Historial
- 2026-12-26: diseñada y en código.
