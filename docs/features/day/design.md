# El día de la cafetería

**Status:** in progress · **Actualizado:** 2026-12-30 · [GDD](../../GDD.md) · [Implementación](implementation.md) · [Pruebas](testing.md) · [Historia](../../../historia.md)

La partida tiene días: mañana, tarde, noche y cierre de caja. Dan una meta corta a cada sesión y un buen momento para parar. Con el día llegan una prueba nueva en la cola, la cata a ciegas contra el rival y dos decisiones con consecuencia. Con la mejora «Turno de noche», el día se puede alargar una parte más, la madrugada, que se juega casi a oscuras.

## Reglas
### El día
1. **Tres partes**, en orden: mañana, tarde y noche (`DAY.parts`). El reloj corre solo mientras se juega: ni en ausencia, ni en juego libre, ni durante una escena.
2. **Cada parte da algo y ninguna quita nada:** por la mañana los pedidos pagan más; por la tarde los clientes esperan más; por la noche una propina completa da más reputación.
3. **La luz y la música cambian con la hora.** Por la mañana hay un filtro cálido muy leve sobre la imagen. El resto lo hace `kitchen/fx/hours.js` (reglas 88 a 92 de [el salón](../salon/design.md)): el cielo cambia, lo de afuera se oscurece hacia la noche, se encienden los faroles y el interior conserva sus lámparas. Las sombras horneadas no se mueven.
4. **La meta del día** es un número de pedidos servidos. Sube uno cada tres días, con un tope.
5. **Cierre de caja:** acabada la noche, cuando no hay pedido en mano ni otra tarjeta abierta, sale la cuenta del día: pedidos, perfectos, clientes que se fueron, monedas y propinas. Cumplida la meta, hay premio en monedas y reputación. Sin cumplirla no se pierde nada. Lo que sí pesa son las **quejas y reclamos**: cada cliente que se fue sin pagar quita `REP.walkout` de reputación, y la tarjeta lo dice en su fila ([D-035](../../GDD.md#decisiones)).
6. El día siguiente empieza al cerrar la tarjeta. Hasta entonces sigue siendo de noche, tarde lo que tarde el jugador. Al cerrarla se ve el cierre: las luces se apagan y, el primer día y cada cinco, el dueño va a su carro (D-034); el día cambia con la pantalla en negro.
7. Una cafetería nueva sigue en el mismo día.

### La limpieza del local
16. **El salón se ensucia con las horas:** cada `DIRT.every` segundos del día aparece algo en uno de diez sitios: café derramado, migas, pisadas, un vaso tirado, arena de la playa o una mesa usada. Nunca hay dos cosas en el mismo sitio.
17. **Se limpia a mano y a cualquier hora:** se mira y se pulsa E. La línea del día dice cuántas quedan. La suciedad de hoy no molesta a nadie.
18. **Al cerrar caja** la tarjeta dice cuántas quedan y qué puede costar. Con el local sucio, Enter, Escape o volver a la cocina con un clic llevan a **limpiar antes**; dejarlo así pide su propio botón. Mientras se limpia los clientes se van y no hay pedidos. Al limpiar lo último la tarjeta vuelve sola; Enter la pide antes.
19. **Si se abre sucio, los clientes se quejan:** lo de ayer amanece en su sitio. A los `DIRT.first` segundos se queja el primero, en voz alta, y luego otro cada `DIRT.each`, hasta `DIRT.most` en el día y nunca más que sitios de ayer queden sucios. Limpiarlo corta las quejas.
20. Cada una cuenta como una [queja](../reputation/design.md) del día y quita `REP.walkout` al cerrar caja ([D-047](../../GDD.md#decisiones)). La tarjeta las muestra aparte.
21. Una cafetería nueva empieza limpia.

### La prueba del vaso
8. Un cliente trae un café del rival y pide el mismo método, para tomarlos uno al lado del otro. Se ve en el ticket. Con la propina completa paga el doble y da reputación; si no, paga como cualquiera.
9. Deja de venir cuando la empresa del rival es tuya.

### La cata a ciegas
10. Se pide en la tienda, junto a la compra del rival, desde una parte del mercado (`DUEL.share`). Un intento por día.
11. Empieza con el pedido siguiente. Hay que servir tres seguidos sin errores y con la propina completa. Un error, una propina incompleta, un cliente que se va o volver a empezar un café con un error la pierden.
12. Ganada, esa empresa cuesta menos y sube la reputación. La empresa siguiente vuelve a pedir su cata.

### Las decisiones
13. **El enviado de la torre** espera una respuesta. «Este café no se vende» da reputación y acerca los sabotajes; «Lo voy a pensar» los aleja. Dura hasta la cita en la torre.
14. **Los granos baratos:** con cuatro cafeterías, Beto recibe un camión sin finca en la etiqueta. Devolverlos da reputación. Aceptarlos sube lo que ganan las estaciones, pero una taza perfecta deja de dar reputación extra y no le quita clientes al rival.
15. Tras unos pedidos, Doña Carmen lo nota. Se tiran los sacos (cuesta monedas y da reputación) o se dice que es solo este mes (resta reputación). **Siempre se pueden tirar después, desde la tienda:** el expediente nunca queda bloqueado.

### El turno de noche
En pantalla esta parte se llama «Madrugada», porque la tercera parte del día ya se llama «Noche».

22. Con la mejora «Turno de noche» comprada, la tarjeta del cierre de caja trae un segundo botón: «Seguir abierto: turno de noche». Se ofrece una vez por día. Enter, Esc y B siguen abriendo el día siguiente: la madrugada solo empieza con su botón.
23. La madrugada es una cuarta parte del mismo día (`NIGHT.part`). Sus pedidos cuentan para la meta y, al acabar, la caja se vuelve a contar con todo lo del día.
24. **Menos clientes:** el riel tiene dos tickets como mucho (`NIGHT.queue`) y, después de cada pedido servido, nadie llega al mostrador durante unos segundos (`NIGHT.gap`). La tarjeta de la cocina lo dice.
25. **Más raros:** más pedidos traen condición (`NIGHT.cond`) y más personas tienen una rareza (`NIGHT.quirk`). Las señales siguen sin mentir: una persona muestra una como mucho; un infiltrado, dos o tres.
26. **Más infiltrados:** llegan `NIGHT.spy` veces más a menudo, con las condiciones de siempre (reputación 2 y un rival que sabotee).
27. **Más reputación:** lo que da un pedido servido se multiplica por `NIGHT.rep`. No cambia lo que dan la prueba del vaso, el crítico ni un infiltrado descubierto.
28. **A oscuras:** se apaga parte de la luz del salón (`NIGHT.dark`) y más aún la de la cocina y el almacén, que vienen horneados más claros (`NIGHT_SHIFT` en `idle/world.js`: ×1.5 y ×1.3). La encimera se sigue leyendo. Afuera es noche cerrada y la imagen toma un tono frío. Suena la música de la noche.
29. Los habituales del día se van a casa y en la barra se sienta Inés, enfermera de noches (reglas 118 a 125 de [el salón](../salon/design.md)). El lote de la caficultora puede llegar igual, pero Ofelia no baja de madrugada.

## Números
En `DAY`, `DUEL`, `BEANS`, `ENVOY` y `GUESTS.taste`, `kitchen/idle/config.js`. Todos son [ASSUMPTION]: el simulador no juega el día ni las decisiones.

| Nombre | Valor | Unidad |
|---|---|---|
| Cada parte del día | 240 | s de juego |
| Mañana / tarde / noche | pago ×1.2 / espera ×1.3 / +1 | — / — / reputación |
| `DAY.goal` | 4 pedidos, +1 cada 3 días, máximo 9 | pedidos |
| `DAY.prize` | lo mayor entre 60 s de estaciones y 3 pedidos; +5 | monedas; reputación |
| `DIRT.every` | 85 (ocho cosas en un día entero) | s del día |
| `DIRT.first` / `each` / `most` | 20 / 75 / 3 | s; s; quejas en un día (−6 de reputación, un poco más que el premio de la meta) |
| `GUESTS.taste` | desde reputación 1; 10 % de los tickets; pago ×2; +5 | |
| `DUEL` | 30 % del mercado; 3 tazas; precio ×0.7; +20 | |
| `BEANS` | 4 cafeterías; estaciones ×1.25; se nota a los 8 pedidos | |
| `BEANS`, reputación | +10 al devolverlos, +15 al tirarlos, −15 al quedárselos | |
| `BEANS.seconds` | 60 | s de estaciones que cuesta tirarlos |
| `ENVOY` | intervalo entre sabotajes ×0.8 o ×1.3; +5 | |
| `NIGHT.part` | 240 | s de juego que dura la madrugada |
| `NIGHT.queue` / `NIGHT.gap` | 2 / 12 | tickets en el riel / s sin nadie tras servir |
| `NIGHT.cond` / `NIGHT.quirk` | 0.6 / 0.5 (de día 0.3 / 0.25) | probabilidad por ticket |
| `NIGHT.spy` | ×2.5 | veces más infiltrados |
| `NIGHT.rep` | ×2 | reputación de un pedido servido |
| `NIGHT.dark` | 0.55 | parte de la luz del salón que se apaga (cocina 0.82, almacén 0.71) |

## Casos límite
- El Enter que iba al pedido siguiente no cierra la cuenta del día: la tarjeta ignora las teclas 0.9 s.
- Con un pedido en mano, el cierre espera a que se sirva o se vaya.
- Una partida de antes que ya oyó al enviado no tiene respuesta: los sabotajes siguen como estaban.
- Con menos de tres cosas de ayer, hay como mucho una queja por cada una.
- Quien limpia lo de ayer antes de que se siente el primer cliente no recibe quejas.
- Con los diez sitios sucios no aparece nada más.
- Si nadie está sentado cuando toca una queja, se lee igual bajo las monedas.
- Un guardado de antes de la limpieza abre con el salón limpio.
- Tirar los granos nunca deja la caja en negativo.
- Abrir una cafetería nueva con la cata a medias la cancela; se puede volver a pedir al día siguiente.
- Sin la mejora «Turno de noche», la tarjeta del cierre es la de siempre.
- Una partida guardada en plena madrugada vuelve en la madrugada. Una partida de antes no tiene madrugada en curso.
- El tiempo fuera no cuenta como madrugada: su reloj, como el del día, solo corre jugando.
- **Local sucio y turno de noche a la vez:** la tarjeta del cierre trae los tres botones: limpiar primero, abrir el día siguiente y seguir abierto. De madrugada el local se sigue ensuciando al mismo ritmo (`DIRT.every`), así que un día con madrugada ensucia once veces en vez de ocho, sin pasar nunca de un sitio sucio por lugar. La pausa sin clientes de la madrugada (regla 24) y la del cierre mientras se limpia (regla 18) son distintas: la cocina solo dice «turno de noche» en la primera.

## Preguntas abiertas
- ¿Doce minutos por día es lo justo? Una sesión de 5 a 30 min (GDD) da de medio día a dos días y medio.
- Nadie ha jugado la cata: tres tazas perfectas pueden ser pocas con la máquina pro.
- Los números de la madrugada son [ASSUMPTION]: nadie la ha jugado y el simulador no juega el día. Si la reputación ×2 resulta demasiado, es lo primero que hay que bajar.
- [ASSUMPTION] Ocho cosas al día y tres quejas como tope son de partida: nadie lo ha jugado. ¿Limpiar al cierre cansa a la quinta vez? El personal contratado podría encargarse de una parte.
- No hay clima ni el sol se mueve. Si se quiere, es otro trabajo: la luz del salón viene horneada.

## Historial
- 2026-12-28: diseñada y en código.
- 2026-12-29: quejas y reclamos en el cierre (D-035).
- 2026-12-30: el local se ensucia con las horas y se limpia al cierre (reglas 16 a 21, D-047).
- 2026-12-30: el turno de noche (reglas 22 a 29, D-049).
