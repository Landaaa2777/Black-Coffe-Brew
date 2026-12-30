# Sabotajes y logística: pruebas

**Actualizado:** 2026-12-25 · [Diseño](design.md) · [Implementación](implementation.md)

## Criterios de aceptación
- [x] Logística (precios, niveles, lo que da, cafetería nueva, guardado); cuándo hay sabotajes, ritmo y favorito; cada sabotaje con su respuesta y su prueba; una escena de Beto por tipo. (`tools/idle-tests.mjs`)
- [x] En la cocina: la tarjeta, el aviso, la escena, el corte pagado con K, el inspector con y sin prueba, el apagón, el guardado y la tarjeta de la historia. (`tools/kitchen-tests/sabotage.mjs`, 20 comprobaciones, Chrome sin ventana)
- [x] Robots reciclados: cada empresa comprada es una cuadrilla que cuenta como un nivel más de Rutas, sobrevive a una cafetería nueva y al guardado. (`tools/idle-tests.mjs` › the robots of a tower that was won carry for Beto: a level of Routes each, and they never brew)
- [ ] El robot que carga cajas en el almacén. *(sin prueba automática: visto en una foto del navegador el 2026-12-29, de pie a su altura y con la caja en las manos)*
- [ ] Jugado por una persona durante una sesión larga. *(no probado)*

## Historial
- 2026-12-25: criterios escritos; `idle-tests` y `sabotage.mjs` (20/20) ejecutadas con Chrome sin tarjeta gráfica.
- 2026-12-30: `sabotage.mjs` fallaba 18/20: al cerrar la tarjeta de logística Don Anselmo dice su consejo de la primera compra (versión 0.24) y, como solo suena una escena a la vez, la de Beto no empezaba. La prueba ahora escucha primero a Don Anselmo; 20/20 con Chrome sin tarjeta gráfica.
