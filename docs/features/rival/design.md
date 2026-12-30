# Rival

**Status:** in progress · **Actualizado:** 2026-12-29 · [GDD](../../GDD.md) · [Implementación](implementation.md) · [Pruebas](testing.md)

MegaBrew Corp. es una cadena que ya es grande cuando tú empiezas y que sigue abriendo cafeterías y contratando gente. Tú creces más rápido: le ganas terreno, y cuando tienes la mitad del mercado sus accionistas te venden la empresa. Su directiva, con Hugo Brandt al frente, no la entrega, porque una auditoría encontraría lo que esconde, y eso abre [la torre](../tower/design.md). Qué esconde cada empresa está en la [historia](../../../historia.md).

## Reglas
1. El rival empieza con `RIVAL.cafes` cafeterías y abre una más cada `RIVAL.every` segundos. Emplea `staffPerCafe` personas por cafetería.
2. Su reloj corre con las estaciones: a velocidad completa mientras juegas y al 50 % mientras no estás, con el mismo tope de horas.
3. Su valor es `worthPerCafe` × cafeterías². Crece en línea recta en cafeterías; tus ingresos se multiplican, así que siempre lo alcanzas ([D-010](../../GDD.md#decisiones)).
4. Tu cuota de mercado es monedas ganadas en toda la vida ÷ (esas monedas + valor del rival). No baja al abrir una cafetería nueva.
5. Con una cuota de `RIVAL.share` o más puedes comprar la empresa: cuesta `RIVAL.price` × su valor, en monedas.
6. Pagada la compra, el rival deja de crecer y la tienda ofrece subir a la torre.
7. Al despejar el último piso la empresa es tuya: todos los ingresos × `RIVAL.bonus` para siempre, también tras una cafetería nueva.
8. La caja muestra siempre la cuota y las cafeterías del rival; la tienda muestra cuánto falta para poder comprar (principio 3).
9. **Noticias:** cuando tu cuota pasa cada valor de `RIVAL.news` aparece junto a las monedas una noticia de la empresa (una queja, Brandt hablando, los accionistas queriendo vender). La última alcanzada se queda en la tienda, bajo «Comprar». Son solo texto: no cambian números. No se guardan: lo que se pasó sin estar jugando se lee en la tienda.
10. **Un habitual le pone cara:** al llegar al `RIVAL.face` (18 %) del mercado, antes de la segunda noticia y de la llamada de Brandt, un habitual cuenta en una escena lo que la trampa de esa empresa le hace a alguien suyo (`SCENES.faces`, una por empresa). Sale una vez, queda en la tarjeta de la historia y no cambia números. Un guardado que ya pasó la llamada de esa empresa no la ve sola: la tiene en la tarjeta.
11. **La radio de la cocina:** las noticias salen de una radio que está sobre la barra de preparación de la derecha, mirando a la isla. El texto se lee junto a las monedas con «En la radio:» delante durante `RADIO.shown` segundos; mientras tanto el aparato tiene el dial encendido y tiembla un poco, y suena el aviso de pantalla. No tiene voz.
12. **Anuncios:** entre noticia y noticia, cada `RADIO.every` segundos de juego (al azar entre los dos valores), la radio lee un anuncio de la empresa actual. Cada empresa tiene tres (`STORY[n].ads`): el primero es seguro de sí mismo; desde el `RADIO.tiers[0]` del mercado, el segundo, que ya regala cosas; desde el `RADIO.tiers[1]`, el tercero, que ruega. No hay anuncios con la empresa comprada, con el contrato firmado, con la cafetería cerrada ni mientras algo suena en la radio. No cambian números ni se guardan.
13. **Contestar que sí:** las llamadas de Brandt que traen oferta (MegaBrew y Kolossal Kaffee) tienen una tercera respuesta, «Contestar que sí». Brandt cuelga satisfecho y sale un final falso, «Ahora sirves café sin café», con un solo botón: «Volver a antes de la llamada». La llamada no se guarda como contestada, así que el teléfono vuelve a sonar. La primera vez da el logro «Vendido» ([Vida de la cafetería](../cafe-life/design.md)). No cambia ningún otro número ([D-043](../../GDD.md#decisiones)).

## Números
En `RIVAL`, `kitchen/idle/config.js`.

| Nombre | Valor | Unidad | Qué mirar en las pruebas |
|---|---|---|---|
| `cafes` | 5 | cafeterías al empezar | |
| `every` | 620 | s por cafetería nueva | La compra, hacia el día 4 |
| `staffPerCafe` | 8 | personas | Solo se muestra |
| `worthPerCafe` | 4 × 10^7 | monedas | Valor inicial: 10^9 |
| `share` | 0.5 | parte del mercado | |
| `news` | 0.1, 0.25, 0.4 | parte del mercado | Que las tres se lean antes de la compra |
| `face` | 0.18 | parte del mercado | Entre la primera noticia y la segunda |
| `price` | 0.02 | parte del valor del rival | Unos minutos de ingresos |
| `bonus` | 1.5 | × ingresos | Que no dispare el final |
| `RADIO.every` | 70–130 | s de juego entre dos anuncios | [ASSUMPTION] Sin probar con una persona: que no canse |
| `RADIO.shown` | 12 | s que se lee una noticia o un anuncio | [ASSUMPTION] Que dé tiempo a leerlo |
| `RADIO.tiers` | 0.2, 0.4 | parte del mercado | [ASSUMPTION] Que los tres anuncios se oigan antes de la compra |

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
- 2026-12-24: noticias al crecer la cuota (regla 9) y venta por los accionistas ([D-020](../../GDD.md#decisiones)).
- 2026-12-29: un habitual da cara a cada empresa (regla 10).
- 2026-12-29: la radio de la cocina y sus anuncios (reglas 11 y 12, [D-045](../../GDD.md#decisiones)); contestar que sí (regla 13, D-043).
