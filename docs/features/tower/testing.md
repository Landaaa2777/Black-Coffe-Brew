# La torre: pruebas

**Actualizado:** 2026-12-22 · [Diseño](design.md) · [Implementación](implementation.md)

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
