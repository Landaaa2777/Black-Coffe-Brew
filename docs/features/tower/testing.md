# La torre: pruebas

**Actualizado:** 2026-12-25 · [Diseño](design.md) · [Implementación](implementation.md)

## Criterios de aceptación
Todos en `tools/kitchen-tests/tower.mjs` (Chrome sin ventana, 2026-12-22, 46 comprobaciones).

- [x] Sin la compra pagada, la torre está cerrada; con ella, el panel invita a subir.
- [x] El piso 1 tiene tres corporativos y ninguno lanza; el piso 2, cuatro y dos lanzan.
- [x] Una taza quita 35 de salud; el chorro daña y gasta el tanque, que se rellena.
- [x] Sin moverse, los corporativos derriban al jugador; reintentar deja el piso como al principio, con los muebles en pie.
- [x] De camino, los corporativos tiran cosas.
- [x] El piso 5 trae un guardia entre siete, con más del doble de salud, y corporativos que lanzan sillas; el aviso lo dice y parte del techo está muerto.
- [x] Un corporativo levanta una silla y la lanza; el guardia camina, se echa atrás y embiste.
- [x] El piso acaba hecho un desastre: cosas tumbadas, café y papeles en la moqueta.
- [x] Un guardia derribado siempre deja un espresso.
- [x] El piso 9 tiene tres guardias entre once y un techo más oscuro que el piso 5.
- [x] El ascensor no sube con corporativos en pie; despejado, sube y el piso queda guardado.
- [x] El director general persigue, avisa, embiste y se cansa; a la mitad de su salud llama a dos guardias.
- [x] Al caer, la empresa queda comprada y guardada, y al volver la torre sigue ganada.
- [x] Ningún error en la consola.
- [ ] Una persona sube los diez pisos y vence al director general sin trucos. *(no probado)*
- [ ] 60 fotogramas por segundo o más a 1600 × 900. *(medido en Intel UHD integrada: 40 con todo y de 49 a 57 sin oclusión, que es donde se queda sola; sin medir en una gráfica dedicada)*
- [x] *(tower-story.mjs)* Los robots del piso 1 esperan apagados y no se mueven; despiertan uno tras otro, o al acercarse, o con café.
- [x] *(tower-story.mjs)* Brandt habla por megafonía al empezar el piso, con su retrato; la voz grabada, una vez por piso.
- [x] *(tower-story.mjs)* Piso 5: el gerente general (350 de salud, barra propia, aviso), se mantiene lejos y hace correr a los robots; al caer, todos se apagan.
- [x] *(tower-story.mjs)* Piso 8, primera vez: sin luz, quince robots despiertos a la vez; no se puede perder; llega Beto, dice su frase y queda guardado.
- [x] *(tower-story.mjs)* Beto lanza sacos que dañan, cura junto al carro, sigue al jugador y se detiene antes; avisa de una embestida.
- [x] *(tower-story.mjs)* Piso 8 otra vez: sin emboscada, Beto sube solo. Pisos 9 y 10: está desde el principio; Brandt habla en persona; las frases se traducen.
- [x] *(tower-story.mjs)* Piso 2: en el piso 1 no hay cortes; en el 2 el primero llega entre 8 y 16 s y falta un robot. Al cortar (`towerDebug.fail()`) todas las filas quedan a 0 y la lámpara por debajo de 4 cd; aparece un robot a menos de 6.6 m, despierto, con 42 de salud, y sale la pista. La luz vuelve y la lámpara queda en 24 cd. En el piso 5 no falta ninguno.
- [ ] El sonido se oye bien y no molesta. *(no probado: las pruebas no tienen audio)*

## Comprobaciones a mano
1. `npm run dev`, abrir `tower.html?floor=1`: apuntar, lanzar tazas, rociar, despejar y tomar el ascensor.
2. `tower.html?floor=10`: esquivar de lado la embestida y pegar mientras jadea.
3. Cambiar de idioma en el panel: título, historia y nota del piso cambian.
4. `tower.html?floor=5`: ver al guardia embestir y a alguien lanzar una silla; `tower.html?floor=9`: comprobar que la lámpara basta para ver.
5. `tower.html?quality=0` y `?quality=3`: comparar la imagen con todo y con lo mínimo.

## Historial
- 2026-12-22: criterios escritos.
- 2026-12-22: criterios de guardias, sillas, muebles y luces; fotogramas medidos.
- 2026-12-25: `tools/kitchen-tests/tower-story.mjs` (27 comprobaciones) para robots, megafonía, gerente general, emboscada y Beto. `tower.mjs` actualizada al gerente general; aparta a Beto (`alone()`) donde mide salud exacta. Ejecutadas aquí con Chrome sin tarjeta gráfica (SwiftShader): 27/27 y 60/60.
- 2026-12-29: `tower-story.mjs` 27/27 con los robots sentados y los que no se encienden. Sin comprobaciones propias todavía para sentados, caídos, trajes y disfraces: falta mirarlos en el juego.
- 2026-12-30: `tower-story.mjs` 33/33 con los cortes de corriente y los robots que no estaban (reglas 31 y 32); `tower.mjs` 61/61 y `tower-truth.mjs` 7/7 con el ambiente nuevo. Capturas de los pisos 2, 4, 7 y 9 miradas a mano; falta que lo juegue una persona: si los pisos altos se ven lo suficiente y si el susto llega.
- 2026-12-30: mirados en fotos del navegador (Chrome sin tarjeta gráfica, calidad baja): en el piso 2, un robot que no se enciende sentado con las manos en el teclado y, al chocar con él, caído en la alfombra (`towerDebug.husks()[0].down` cierto); un robot sentado que al despertar queda de pie (`seated` falso); el mandil verde de los de barra y el overol azul con gorra de los de mantenimiento (piso 6); Brandt con bigote en la segunda torre y con sombrero en la tercera (piso 10, `?level=1` y `?level=2`). El gesto de levantarse de la silla, cuadro a cuadro, no se vio: solo el antes y el después. Siguen sin comprobación automática.
