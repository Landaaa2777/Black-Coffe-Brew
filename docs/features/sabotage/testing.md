# Sabotajes y logística: pruebas

**Actualizado:** 2026-12-25 · [Diseño](design.md) · [Implementación](implementation.md)

## Criterios de aceptación
- [x] Logística (precios, niveles, lo que da, cafetería nueva, guardado); cuándo hay sabotajes, ritmo y favorito; cada sabotaje con su respuesta y su prueba; una escena de Beto por tipo. (`tools/idle-tests.mjs`)
- [x] En la cocina: la tarjeta, el aviso, la escena, el corte pagado con K, el inspector con y sin prueba, el apagón, el guardado y la tarjeta de la historia. (`tools/kitchen-tests/sabotage.mjs`, 20 comprobaciones, Chrome sin ventana)
- [ ] Jugado por una persona durante una sesión larga. *(no probado)*

## Historial
- 2026-12-25: criterios escritos; `idle-tests` y `sabotage.mjs` (20/20) ejecutadas con Chrome sin tarjeta gráfica.
