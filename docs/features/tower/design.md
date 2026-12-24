# La torre

**Status:** in progress · **Actualizado:** 2026-12-24 · [GDD](../../GDD.md) · [Implementación](implementation.md) · [Pruebas](testing.md)

Los accionistas de MegaBrew Corp. te la vendieron, pero su directiva no la entrega: una auditoría encontraría lo que esconde. Subes los diez pisos de su torre en primera persona. En cada piso descubres algo más: los corporativos eran corruptos y sabían que el aditivo de su café causa cáncer. Cada empresa siguiente esconde otra cosa, y arriba está siempre el mismo hombre ([historia](../../../historia.md)). Peleas con café del bueno: lanzas tazas y rocías chorros desde el tanque que llevas a la espalda. Arriba espera el director general, Hugo Brandt: muy gordo, con los ojos rojos de tanto café y más rápido que tú.

## Reglas
1. La torre es una página aparte (`tower.html`). Se entra desde la tienda de la cocina cuando la [compra del rival](../rival/design.md) está pagada; sin ella, las puertas están cerradas.
2. Diez pisos. Cada piso es una oficina con escritorios; se despeja al derribar a todos los corporativos. Entonces se abre el ascensor del fondo y entrar en él sube al piso siguiente.
3. Cada piso despejado se guarda. Si caes, repites ese piso con la salud completa; no se pierde nada más.
4. **Tazas (botón izquierdo):** un tiro en arco, `CUP.damage` de daño, una cada `CUP.cooldown` segundos.
5. **Chorro (botón derecho o R):** daña y frena a todos los que estén en un cono corto delante de ti; gasta el tanque, que se rellena solo al soltar.
6. **Corporativos:** unos pegan de cerca; otros, de traje gris y desde el piso 2, lanzan tazas de café tóxico (verde) que caen donde estabas. Con cada piso hay uno más, aguantan y pegan más, una parte mayor de ellos lanza tazas y las lanzan más seguido.
7. Un corporativo derribado a veces deja un espresso: pasar por encima cura.
8. **Piso 10, el director general:** persigue, se detiene temblando (el aviso), embiste en línea recta y se queda sin aliento; sin aliento recibe el doble de daño. Si la embestida acaba contra la pared, tarda más en recuperarse. A la mitad de su salud llama a dos guardias, va más rápido y lanza tres tazas tras cada embestida.
9. **Chicos de las sillas (desde el piso 3):** algunos de los que pegan de cerca van a por la silla más cercana, la levantan sobre la cabeza y la lanzan a donde estabas. Se esquiva de lado, como las tazas tóxicas.
10. **Seguridad (desde el piso 5):** guardias el doble de anchos que un corporativo, con visor rojo. Aguantan mucho, pegan fuerte y el chorro casi no los frena. Desde unos metros se echan atrás (el aviso) y embisten en línea recta; un escritorio para la embestida. Ocupan el lugar de otros tantos corporativos, y son los dos guardias que llama el director general. Al caer siempre dejan un espresso.
11. **Lo que se cae:** sillas, plantas, dispensadores, monitores y pilas de papeles. Quien camina contra algo lo manda volando, y quien roza un escritorio barre lo que tiene encima; los guardias y el director general, con mucha más fuerza. Los papeles se quedan en el suelo y se levantan otra vez al pisarlos. No hacen daño ni estorban el paso: son el rastro de la pelea.
12. **El ambiente:** cada piso es más oscuro que el anterior. Mueren más paneles del techo, más filas parpadean, faltan placas y cuelgan cables, hay más papeles y sillas caídas antes de que llegues, y la niebla se cierra. Llevas una lámpara en la cabeza. Fuera llueve y cae algún rayo. Desde el piso 5 gira la luz roja de la alarma junto al ascensor; desde el piso 6 a los corporativos les brillan las gafas de verde. El piso del director general está iluminado en rojo.
13. El café que cae al suelo deja una mancha que dura todo el piso; las del café tóxico brillan.
18. **Ventajas:** al entrar en el ascensor eliges una entre tres (teclas 1, 2, 3 o clic): más salud, más tanque, tazas o chorro más fuertes, lanzar más seguido, espressos que curan más, botas contra el café tóxico. La misma puede salir otra vez y se suman. Duran toda la torre de esa empresa. Hasta que eliges no se guarda nada: salir entonces repite el piso.
19. **Lo que trae la cafetería:** cada persona contratada da `CREW.hpPerPerson` de salud (hasta `CREW.hpMax`) y cada sucursal `CREW.tankPerBranch` de tanque (hasta `CREW.tankMax`).
20. **Jefe de seguridad (piso 5):** el guardia de ese piso es uno más grande, con `CHIEF.hp` de salud y barra propia; embiste más seguido y más fuerte. Despejar ese piso sin recibir un golpe es un [logro](../cafe-life/design.md).
21. **Torres siguientes:** en la torre de cada [empresa sucesiva](../cafe-life/design.md), por cada empresa ya comprada todos tienen `RANK.hp` más de salud y pegan `RANK.damage` más, hasta `RANK.max` empresas.
17. **Charcos tóxicos:** la taza tóxica que falla deja en el suelo un charco verde vivo que se mueve. Quedarse dentro quema dos veces por segundo; salir lo corta. Se seca solo. Con cada piso el charco es más ancho, dura más y quema más. También los dejan las tazas del director general.
14. Al caer el director general la empresa es tuya (bono de [Rival](../rival/design.md)) y un botón devuelve a la cocina.
15. Mientras estás en la torre, las estaciones siguen ganando al ritmo de "no estás".
16. Esc libera el ratón y pausa. M apaga y enciende el sonido.

## Números
En `tower/config.js`; el número de pisos es `RIVAL.floors`.

| Nombre | Valor | Unidad | Qué mirar en las pruebas |
|---|---|---|---|
| `PLAYER.hp` / `speed` | 100 / 5.5 | salud / m/s | |
| `CUP.damage` / `cooldown` | 35 / 0.45 | daño / s | Dos tazas por corporativo en el piso 1 |
| `JET.dps` / `range` | 45 / 8 | daño/s / m | |
| `JET.drain` / `refill` | 30 / 14 | unidades/s | 3.3 s de chorro, 7 s para rellenar |
| `SUIT.count` | 2 + piso | corporativos | De 3 a 11 |
| `SUIT.hp` | 50 + 10 × piso | salud | |
| `SUIT.hit` / `throwDamage` | 8 + piso / 7 + piso | daño | |
| `SUIT.rangedShare` | 0.4 + 0.02 × (piso − 2) | proporción | 2 de 4 en el piso 2, 6 de 11 en el piso 9 |
| `SUIT.throwEvery` | 2.4 − 0.12 × (piso − 2), mínimo 1.4 | s | 1.56 s en el piso 9 |
| `PUDDLE.radius` | 0.8 + 0.05 × piso | m | 0.9 en el piso 2, 1.25 en el 9 |
| `PUDDLE.life` | 4 + 0.6 × piso | s | 5.2 en el piso 2, 9.4 en el 9 |
| `PUDDLE.dps` | 6 + 1.2 × piso | daño/s | 8.4 en el piso 2, 16.8 en el 9; muerde cada `PUDDLE.every` (0.5 s) |
| `CHIEF.hp` / `chargeEvery` / `chargeDamage` | 700 / 3 / 30 | salud / s / daño | Un guardia normal: 225 / 5 / 22 |
| `RANK.hp` / `damage` | 0.35 / 0.25 | proporción por empresa | Segunda torre: director general con 2025 de salud |
| `CREW.hpPerPerson` / `tankPerBranch` | 1 / 10 | salud / tanque | Máximo +40 y +40 |
| `CEO.hp` | 1500 | salud | [ASSUMPTION] Unos 2 min de pelea |
| `CEO.speed` / `chargeSpeed` | 6.5 / 15 | m/s | Más rápido que el jugador: se esquiva de lado |
| `CEO.chargeDamage` / `slap` | 30 / 14 | daño | |
| `CEO.tired` | 1.8 | s | La ventana para pegarle |
| `PICKUP.chance` / `heal` | 0.35 / 25 | probabilidad / salud | Un guardia lo deja siempre |
| `GUARD.count` | ⌊(piso − 3) / 2⌋ | guardias | 1, 1, 2, 2, 3 en los pisos 5 a 9 |
| `GUARD.hp` | 150 + 15 × piso | salud | [ASSUMPTION] Más del doble que un corporativo |
| `GUARD.hit` / `chargeDamage` | 16 + piso / 22 | daño | |
| `GUARD.chargeSpeed` / `windup` | 10 / 0.6 | m/s / s | El aviso da tiempo a apartarse |
| `GUARD.slow` | 0.8 | proporción | El chorro frena a un corporativo a 0.55 |
| `CHAIR.share` | 0.34 | proporción de los que pegan de cerca | Al menos uno por piso desde el 3 |
| `CHAIR.damage` / `time` | 12 + piso / 0.85 | daño / s | |
| `PROP.kick` | 2.5–4.5 / 5–8 / 8–12 | m/s | Corporativo / guardia / director general |
| `MOOD.deadPanels` | 0.1 → 0.7 | proporción | Paneles muertos, del piso 1 al 9 |
| `MOOD.ambient` | 0.9 → 0.3 | intensidad | La luz sin fuente |
| `MOOD.slowFrame` | 1/40 | s | Por debajo, la imagen se abarata sola |

## Casos límite
- Recargar la página a mitad de un piso: el piso empieza otra vez.
- Volver a la torre con la empresa ya comprada: muestra el final, no se puede repetir.
- La disposición de cada piso es siempre la misma (semilla por piso).
- El director general atraviesa a los guardias: no lo bloquean.
- La fila de paneles junto al ascensor nunca muere entera: la salida siempre se ve.
- Si cae quien lleva una silla en alto, la silla cae con él.
- Sin sillas a su alcance, o si tarda más de `CHAIR.giveUp` segundos en llegar a una, el de las sillas pega de cerca como los demás.
- Reintentar un piso vuelve a poner en pie los muebles y borra las manchas y los charcos.
- Dos charcos encimados no suman: cuenta el que más quema.
- Hay como mucho `PUDDLE.max` charcos a la vez; el siguiente ocupa el lugar del que menos tiempo le queda.
- La taza que te da de lleno, o que cae sobre un escritorio o contra la pared, no deja charco.
- Los charcos no afectan a los corporativos.
- La nota de un piso se lee mientras se pelea; no pausa el juego.

## Preguntas abiertas
- [ASSUMPTION] Toda la dificultad está sin probar con una persona: los números salen de cálculo, no de juego. Los guardias y las sillas la suben desde el piso 3, y el director general llama ahora a dos guardias de verdad.
- [ASSUMPTION] Los charcos y el ritmo de las tazas suben la dificultad de los pisos altos sin haberla probado: en el piso 9 hay 6 lanzadores y un charco quita 17 de salud por segundo.
- [ASSUMPTION] ¿Se ve lo suficiente en los pisos 8 y 9? Depende de la pantalla; la lámpara es `MOOD.torch`.
- El sonido es sintetizado (sin archivos): sirve de ambiente, no está mezclado ni probado con cascos.
- [ASSUMPTION] Las ventajas, el jefe de seguridad y las torres siguientes salen de cálculo: nadie los ha jugado. Nueve ventajas acumuladas pueden hacer fácil el piso 10.
- El tono cambia: la cocina es café real y la torre es una pelea de caricatura ([D-011](../../GDD.md#decisiones)). Las noticias del [rival](../rival/design.md) preparan el cambio ([D-020](../../GDD.md#decisiones)); falta ver si basta.
- Brandt no habla en la torre y sus disfraces (bigote, sombrero) solo están en el texto, no en el modelo.
- El tanque de la espalda solo se ve en la pantalla de entrada; en primera persona se ven el rociador y su manguera.

## Historial
- 2026-12-22: diseñada y en código.
- 2026-12-22: pisos oscuros, lo que se cae, los de las sillas, seguridad desde el piso 5, manchas, sonido.
- 2026-12-23: pisos más claros ([D-013](../../GDD.md#decisiones)): `MOOD` con menos niebla, más luz y menos paneles muertos; la pregunta de si se ve lo suficiente en los pisos 8 y 9 sigue abierta hasta probarlo una persona.
- 2026-12-23: charcos tóxicos que queman (regla 17); más lanzadores y tazas más seguidas con cada piso.
- 2026-12-23: ventajas entre pisos, salud y tanque por personal y sucursales ([D-017](../../GDD.md#decisiones)), jefe de seguridad en el piso 5, torres siguientes más duras. Dibujo más rápido y escalones de calidad nuevos ([D-019](../../GDD.md#decisiones)).
- 2026-12-24: la entrada, la nota de cada piso y el final cambian con la empresa (`kitchen/idle/story.js`, [D-020](../../GDD.md#decisiones)).
