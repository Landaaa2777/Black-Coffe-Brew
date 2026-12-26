# El mapa de la ciudad

**Status:** in progress · **Actualizado:** 2026-12-26 · [GDD](../../GDD.md) · [Implementación](implementation.md) · [Pruebas](testing.md) · [Historia](../../../historia.md)

Una pantalla 2D con la ciudad por distritos. Es la cuota de mercado de siempre, dibujada, y el sitio donde se ven tus cafeterías. Es el paso 7 de la [historia](../../../historia.md) ([D-027](../../GDD.md#decisiones)). No añade reglas a la economía.

## Reglas
1. Se abre con la tecla M o desde la fila "The city" de la tienda.
2. **Distritos:** ocho (`CITY.districts`), con un río en medio. Toman tu color en orden según la cuota de mercado: con la mitad del mercado, cuatro. El último puede estar tomado a medias.
3. **Tus cafeterías:** luces cálidas. La cafetería número k está en el distrito k (y vuelve a empezar tras el octavo). La que juegas ahora lleva un aro claro. Una [cafetería dejada](../new-cafe/design.md) sin encargada se ve apagada.
4. **Nombres:** cada cafetería se llama como su distrito (con un número a partir de la segunda vuelta) y su encargada tiene nombre (`CITY.leads`).
5. **El rival:** luces blancas, sin nombre, en los distritos que aún no son tuyos, hasta `CITY.rivalDots`. Su torre está en el último distrito. Comprado el rival, desaparecen.
6. **Sabotajes:** un aro rojo en la cafetería que juegas cuando hay un [sabotaje](../sabotage/design.md) en curso; en las dejadas cuando el sabotaje es el de los locales.
7. Bajo el mapa, la lista: la cafetería actual con lo que ganan sus estaciones, y cada una de las dejadas con su renta, su gente y quién la lleva. Desde ahí se manda una encargada.
8. Al pasar el ratón por una luz se lee el nombre y la renta.

## Números
En `CITY`, `kitchen/idle/config.js`.

| Nombre | Valor | Unidad | Qué mirar en las pruebas |
|---|---|---|---|
| Distritos | 8 | | Mitad del mercado: cuatro |
| Nombres de encargadas | 12 | | Se repiten a partir de la cafetería 13 |
| `rivalDots` | 36 | luces | |

## Casos límite
- Sin ninguna cafetería dejada, el mapa muestra solo la tuya.
- Pasadas `LOCAL.kept` cafeterías, las más antiguas se cuentan juntas y los nombres se corren un puesto.

## Preguntas abiertas
- Los distritos son un dibujo fijo: no hay calles ni edificios.
- No se elige en qué distrito abrir: van en orden.
- De las siete ideas para elegir de la historia no se ha programado ninguna: siguen esperando decisión.

## Historial
- 2026-12-26: diseñado y en código.
