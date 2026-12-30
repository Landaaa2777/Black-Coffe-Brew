# Clientes más difíciles: pruebas

**Actualizado:** 2026-12-26 · [Diseño](design.md) · [Implementación](implementation.md)

## Criterios de aceptación
- [x] La cola crece con la reputación; la paciencia y su mínimo; lo que cambia cada condición; una condición como mucho. (`tools/idle-tests.mjs`)
- [x] El crítico: mucha reputación con la taza perfecta, ninguna con menos. (`tools/idle-tests.mjs`)
- [x] El infiltrado: sus señales no mienten en 300 sorteos; echarlo, servirlo, echar a una persona sin bajar de nivel. (`tools/idle-tests.mjs`)
- [x] En la cocina: la escena de Beto, tres a cinco tickets, condición y crítico en el ticket, V y N, el infiltrado servido, el cliente que se va y el pedido siguiente. (`tools/kitchen-tests/guests.mjs`, 19 comprobaciones, Chrome sin ventana)
- [ ] La dificultad sube sin agobiar. *(no probado: hace falta una persona jugando)*

## Historial
- 2026-12-26: criterios escritos y ejecutados con Chrome sin tarjeta gráfica.
- 2026-12-29: `guests.mjs` comprueba que irse no quita reputación en el momento y que el aviso habla de la queja; 19/19.
- 2026-12-30: `direct.mjs` decía todavía que irse quitaba reputación en el momento; ahora comprueba la queja para el cierre (D-035); 15/15. `guests.mjs` 19/19.
