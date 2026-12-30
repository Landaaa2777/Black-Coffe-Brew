# Personal y sucursales

**Status:** in progress · **Actualizado:** 2026-12-30 · [GDD](../../GDD.md) · [Implementación](implementation.md) · [Pruebas](testing.md)

La cafetería crece en gente y en locales. Contratas personas, cada una sube un poco todos los ingresos, y con suficiente personal compras cafeterías cerradas de la ciudad y las reabres como sucursales de Black Coffe Brew, que los multiplican ([D-051](../../GDD.md#decisiones)). Es la parte "más incremental" del juego: siempre hay otra persona que contratar ([principio 3](../../GDD.md#principios)).

## Reglas
1. Contratar a una persona cuesta `STAFF.base` × `STAFF.growth`^(personas ya contratadas).
2. Cada persona suma `STAFF.bonus` a todos los ingresos: estaciones y pedidos hechos a mano.
3. Abrir una sucursal cuesta `BRANCH.base` × `BRANCH.growth`^(sucursales abiertas).
4. La sucursal número *k* necesita `BRANCH.staffEach` × *k* personas contratadas antes de abrir. Las personas no se gastan.
5. Cada sucursal multiplica todos los ingresos por `BRANCH.mult`.
6. Personal y sucursales se pierden al abrir una [cafetería nueva](../new-cafe/design.md), como las estaciones.
7. La tienda muestra las dos filas desde el principio; la de sucursal dice cuántas personas faltan.
8. **Qué es una sucursal en la historia:** una de las cafeterías que el rival hizo cerrar ([historia](../../../historia.md)), comprada y reabierta con el nombre de la compañía. La fila de la tienda es "Buy a closed café" y cuenta las "reopened as branches". En el código sigue siendo el contador `branches`.

## Números
En `STAFF` y `BRANCH`, `kitchen/idle/config.js`.

| Nombre | Valor | Unidad | Qué mirar en las pruebas |
|---|---|---|---|
| `STAFF.base` | 100 | monedas | Primera contratación hacia el minuto 2 |
| `STAFF.growth` | 1.3 | × por persona | |
| `STAFF.bonus` | 0.01 | parte de los ingresos por persona | Que se note sin romper el ritmo |
| `BRANCH.base` | 10^7 | monedas | Primera sucursal hacia el minuto 30 |
| `BRANCH.growth` | 1000 | × por sucursal | |
| `BRANCH.mult` | 1.5 | × ingresos por sucursal | |
| `BRANCH.staffEach` | 5 | personas por sucursal | |

Son débiles a propósito ([D-009](../../GDD.md#decisiones)): con valores más fuertes el simulador compraba al rival en 49 minutos.

## Casos límite
- Sin monedas o sin personal suficiente, el botón queda desactivado y la compra no ocurre.
- Un guardado dañado con personal o sucursales negativos o no numéricos carga con 0.

## Preguntas abiertas
- [ASSUMPTION] Una sola clase de persona. ¿Hacen falta puestos distintos (barista, cajero, gerente)?
- Las personas contratadas no se ven en la cocina 3D.

## Historial
- 2026-12-22: diseñada y en código.
- 2026-12-30: la sucursal es una cafetería cerrada que se compra y se reabre (regla 8, [D-051](../../GDD.md#decisiones)). Solo cambian los textos.
