# La torre

**Status:** in progress · **Actualizado:** 2026-12-30 · [GDD](../../GDD.md) · [Implementación](implementation.md) · [Pruebas](testing.md)

Los accionistas de MegaBrew Corp. te la vendieron, pero su directiva no la entrega: una auditoría encontraría lo que esconde. Subes los diez pisos de su torre en primera persona. En el edificio ya no trabaja nadie: lo defienden robots de traje, un gerente general humano en el piso 5 y, arriba, el director general. En cada piso descubres algo más: los corporativos eran corruptos y sabían que el aditivo de su café causa cáncer. Cada empresa siguiente esconde otra cosa, y arriba está siempre el mismo hombre ([historia](../../../historia.md)). Peleas con café del bueno: lanzas tazas y rocías chorros desde el tanque que llevas a la espalda. Arriba espera el director general, Hugo Brandt: muy gordo, con los ojos rojos de tanto café y más rápido que tú.

## Reglas
1. La torre es una página aparte (`tower.html`). Se entra desde la tienda de la cocina cuando la [compra del rival](../rival/design.md) está pagada; sin ella, las puertas están cerradas.
2. Diez pisos. Cada piso es una oficina con escritorios; se despeja al derribar a todos los corporativos. Entonces se abre el ascensor del fondo y entrar en él sube al piso siguiente.
3. Cada piso despejado se guarda. Si caes, repites ese piso con la salud completa; no se pierde nada más.
4. **Tazas (botón izquierdo):** un tiro en arco, `CUP.damage` de daño, una cada `CUP.cooldown` segundos.
5. **Chorro (botón derecho o R):** daña y frena a todos los que estén en un cono corto delante de ti; gasta el tanque, que se rellena solo al soltar.
6. **Robots de oficina** (antes corporativos; el código los llama `suit`): unos pegan de cerca; otros, de traje gris y desde el piso 2, lanzan tazas de café tóxico (verde) que caen donde estabas. Con cada piso hay uno más, aguantan y pegan más, una parte mayor de ellos lanza tazas y las lanzan más seguido. Mojados chispean y les parpadea el visor.
7. Un corporativo derribado a veces deja un espresso: pasar por encima cura.
8. **Piso 10, el director general:** persigue, se detiene temblando (el aviso), embiste en línea recta y se queda sin aliento; sin aliento recibe el doble de daño. Si la embestida acaba contra la pared, tarda más en recuperarse. A la mitad de su salud llama a dos guardias, va más rápido y lanza tres tazas tras cada embestida.
9. **Chicos de las sillas (desde el piso 3):** algunos de los que pegan de cerca van a por la silla más cercana, la levantan sobre la cabeza y la lanzan a donde estabas. Se esquiva de lado, como las tazas tóxicas.
10. **Seguridad (desde el piso 5):** unidades de seguridad, robots el doble de anchos que uno de oficina, con visor rojo. Aguantan mucho, pegan fuerte y el chorro casi no los frena. Desde unos metros se echan atrás (el aviso) y embisten en línea recta; un escritorio para la embestida. Ocupan el lugar de otros tantos corporativos, y son los dos guardias que llama el director general. Al caer siempre dejan un espresso.
11. **Lo que se cae:** sillas, plantas, dispensadores, monitores y pilas de papeles. Quien camina contra algo lo manda volando, y quien roza un escritorio barre lo que tiene encima; los guardias y el director general, con mucha más fuerza. Los papeles se quedan en el suelo y se levantan otra vez al pisarlos. No hacen daño ni estorban el paso: son el rastro de la pelea.
12. **El ambiente:** cada piso es más oscuro que el anterior. Mueren más paneles del techo, más filas parpadean, faltan placas y cuelgan cables, hay más papeles y sillas caídas antes de que llegues, y la niebla se cierra. Llevas una lámpara en la cabeza. Fuera llueve y cae algún rayo. Desde el piso 5 gira la luz roja de la alarma junto al ascensor; desde el piso 6 a los corporativos les brillan las gafas de verde. El piso del director general está iluminado en rojo. **Solo el piso 1** (`MOOD.showcase`) es para las visitas: limpio y con todos los paneles encendidos. **Desde el 2** hay dos tiras verdes de emergencia junto a las paredes y, sobre los escritorios, lo que dejó la gente: tazas con moho, cartas de despido, fotos familiares y chaquetas. De vez en cuando se oye una impresora, pasos arriba o el ascensor (`MOOD.noises`); pasado el piso de las visitas, también golpes en una puerta, una silla que se arrastra o una respiración en los ductos. La torre da miedo a propósito ([D-050](../../GDD.md#decisiones)).
13. El café que cae al suelo deja una mancha que dura todo el piso; las del café tóxico brillan.
18. **Ventajas:** al entrar en el ascensor eliges una entre tres (teclas 1, 2, 3 o clic): más salud, más tanque, tazas o chorro más fuertes, lanzar más seguido, espressos que curan más, botas contra el café tóxico. La misma puede salir otra vez y se suman. Duran toda la torre de esa empresa. Hasta que eliges no se guarda nada: salir entonces repite el piso.
19. **Lo que trae la cafetería:** cada persona de la cadena, las de esta cafetería y las de las [que dejaste](../new-cafe/design.md), da `CREW.hpPerPerson` de salud (hasta `CREW.hpMax`) y cada sucursal `CREW.tankPerBranch` de tanque (hasta `CREW.tankMax`).
20. **Gerente general (piso 5):** el único humano por debajo del director general. Tiene `MANAGER.hp` de salud y barra propia. No pelea: se mantiene a entre `MANAGER.keep` metros y cada `MANAGER.boostEvery` segundos pulsa el mando, con lo que los robots despiertos corren `MANAGER.boost` veces más rápido durante `MANAGER.boostFor` segundos. Al caer, todos los robots del piso se apagan y el piso queda despejado. Deja siempre un espresso. Despejar ese piso sin recibir un golpe es un [logro](../cafe-life/design.md).
21. **Torres siguientes:** en la torre de cada [empresa sucesiva](../cafe-life/design.md), por cada empresa ya comprada todos tienen `RANK.hp` más de salud y pegan `RANK.damage` más, hasta `RANK.max` empresas.
22. **Robots apagados:** al empezar un piso los robots están quietos, con el visor apagado. Despiertan uno tras otro entre `WAKE.first` y `WAKE.first + WAKE.spread` segundos, o al instante si te acercas a menos de `WAKE.near` metros o les cae café. Apagados no se mueven ni pegan, pero reciben daño.
23. **Megafonía:** al empezar cada piso del 1 al 9 habla Hugo Brandt por megafonía (una frase por piso, la misma en todas las empresas); a los `SAY.notice` segundos, una vez por piso, la voz grabada del edificio. En el piso 10 Brandt dice en persona una frase propia de cada empresa. Las frases salen abajo con un retrato pequeño y no detienen la pelea.
24. **Emboscada del piso 8:** la primera vez que se llega al piso 8 en una partida, Brandt apaga la luz y despierta a la vez a todos los robots, con el visor rojo, más `AMBUSH.extra` que el piso no tiene normalmente. No se puede perder: la salud no baja de 1. Cuando queda `AMBUSH.rescueAt` de la salud, o a los `AMBUSH.rescueAfter` segundos, llega Beto por el montacargas de la pared izquierda: los robots de más se apagan, los demás quedan tumbados, vuelve parte de la luz y la salud sube a `AMBUSH.heal`. Queda guardado (`scenes.beto`) y no se repite.
25. **Beto (pisos 8 a 10):** tras la emboscada está en el piso 8; en el 9 y el 10 empieza a tu lado; en un piso 8 posterior sube a los `AMBUSH.late` segundos. Se queda con su carro y solo camina hacia ti cuando te alejas más de `BETO.leash` metros. A menos de `BETO.near` metros de él curas `BETO.heal` de salud por segundo y el tanque se rellena `BETO.refill` veces más rápido. Cada `BETO.sackEvery` segundos lanza un saco de café al robot más cercano a ti: hace `BETO.sackDamage` de daño en `BETO.sackRadius` metros y tumba a los robots `BETO.stun` segundos (al director general solo lo daña). Avisa de dónde viene cada embestida. No tiene salud, nadie lo ataca y no estorba el paso.
26. **Sentados:** al montar un piso, `SEATED.share` de los escritorios con silla en pie tienen a su robot más cercano sentado y apagado. Al despertar tarda `SEATED.rise` segundos en levantarse, y mientras tanto no piensa ni pega. En el piso de la emboscada nadie está sentado.
27. **Los que no se encienden:** hasta `HUSK.most` robots por piso, más cuanto más arriba (`HUSK.share`), están sentados y no despiertan nunca. Si pasas a menos de `HUSK.near` metros se vencen de lado y caen con ruido. No cuentan para despejar el piso y no reciben daño.
28. **Brandt contra Beto:** en el piso 8 de las torres siguientes, antes de que Beto suba, Brandt ordena por megafonía cerrarle el paso (`TOWER.block`, una orden distinta por torre). Beto llega igual, con una frase distinta cada vez. Es solo voz.
29. **Trajes y disfraces:** los robots que lanzan tazas visten de barra (delantal verde) y los de las sillas, de mantenimiento (overol azul y gorra). Brandt lleva bigote en la segunda torre y sombrero en la tercera, también en 3D.
30. La lista de personal del piso 5 añade una nota sobre el gerente general (`TOWER.manager`).
31. **Se va la corriente:** pasado el piso de las visitas y hasta el piso 9, entre `SURGE.first` segundos de empezar el piso y luego cada `SURGE.every`, todo se apaga de golpe durante `SURGE.dark` segundos: los paneles, la luz que rebota y casi toda la lámpara de la cabeza (queda `SURGE.torch`). Vuelve a trompicones durante `SURGE.back` segundos. Las ventanas, las tiras verdes y la alarma siguen encendidas. No pasa durante la emboscada del piso 8, que ya es a oscuras.
32. **Los que no estaban:** cada piso guarda `LURK.count` robots que no están al llegar. En mitad de un corte aparece uno detrás de ti, a `LURK.near` metros, ya encendido y con el visor rojo, con un golpe de sonido; la primera vez lo dice una pista. Tiene `LURK.hp` de la salud de un robot del piso y cuenta para despejarlo. No hay ninguno en los pisos con jefe (5 y 10) ni en la emboscada del piso 8. Con el piso ya despejado no sale ninguno más: el ascensor nunca se vuelve a cerrar.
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
| `MANAGER.hp` / `keep` | 350 / 9–13 | salud / m | Diez tazas; no se acerca |
| `MANAGER.boostEvery` / `boostFor` / `boost` | 8 / 2.5 / 1.5 | s / s / proporción | |
| `WAKE.first` / `spread` / `near` | 0.6 / 2.2 / 5 | s / s / m | Todos despiertos antes de 3 s |
| `AMBUSH.extra` / `rescueAt` / `rescueAfter` / `heal` | 5 / 0.25 / 22 / 0.6 | robots / proporción / s / proporción | 15 robots en el piso 8 la primera vez |
| `BETO.heal` / `refill` / `near` | 5 / 3 / 3.2 | salud/s / veces / m | [ASSUMPTION] Un espresso cada 5 s junto al carro |
| `BETO.sackEvery` / `sackDamage` / `sackRadius` / `stun` | 9 / 45 / 3.2 / 2.5 | s / daño / m / s | |
| `BETO.leash` / `follow` | 9 / 4.5 | m | Echa a andar / se detiene |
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
| `MOOD.deadPanels` | 0.15 → 0.62 | proporción | Paneles muertos, del piso 1 al 9 |
| `MOOD.flicker` | 0.35 → 0.8 | proporción | Filas que parpadean |
| `MOOD.ambient` / `fog` | 0.5 → 0.16 / 0.014 → 0.04 | intensidad / densidad | La luz sin fuente y la niebla |
| `MOOD.bounce` / `torch` | 0.8 / 24 | proporción / cd | Lo que rebota de las lámparas; la lámpara de la cabeza |
| `SURGE.first` / `every` | 8–16 / 15–28 | s | El primer corte del piso y los siguientes |
| `SURGE.dark` / `back` / `torch` | 1.6 / 1.1 / 0.12 | s / s / proporción | A oscuras, volviendo, y lo que queda de la lámpara |
| `LURK.count` | 0 · 1 · 2 | robots | Piso 1 · pisos 2 a 4 · pisos 6, 7 y 9 (y el 8 en visitas posteriores) |
| `LURK.near` / `hp` | 3.2–6 / 0.6 | m / proporción | Dónde aparece y cuánto aguanta |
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
- Si el gerente general cae, los robots apagados por él no dejan espresso.
- Caer en el piso 8 después de la llegada de Beto: el piso se repite sin emboscada, y Beto sube a los pocos segundos.
- Ganar la emboscada (derribar a los quince) también trae a Beto.
- Un aviso de Beto pasa por delante de la frase que se estaba mostrando.
- `?floor=8` en desarrollo: hay emboscada solo si la partida no la ha visto.

## Preguntas abiertas
- [ASSUMPTION] Toda la dificultad está sin probar con una persona: los números salen de cálculo, no de juego. Los guardias y las sillas la suben desde el piso 3, y el director general llama ahora a dos guardias de verdad.
- [ASSUMPTION] Los charcos y el ritmo de las tazas suben la dificultad de los pisos altos sin haberla probado: en el piso 9 hay 6 lanzadores y un charco quita 17 de salud por segundo.
- [ASSUMPTION] ¿Se ve lo suficiente en los pisos 8 y 9? Depende de la pantalla; la lámpara es `MOOD.torch`.
- El sonido es sintetizado (sin archivos): sirve de ambiente, no está mezclado ni probado con cascos.
- [ASSUMPTION] Las ventajas, el gerente general y las torres siguientes salen de cálculo: nadie los ha jugado. Nueve ventajas acumuladas pueden hacer fácil el piso 10.
- El tono cambia: la cocina es café real y la torre es una pelea de caricatura ([D-011](../../GDD.md#decisiones)). Las noticias del [rival](../rival/design.md) preparan el cambio ([D-020](../../GDD.md#decisiones)); falta ver si basta.
- [ASSUMPTION] Los robots sentados tardan más en entrar en la pelea: los pisos con muchos escritorios pueden quedar algo más fáciles. Sin probar con una persona.
- [ASSUMPTION] Beto hace más fáciles los pisos 8 a 10: cura sin límite junto al carro. Sin probar con una persona; quizá haya que subir esos pisos o limitar el café del carro.
- [ASSUMPTION] La emboscada se ve poco oscura: la luz de rebote del piso está calculada de antemano y no se apaga con los paneles.
- Los robots que no se encienden no reciben café: las tazas los atraviesan.
- El tanque de la espalda solo se ve en la pantalla de entrada; en primera persona se ven el rociador y su manguera.

## Historial
- 2026-12-22: diseñada y en código.
- 2026-12-22: pisos oscuros, lo que se cae, los de las sillas, seguridad desde el piso 5, manchas, sonido.
- 2026-12-23: pisos más claros ([D-013](../../GDD.md#decisiones)): `MOOD` con menos niebla, más luz y menos paneles muertos; la pregunta de si se ve lo suficiente en los pisos 8 y 9 sigue abierta hasta probarlo una persona.
- 2026-12-23: charcos tóxicos que queman (regla 17); más lanzadores y tazas más seguidas con cada piso.
- 2026-12-23: ventajas entre pisos, salud y tanque por personal y sucursales ([D-017](../../GDD.md#decisiones)), jefe de seguridad en el piso 5, torres siguientes más duras. Dibujo más rápido y escalones de calidad nuevos ([D-019](../../GDD.md#decisiones)).
- 2026-12-24: la entrada, la nota de cada piso y el final cambian con la empresa (`kitchen/idle/story.js`, [D-020](../../GDD.md#decisiones)).
- 2026-12-25: paso 2 de [historia](../../../historia.md) ([D-022](../../GDD.md#decisiones)): robots en lugar de corporativos y guardias, que esperan apagados (regla 22); megafonía (23); gerente general en lugar del jefe de seguridad (20); emboscada del piso 8 (24) y Beto (25).
- 2026-12-29: robots sentados (26), los que no se encienden (27), las órdenes de Brandt contra Beto (28), trajes y disfraces (29), nota del gerente general (30).
- 2026-12-30: la torre da miedo ([D-050](../../GDD.md#decisiones), deja sin efecto D-013): pisos más oscuros y con más niebla, solo el piso 1 de exhibición, cortes de corriente (31) y robots que aparecen en la oscuridad (32). Por fuera, vista desde la cafetería, la torre tiene fachada de vidrio piso a piso, oficinas cuya luz falla y balizas rojas en la azotea (`kitchen/idle/shore.js`).
