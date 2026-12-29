# Árbol de mejoras

**Status:** in progress · **Actualizado:** 2026-12-29 · [GDD](../../GDD.md) · [Arquitectura](../../ARCHITECTURE.md) · [Implementación](implementation.md) · [Pruebas](testing.md)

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
| Molino de muelas | — | 400 | las estaciones ganan ×1.12 |
| Doble caldera | Molino de muelas | 30 000 | las estaciones ganan ×1.22 |
| Tostadora propia | Doble caldera | 5 000 000 | las estaciones ganan ×1.41 |
| Carta impresa | Molino de muelas | 20 000 | los pedidos a mano pagan ×1.22 |
| Tarjeta de fidelidad | Carta impresa | 2 000 000 | la propina completa ×1.41 (del 50 % al 70 %) |
| Escuela de baristas | Molino de muelas | 50 000 | cada persona aporta ×1.41 (del 1 % al 1.41 %) |
| Proveedor mayorista | Escuela de baristas | 8 000 000 | las estaciones cuestan un 8 % menos |
| Turno de noche | Molino de muelas | 40 000 | ingresos en ausencia ×1.22 (del 50 % al 61 %) |
| Caja fuerte más grande | Turno de noche | 4 000 000 | horas de ausencia que cuentan ×1.41 (de 8 a 11.3) |

## Casos límite
- Un pedido nunca paga menos de 30 s de ingresos: las mejoras de estaciones también suben ese suelo.
- Los ingresos en ausencia nunca pasan del 100 % de los de las estaciones.
- El reloj del rival no cambia con las mejoras de la noche: sigue contando 8 h a la mitad.
- Un guardado no puede saltarse el árbol: al cargar, una mejora sin la que necesita se descarta, igual que una que no existe.
- Un guardado anterior (versión 2) empieza sin mejoras.
- En pantallas estrechas las cuatro ramas van en dos columnas, sin las líneas de arriba.

## Preguntas abiertas
- Los precios salen de cálculo; lo que da cada mejora, del simulador. `tools/idle-sim.mjs` compra el árbol (las mejoras que rinden, por lo que tardan en pagarse; las otras, cuando cuestan un tercio de la caja) y `--no-tech` lo deja fuera para comparar. Con los multiplicadores del primer diseño (×1.25, ×1.5, ×2; 15 % menos) la partida iba unas tres veces más rápido que sin árbol, así que cada uno pasó a su raíz cuadrada ([D-039](../../GDD.md#decisiones)). Tiempos de juego, 4 × 30 min al día, jugador que no falla:

  | Momento | Sin árbol | Árbol del primer diseño | Árbol de ahora |
  |---|---|---|---|
  | Primera cafetería nueva | 1 h | 39 min | 53 min |
  | Mitad del mercado | 3 h 43 (día 2) | 1 h 09 (día 1) | 1 h 58 (día 1) |
  | Primera empresa comprada | 6 h 30 (día 4) | 2 h (empieza el día 2) | 3 h 30 (día 2) |
  | Los 15 métodos | 11 h 37 (día 6) | 3 h 18 (día 2) | 6 h 01 (día 4) |

  Subir los precios apenas frena (con el primer diseño, ×100: empresa comprada a las 3 h 12; ×1000: a las 4 h 14), porque lo que acelera es lo que dan. Con la raíz y además precios ×100 la compra pasaba a las 4 h 55 (día 3), pero el molino costaba 40 000: se descartó para no cambiar el comienzo. [ASSUMPTION] El árbol sigue adelantando la compra del día 4 al 2 para un jugador que no falla; falta ver cuánto con una persona.
- [ASSUMPTION] Reiniciar el árbol en cada cafetería nueva: ¿se siente como perder algo, o como volver a elegir? Sin probar con una persona.
- Las mejoras compradas ya se ven en la cocina (`kitchen/idle/upgrades.js`), pero son solo imagen: no se usan ni se cogen.

## Pruebas
`tools/idle-tests.mjs`: el orden y el precio, lo que da cada mejora, el guardado (ida y vuelta, versión 2, guardado dañado) y la cafetería nueva. `tools/kitchen-tests/upgrades.mjs` (15 comprobaciones): la fila de la tienda, el árbol, comprar con un clic, los ingresos, las teclas, la vuelta a la página y una pantalla estrecha.

## Historial
- 2026-12-23: diseñado y en código.
- 2026-12-29: el simulador compra el árbol; tiempos medidos con y sin él en «Preguntas abiertas». Cada mejora da la raíz cuadrada de lo que daba (D-039).
