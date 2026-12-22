# Rival

**Status:** in progress · **Actualizado:** 2026-12-22 · [GDD](../../GDD.md) · [Implementación](implementation.md) · [Pruebas](testing.md)

MegaBrew Corp. es una cadena que ya es grande cuando tú empiezas y que sigue abriendo cafeterías y contratando gente. Tú creces más rápido: le ganas terreno, y cuando tienes la mitad del mercado compras la empresa. Su directiva no la entrega, y eso abre [la torre](../tower/design.md).

## Reglas
1. El rival empieza con `RIVAL.cafes` cafeterías y abre una más cada `RIVAL.every` segundos. Emplea `staffPerCafe` personas por cafetería.
2. Su reloj corre con las estaciones: a velocidad completa mientras juegas y al 50 % mientras no estás, con el mismo tope de horas.
3. Su valor es `worthPerCafe` × cafeterías². Crece en línea recta en cafeterías; tus ingresos se multiplican, así que siempre lo alcanzas ([D-010](../../GDD.md#decisiones)).
4. Tu cuota de mercado es monedas ganadas en toda la vida ÷ (esas monedas + valor del rival). No baja al abrir una cafetería nueva.
5. Con una cuota de `RIVAL.share` o más puedes comprar la empresa: cuesta `RIVAL.price` × su valor, en monedas.
6. Pagada la compra, el rival deja de crecer y la tienda ofrece subir a la torre.
7. Al despejar el último piso la empresa es tuya: todos los ingresos × `RIVAL.bonus` para siempre, también tras una cafetería nueva.
8. La caja muestra siempre la cuota y las cafeterías del rival; la tienda muestra cuánto falta para poder comprar (principio 3).

## Números
En `RIVAL`, `kitchen/idle/config.js`.

| Nombre | Valor | Unidad | Qué mirar en las pruebas |
|---|---|---|---|
| `cafes` | 5 | cafeterías al empezar | |
| `every` | 620 | s por cafetería nueva | La compra, hacia el día 4 |
| `staffPerCafe` | 8 | personas | Solo se muestra |
| `worthPerCafe` | 4 × 10^7 | monedas | Valor inicial: 10^9 |
| `share` | 0.5 | parte del mercado | |
| `price` | 0.02 | parte del valor del rival | Unos minutos de ingresos |
| `bonus` | 1.5 | × ingresos | Que no dispare el final |

Simulador (4 × 30 min al día): mitad del mercado el día 3 a las 18 h, con 5 h 30 min jugadas; el rival tiene 212 cafeterías y comprarlo cuesta 36.1B.

## Casos límite
- Cuota suficiente pero sin monedas: el botón de compra queda desactivado.
- Un guardado no puede traer pisos despejados sin la compra pagada, ni la empresa comprada sin el último piso.
- "Start over" devuelve al rival a su inicio.

## Preguntas abiertas
- Después de comprarlo, el final se dispara aún más rápido: en el simulador, de 211 estrellas el día 3 a 4.7 millones el día 4. Ver los riesgos del [GDD](../../GDD.md#preguntas-abiertas).
- [ASSUMPTION] El rival no te quita nada mientras va por delante: solo es la meta. ¿Debe restar propinas o clientes?
- ¿Un segundo rival después del primero?

## Historial
- 2026-12-22: diseñado y en código.
