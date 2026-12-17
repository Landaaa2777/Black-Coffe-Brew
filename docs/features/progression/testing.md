# Progresión: pruebas

**Actualizado:** 2026-12-17 · [Diseño](design.md) · [Implementación](implementation.md)

## Criterios de aceptación
- [x] Los métodos solo se desbloquean en orden. *(`tools/idle-tests.mjs` › methods unlock in order)*
- [x] Las estaciones necesitan la máquina pro, la máquina pro necesita el método, y nada se compra sin monedas suficientes. *(`tools/idle-tests.mjs` › stations need the rig, the rig needs the method, and nothing is bought on credit)*
- [x] La máquina pro baja el par al tiempo de máquina pro (`rigSeconds`). *(`tools/idle-tests.mjs` › the rig shortens par to the rig time)*
- [x] Tras 3 espressos a mano, la tienda (tecla B) vende la máquina pro (60) y una estación; la receta siguiente tiene un solo paso y se paga. *(`tools/kitchen-tests/cafe.mjs`, 2026-12-16: Chrome sin ventana, 1600×900, bloqueo de ratón simulado)*
- [x] La máquina pro sigue puesta tras recargar la página. *(`tools/kitchen-tests/cafe.mjs`, misma ejecución)*
- [ ] El ritmo real se parece al simulado (máquina pro a los 2 min). *(no probado: hace falta una persona jugando)*
- [x] V60, prensa francesa y moka se desbloquean en la tienda, se compra su máquina pro y su receta pasa a un solo paso que se paga. *(`tools/kitchen-tests/cafe-methods.mjs`, 2026-12-17: Chrome sin ventana, 1600×900, bloqueo de ratón simulado)*
- [x] Los 11 métodos de la isla salen en la tienda, y con máquina pro su receta es un solo paso que se paga con propina. *(`tools/kitchen-tests/cafe-island.mjs`, 2026-12-17: cada uno desbloqueado y comprado por código; la tienda solo se comprueba a la vista)*
- [x] Un método de la isla (café turco) se prepara a mano desde un ticket y se paga. *(misma prueba; las 11 recetas completas, sin cobro, en `tools/kitchen-tests/methods.mjs`)*

## Comprobaciones a mano
1. Partida nueva: la tienda muestra "Espresso rig · 60" desactivado y "Pour over" con su precio.
2. Con 60 monedas: comprar la máquina pro, pulsar Enter: el portafiltro ya está en la cafetera y la receta tiene un paso.

## Historial
- 2026-12-16: criterios escritos.
- 2026-12-17: criterios de M2.
- 2026-12-17: criterios de M3.
