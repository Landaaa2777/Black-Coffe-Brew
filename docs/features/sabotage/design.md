# Sabotajes y logística

**Status:** in progress · **Actualizado:** 2026-12-25 · [GDD](../../GDD.md) · [Implementación](implementation.md) · [Pruebas](testing.md) · [Historia](../../../historia.md)

Hasta ahora el [rival](../rival/design.md) no te quitaba nada. Desde su primera noticia sabotea la cafetería mientras juegas; Beto avisa antes, y lo que él lleva (rutas, almacén, ojos) se compra por niveles. Es el paso 3 de la [historia](../../../historia.md) ([D-023](../../GDD.md#decisiones)).

## Reglas
1. **Cuándo:** los sabotajes empiezan con la primera noticia del rival (`RIVAL.news[0]` del mercado) y siguen hasta que su empresa está comprada, torre incluida.
2. **Nunca mientras no estás:** su reloj corre solo con la cafetería en juego. Volver tras una ausencia termina el que hubiera, sin coste. No se guarda.
3. **Ritmo:** uno a la vez. Entre dos pasan `SABOTAGE.every[0]` segundos de juego al 10 % del mercado y `SABOTAGE.every[1]` al 50 %; el reloj empieza cuando termina el anterior.
4. **Aviso:** Beto avisa `SABOTAGE.warn` segundos antes (más `LOGISTICS.eyes` por nivel de Ojos) en una línea junto a las monedas, y suena el teléfono. Durante el aviso no pasa nada. La primera vez de cada tipo lo explica en una [escena](../../../historia.md#los-diálogos-en-código), que queda en «La historia» de la tienda.
5. **Reseñas falsas:** las propinas valen cero durante `reviews.lasts` segundos. Servir `reviews.orders` pedidos con la propina completa las tapa.
6. **Corte de suministro:** se paran las estaciones del método que más gana, durante `supply.lasts` segundos (menos con Almacén). Con K, Beto va por otra ruta: cuesta `supply.bribe` segundos del ingreso total y lo termina.
7. **Apagón:** durante `blackout.lasts` segundos (menos con Almacén) solo ganan las estaciones de fuego (`blackout.flame`: moka, vaquero, turco, percoladora, cuccumella), y un pedido de esos métodos paga ×`blackout.pay`. Servir uno lo responde; el apagón sigue hasta su hora.
8. **Inspector comprado:** está `inspector.lasts` segundos y al irse cobra una multa de `inspector.fine` segundos del ingreso total, nunca más de lo que hay en caja. Con K se le enseña una prueba: se va sin multa y la prueba se gasta.
9. **Guerra de precios:** el reloj del rival corre ×`prices.speed` durante `prices.lasts` segundos. Abrir una sucursal o servir el especial del día la corta. No ocurre con la compra ya pagada.
9b. **Problemas en los locales:** solo con alguna [cafetería dejada](../new-cafe/design.md). Para su renta `locals.lasts` segundos. Mandar a Beto (K, gratis) lo corta.
10. **Pruebas:** cada sabotaje respondido da reputación y deja una prueba (una por sabotaje), salvo el inspector, que gasta una. Se conservan para siempre, también al abrir cafetería nueva. Hoy solo sirven contra el inspector.
11. **Qué puede venir:** cada tipo necesita algo que golpear y una forma de responder: sin estaciones no hay corte; sin un método de fuego desbloqueado no hay apagón; sin monedas no hay inspector.
12. **El favorito de cada empresa:** `SABOTAGE.preferShare` de las veces viene el suyo: MegaBrew corta suministros, Kolossal sube reseñas, Tueste Negro compra inspectores, Bean Empire no tiene favorito.
13. **Logística:** tres líneas de `LOGISTICS.levels` niveles, compradas con monedas en su tarjeta de la tienda; cada nivel pide una [reputación](../reputation/design.md) (`LOGISTICS.rep`); cada nivel cuesta `LOGISTICS.growth` veces el anterior. **Rutas:** las estaciones ganan `LOGISTICS.routes` más por nivel. **Almacén:** cortes y apagones duran `LOGISTICS.stock` menos por nivel. **Ojos:** `LOGISTICS.eyes` segundos más de aviso por nivel.
14. **Robots reciclados:** cada empresa comprada es una cuadrilla de robots de su torre que carga cajas para Beto. Una cuadrilla cuenta como un nivel más de Rutas, también por encima del último nivel, y no pide reputación ni monedas. La tarjeta de logística dice cuántas hay. Con al menos una y la cafetería abierta, en el almacén se ve un robot que va y viene con una caja junto a los estantes. Con el contrato firmado no hay robots a la vista. Nunca preparan café ([D-044](../../GDD.md#decisiones)).
14. La logística es de la cadena: una cafetería nueva la conserva.

## Números
En `kitchen/idle/config.js` (`SABOTAGE`, `LOGISTICS`).

| Nombre | Valor | Unidad | Qué mirar en las pruebas |
|---|---|---|---|
| `SABOTAGE.every` | 420 → 180 | s de juego | [ASSUMPTION] Uno cada 7 min al principio, cada 3 al final |
| `SABOTAGE.warn` | 15 | s | 65 con Ojos al máximo |
| `reviews.lasts` / `orders` | 180 / 3 | s / pedidos | |
| `supply.lasts` / `bribe` | 150 / 45 | s / s de ingreso | Pagar sale a cuenta si el método parado es más de un 30 % del ingreso |
| `blackout.lasts` / `pay` | 120 / 2 | s / veces | |
| `inspector.lasts` / `fine` | 30 / 90 | s / s de ingreso | |
| `prices.lasts` / `speed` | 180 / 4 | s / veces | Sin responder, el rival adelanta 9 minutos |
| `SABOTAGE.preferShare` | 0.6 | proporción | |
| `LOGISTICS.lines[].base` | 2K / 10K / 5K | monedas | Rutas / Almacén / Ojos, nivel 1 |
| `LOGISTICS.growth` | 40 | veces por nivel | Rutas nivel 5: 5.1B |
| `LOGISTICS.routes` | 0.1 | proporción por nivel | ×1.5 al máximo |
| `LOGISTICS.stock` | 0.15 | proporción por nivel | 75 % menos al máximo |
| `LOGISTICS.eyes` | 10 | s por nivel | |

## Casos límite
- Una escena en pantalla detiene el reloj de los sabotajes.
- El corte elige el método al avisar; si entretanto otro gana más, no cambia.
- Sin monedas para la otra ruta, K no hace nada: no hay crédito.
- Un apagón respondido da una sola prueba aunque se sirvan varios pedidos de fuego.
- El pedido lento no cuenta para tapar las reseñas; uno con errores tampoco.
- Las pruebas de navegador apagan los sabotajes automáticos (como las escenas) y los lanzan a mano.
- Un guardado anterior (versión 5) empieza sin logística y sin pruebas.

## Preguntas abiertas
- [ASSUMPTION] Ningún número está probado con una persona ni pasado por el simulador (`tools/idle-sim.mjs` no compra logística ni sufre sabotajes). Rutas multiplica todo el ingreso de estaciones hasta ×1.5: revisar con el simulador antes de dar el ritmo por bueno ([D-009](../../GDD.md#decisiones)).
- [ASSUMPTION] Ojos es la línea más floja: el aviso solo da tiempo a prepararse. Ganará peso con los clientes infiltrados (paso 6).
- Falta el sexto sabotaje, el cliente infiltrado, que llega con los clientes más difíciles (paso 6); mientras tanto el favorito de Kolossal son las reseñas.
- La «renta de los locales viejos» que Rutas debía subir llega con el paso 5.
- Las pruebas no forman todavía un expediente: sigue por confirmar en la historia.
- Las copias 3D de las estaciones paradas siguen moviéndose en la barra: el corte y el apagón solo se ven en la línea de aviso y en los ingresos. El apagón no oscurece la cocina.
- Si la persona está en el teléfono (K) mientras prepara, ¿se entiende sin leer la escena? Sin probar.

## Historial
- 2026-12-25: diseñada y en código: cinco sabotajes, pruebas y las tres líneas de logística.
- 2026-12-26: sexto sabotaje, los problemas en los locales dejados.
- 2026-12-29: robots reciclados (regla 14).
