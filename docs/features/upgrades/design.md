# Árbol de mejoras

**Status:** in progress · **Actualizado:** 2026-12-23 · [GDD](../../GDD.md) · [Arquitectura](../../ARCHITECTURE.md)

Nueve mejoras que se compran con monedas, una vez cada una y en orden: un sitio más donde gastar, con una elección (qué rama primero) que las estaciones no dan.

## Reglas
1. El árbol se abre desde una fila de la tienda («Mejoras»). Se cierra con Esc o B, o vuelve a la tienda con su botón.
2. Cada mejora se compra una sola vez y solo después de la que tiene encima. La primera, el molino de muelas, no necesita ninguna.
3. Bajo el molino hay cuatro ramas de dos mejoras: máquinas, mostrador, personas y noche.
4. Las mejoras del mismo tipo se multiplican entre sí.
5. Una cafetería nueva (prestigio) reinicia el árbol, igual que el personal y las sucursales.
6. Lo comprado se guarda al momento.

## Números
En `kitchen/idle/config.js` › `TECH`.

| Mejora | Necesita | Precio | Da |
|---|---|---|---|
| Molino de muelas | — | 400 | las estaciones ganan ×1.25 |
| Doble caldera | Molino de muelas | 30 000 | las estaciones ganan ×1.5 |
| Tostadora propia | Doble caldera | 5 000 000 | las estaciones ganan ×2 |
| Carta impresa | Molino de muelas | 20 000 | los pedidos a mano pagan ×1.5 |
| Tarjeta de fidelidad | Carta impresa | 2 000 000 | la propina completa ×2 (del 50 % al 100 %) |
| Escuela de baristas | Molino de muelas | 50 000 | cada persona aporta ×2 (del 1 % al 2 %) |
| Proveedor mayorista | Escuela de baristas | 8 000 000 | las estaciones cuestan un 15 % menos |
| Turno de noche | Molino de muelas | 40 000 | ingresos en ausencia ×1.5 (del 50 % al 75 %) |
| Caja fuerte más grande | Turno de noche | 4 000 000 | horas de ausencia que cuentan ×2 (de 8 a 16) |

## Casos límite
- Un pedido nunca paga menos de 30 s de ingresos: las mejoras de estaciones también suben ese suelo.
- Los ingresos en ausencia nunca pasan del 100 % de los de las estaciones.
- El reloj del rival no cambia con las mejoras de la noche: sigue contando 8 h a la mitad.
- Un guardado no puede saltarse el árbol: al cargar, una mejora sin la que necesita se descarta, igual que una que no existe.
- Un guardado anterior (versión 2) empieza sin mejoras.
- En pantallas estrechas las cuatro ramas van en dos columnas, sin las líneas de arriba.

## Preguntas abiertas
- [ASSUMPTION] Los precios salen de cálculo, no del simulador: `tools/idle-sim.mjs` no compra mejoras. Sus tiempos (primera cafetería nueva tras 1 h, mitad del mercado el día 4) son ahora un máximo; un jugador que compre mejoras irá más rápido. Falta enseñar al simulador a comprarlas y volver a medir.
- [ASSUMPTION] Reiniciar el árbol en cada cafetería nueva: ¿se siente como perder algo, o como volver a elegir? Sin probar con una persona.
- Las mejoras no se ven en la cocina. Un molino o una tostadora de verdad en la encimera sería el siguiente paso.

## Pruebas
`tools/idle-tests.mjs`: el orden y el precio, lo que da cada mejora, el guardado (ida y vuelta, versión 2, guardado dañado) y la cafetería nueva. `tools/kitchen-tests/upgrades.mjs` (15 comprobaciones): la fila de la tienda, el árbol, comprar con un clic, los ingresos, las teclas, la vuelta a la página y una pantalla estrecha.

## Historial
- 2026-12-23: diseñado y en código.
