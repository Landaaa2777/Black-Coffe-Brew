# Pedidos

**Status:** in progress · **Actualizado:** 2026-12-17 · [GDD](../../GDD.md) · [Implementación](implementation.md) · [Pruebas](testing.md)

Los pedidos de los clientes cuelgan como tickets de un riel sobre la barra. Coger un ticket carga su receta; terminar la preparación paga monedas y una propina por trabajar rápido y sin errores. Preparar a mano es el único ingreso al principio y vale la pena toda la partida, porque un pedido nunca paga menos de 30 segundos de los ingresos de la cafetería (principio 1).

## Reglas
1. El riel muestra 3 tickets, cada uno de un método desbloqueado; al menos uno es del último método desbloqueado [ASSUMPTION].
2. Hacer clic en un ticket carga la receta de ese método; la tecla T coge el siguiente ticket de otro método sin soltar el ratón. Un pedido a la vez; coger otro ticket devuelve el actual al riel, sin pago.
3. Un pedido paga `max(manualValue × valor por ciclo del método × su velocidad por hitos, incomeFloor × ingresos por segundo)`, × el bono de estrellas, más la propina.
4. Propina = `maxTip` × factor de rapidez, − 10 % por cada acción equivocada (por ejemplo, una molienda equivocada), nunca menos de 0 [ASSUMPTION].
   - El factor de rapidez vale 1 si terminas en el tiempo par o antes, y baja en línea recta hasta 0 en 2 × par.
   - Par = lo que tardan en ejecutarse los pasos (`runs`, medido por método) + pasos × `secondsPerStep`, o `rigSeconds` cuando el método ya tiene máquina pro.
5. Un ticket servido se reemplaza por uno nuevo a los 2 s [ASSUMPTION].

## Números
Todos en `ORDERS`, `kitchen/idle/config.js` ([D-003](../../GDD.md#decisiones)).

| Nombre | Valor | Unidad | Qué mirar en las pruebas |
|---|---|---|---|
| `manualValue` | 20 | ciclos de estación | Si preparar a mano compensa antes de la primera estación |
| `incomeFloor` | 30 | s de ingresos | Jugadores que dejan de preparar a mano al final de una partida |
| `maxTip` | 0.5 | parte del pago | Si la propina se nota o se ignora |
| `secondsPerStep` | 4 [ASSUMPTION] | s | Lo que tarda una persona en encontrar la herramienta y hacer clic; par demasiado justo o holgado |
| `rigSeconds` | 15 [ASSUMPTION] | s | Tiempo real de preparar un método con máquina pro |
| Tickets en el riel | 3 [ASSUMPTION] | tickets | |
| Espera para reponer | 2 [ASSUMPTION] | s | |

## Casos límite
- Romper la taza o el vaso a mitad de pedido: el pedido sigue abierto; aparece una taza nueva donde salen las tazas.
- Salir de la pestaña a mitad de preparación: el pedido queda guardado, pero el tiempo par vuelve a empezar.
- Un método que se bloquea otra vez al abrir cafetería nueva: sus tickets salen del riel.

## Preguntas abiertas
- [ASSUMPTION] La propina sale solo de la rapidez y los errores; la cocina aún no mide la extracción.
- ¿Deberían caducar los pedidos? Propuesta: no; el juego nunca castiga al jugador lento.

## Historial
- 2026-12-16: diseñada.
- 2026-12-16: en código para espresso (M1).
- 2026-12-17: tecla T; `rigSeconds` de 12 a 15 s, porque el V60 con máquina pro tarda 13 s incluso en la prueba automática.
- 2026-12-17: con un clic por paso (D-007), el par suma los segundos medidos de cada receta y `secondsPerStep` baja de 9 a 4. El espresso pasa de 45 a 27 s de par.
- 2026-12-21: con D-008 los `steps` vuelven a ser los pasos reales (5 a 12), así que el par sube: el espresso, de 27 a 35 s. Los `runs` se midieron antes de servir a mano: hay que volver a medirlos.
