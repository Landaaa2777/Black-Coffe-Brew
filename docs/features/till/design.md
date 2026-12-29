# Caja registradora y sensación de juego

**Status:** in progress · **Actualizado:** 2026-12-23 · [GDD](../../GDD.md) · [Arquitectura](../../ARCHITECTURE.md) · [Implementación](implementation.md) · [Pruebas](testing.md)

La tienda tiene un sitio en la cocina: una caja registradora en la isla. Y cobrar se nota: suena, saltan monedas y el número sube junto a las monedas de la pantalla.

## Reglas
1. Un clic en la caja abre la tienda, igual que la tecla B. Solo si la caja es lo primero bajo la mira y no llevas nada en la mano.
2. En modo libre no hay tienda: el clic no hace nada.
3. Al servir un pedido pagado: suena la campana, el cajón sale y saltan de 3 a 12 monedas, más cuanto mejor fue la propina. Junto a las monedas sube «+lo cobrado» y, si hubo propina, «propina +x».
4. Al comprar algo en la tienda: suena una moneda y el precio baja junto a las monedas («−precio»).
5. Cada estación a la vista suelta una nube de vapor cuando su taza se llena (al 85 % de su ciclo).
6. Con «reducir movimiento» activado en el sistema, los números aparecen y se desvanecen sin moverse.

## Números
En `kitchen/idle/till.js`: sitio de la caja (`PLACE`), recorrido y ritmo del cajón (`DRAWER`), monedas a la vez (`COINS`). En `kitchen/idle/stations.js`: nubes a la vez (`PUFFS`) y su vida, subida y tamaño (`PUFF`).

## Casos límite
- La caja va al fondo de la isla ([D-014](../../GDD.md#decisiones)): delante tapaba el puesto de preparación.
- Las piezas de los kits que quedan delante de la caja se cogen antes: la caja no les roba el clic.
- Si el modelo de la caja no carga, la tienda sigue abriéndose con B.
- La caja es decorado: no se puede coger ni empujar, y lo que se lanza la atraviesa.
- Las monedas que saltan son solo imagen: las de verdad las cuenta `economy.js`.

## Preguntas abiertas
- [ASSUMPTION] La campana y las monedas son sonido sintetizado, sin grabación: ¿encajan con el resto del sonido de la cocina, que es grabado?
- [ASSUMPTION] ¿Se ve la caja lo bastante para descubrir que se puede pulsar? Lleva «Tienda» en su ventanilla; nadie lo ha probado.
- El modelo es el primero de la cocina hecho con sculta-3d ([D-012](../../GDD.md#decisiones)): tiene menos detalle que los de Blender que lo rodean.

## Pruebas
`tools/kitchen-tests/till.mjs` (15 comprobaciones): la mira y el clic, la tienda, los precios junto a las monedas, el guardado como texto de una cafetería a otra, el cajón, las monedas, el vapor y el modo libre. `tools/idle-tests.mjs` cubre `exportText` e `importText`.

## Historial
- 2026-12-23: diseñada y en código.
