# El salón, el malecón y su gente · Pruebas

**Status:** in progress · **Actualizado:** 2026-12-30 · [Diseño](design.md)

## Visita sin modificar la partida

Inicia Vite en el puerto 5180. En la [visita al salón](http://127.0.0.1:5180/kitchen.html?visita=salon) haz clic en el juego y camina con WASD. Las teclas 1 a 5 recorren la vivienda, el mirador, el patio y la escalera. Las teclas 6 a 9 llevan al salón, las mesas, la cocina y el frente. El 0 vuelve al mural.

- Entra al [almacén](http://127.0.0.1:5180/kitchen.html?visita=almacen), avanza recto, gira a la derecha y acércate al tablero de luz. Vuelve al salón. Beto se ve sentado en la visita. Para hablar con él, juega en la historia después de su regreso y pulsa E mirando hacia su escritorio.
- Compara el [mural sobre los sofás](http://127.0.0.1:5180/kitchen.html?visita=mural) con el [lateral de la terraza](http://127.0.0.1:5180/kitchen.html?visita=terraza). Comprueba también la vista desde la entrada y desde la barra.
- En la [prueba de limpieza](http://127.0.0.1:5180/kitchen.html?visita=limpieza) la luz ya está reparada. Mira cada objeto y pulsa E. El café abre al despejar lo último. Las contraventanas están junto a las mesas cuadradas.
- Recorre el paso entre mesas hasta la ventana y regresa por el lado de la barra. Prueba el almacén y las tres correderas de arriba desde ambos lados. En la cocina basta con caminar hacia las medias puertas.

## Automáticas

| Prueba | Qué mira |
| --- | --- |
| `node tools/kitchen-tests/salon.mjs` | Mide los huecos, los taburetes y las rutas de los asientos disponibles. Prueba las 64 combinaciones de cajas y fundas antes y después de cargar la calle. |
| `node tools/kitchen-tests/seat-pose.mjs` | Compara las manos y mangas del modelo real con cuatro tipos de superficie y tres estaturas. |
| `node tools/kitchen-tests/salon-play.mjs` | Cruza los pasillos con WASD, se sienta con E, mide la separación al entrar cinco clientes y simula 22 pedidos con entrega, sorbos, salida y relevo del personal. Comprueba que se compartan las cinco geometrías de la vajilla y se liberen los materiales al salir. |
| `node tools/kitchen-tests/ambient.mjs` | Prueba la limpieza, ambas puertas de la planta baja, la ida y vuelta al tablero de luz con WASD, las alturas de apoyo y las visitas sin cambiar el guardado. Reanuda una partida de prueba con las fundas puestas y comprueba los asientos. |
| `node tools/kitchen-tests/facade.mjs` | Comprueba el vidrio, la entrada, las juntas, las sombrillas y el mural. |
| `node tools/kitchen-tests/residence-geometry.mjs` y `node tools/kitchen-tests/residence.mjs` | Revisan la geometría, la escalera, los pasos y las correderas superiores. |
| `node tools/kitchen-tests/daylight.mjs` | Mide el haz durante el movimiento y verifica los cambios de calidad, hora y suministro eléctrico. |
| `node tools/kitchen-tests/scene-perf.mjs http://127.0.0.1:5180/ high 180 5` | Genera JSON con cinco series de 180 fotogramas por vista. Repetir con `low` y con la versión de referencia por separado, en el mismo equipo. |
| `node tools/kitchen-tests/scene-memory.mjs http://127.0.0.1:5180/ 10` | Repite diez rondas de 22 entregas y comprueba la reutilización de la vajilla, los asientos y las tareas al vaciar el local. |
| `node tools/idle-tests.mjs` | Las escenas están bien formadas (la apertura puede tener hasta nueve líneas). |
| `node tools/i18n-tests.mjs` | Todos los textos nuevos tienen español y portugués. |
| `node tools/kitchen-tests/world.mjs <carpeta>` | La película de apertura y su escena, los catorce elementos que se despejan con E y la luz que vuelve, Beto, el anuncio del televisor y el comentario, el enviado, el personal que se ve. |
| `node tools/kitchen-tests/shore.mjs <carpeta>` | La vista lejana llega después y la planta está en su punta del acantilado; la ventana se abre con E, corre su película sin que hable nadie, queda abierta y se guarda. |
| `node tools/kitchen-tests/coast.mjs <carpeta>` | La costa sola: playa llena y pocos botes, nadie en el aire ni junto al desagüe, cinco minutos sin choques de carros ni de botes, la hora, ninguna ave de noche, el nivel bajo, el costo y los pelícanos. |
| `node tools/kitchen-tests/regulars.mjs <carpeta>` | Don Lucho está en la barra desde el primer día y Doña Carmen llega con el salón despejado; la primera charla se guarda y después dicen una frase. |
| `node tools/kitchen-tests/night.mjs <carpeta>` | El turno de noche (Inés en la barra, los del día se van) y las conversaciones: Rosa detrás de la barra, una por cuota de mercado y una por día; Ofelia llega con el lote y se va al cierre. |
| `PART=1 node tools/kitchen-tests/summons.mjs <carpeta>` (y `PART=2`, `PART=3`) | La cita en la torre: rechazar (1); firmar, el ingreso se duplica y los tres pasos del contrato (2); el final y empezar otra vez (3). |
| `node tools/kitchen-tests/file.mjs <carpeta>` | El expediente: Beto lo abre, Vidal vuelve, Beto y Carmen dan lo suyo, la tienda lo muestra, y el reportaje sale solo cuando está completo. |
| `node tools/kitchen-tests/tower-truth.mjs <carpeta>` | La última torre: Brandt cae, se levanta, nada lo hiere mientras tanto, habla y vuelve a pelear; la segunda vez se apaga. En las otras cae una vez. |
| `PART=1 node tools/kitchen-tests/films.mjs <carpeta>` (y `PART=2`) | La noche en el depa, el recuerdo del trabajo perdido y el recorrido por la calle del juego que abren la partida, el ratón tomado sin puntero y la pausa de la película y de la charla (1) y la película del aditivo al volver del piso 7 (2): sus frases, y que siguen a su escena. |
| `node tools/kitchen-tests/fixes.mjs <carpeta>` (`ONLY=1` o `ONLY=2` para una parte) | Polvo, focos y tablas se despejan y se guardan; el tablero junto a Beto; clientes que tiemblan; el informe en el televisor. |
| `node tools/kitchen-tests/direct.mjs <carpeta>` | El juego empieza solo con el primer pedido; la pantalla de comandas; la tablet del mozo; `?menu` abre la práctica. |
| `node tools/kitchen-tests/back.mjs <carpeta>` | El primer día no hay nadie; Tomás y Beto vuelven con su película y se quedan; una partida anterior los conserva. |
| `node tools/kitchen-tests/opening.mjs <carpeta>` | El primer día a mano: el tablero se abre, da luz, se cierra y se vuelve a abrir; las trece cosas que quedan se alcanzan y se despejan con E, sin nadie dentro hasta la última; el primer pedido se toma con E; la isla se rodea andando. |
| `node tools/kitchen-tests/arrival.mjs <carpeta>` | La primera hora de una partida nueva, sin tocar el guardado de pruebas: el recorrido por la calle del juego con sus cuatro frases, Don Anselmo y la caja de herramientas, el jugador afuera frente a la puerta, la cafetería cerrada sin luz ni pedidos, las tablas sobre el vidrio, el tablero de luz en tres veces, la apertura y el primer pedido sin receta hasta tomarlo. |
| `node tools/kitchen-tests/touch.mjs [foto]` | Teléfono emulado: la palanca camina, un segundo dedo mira, E toma lo que se apunta, salen X y R, la tarjeta se pliega. Con `PORTRAIT=1`, en vertical. |
| `node tools/kitchen-tests/perf.mjs [foto]` | Cuánto se dibuja por cuadro desde cinco lugares, y que el exterior llega después. |
| `node tools/kitchen-tests/methods.mjs <carpeta>` | Los métodos de la isla se completan con los pasos acortados. |
| `node tools/kitchen-tests/looks.mjs <carpeta>` | Las doce capas de la imagen: el mismo cuadro del salón con cada una, sin errores en la página. |
| `node tools/kitchen-tests/upstairs.mjs <carpeta>` | El segundo piso: seis mesas, doce sillas y seis sombrillas en el mirador; las sombrillas se abren y se atan con el piso; un cliente sube por la escalera, el mozo le toma el pedido y le sube la taza; con el piso cerrado nadie sube y nadie del salón cambia de piso; el jugador llega a cada mesa sin atravesarla. |
| `node tools/kitchen-tests/look-around.mjs <carpeta> <vistas>` | Fotos desde puntos elegidos, para mirar. |

## Comparar el rendimiento

Con el servidor de desarrollo en marcha, ejecuta un perfil a la vez. El último número es la cantidad de series por vista.

```sh
node tools/kitchen-tests/scene-perf.mjs http://127.0.0.1:5180/ high 180 5
node tools/kitchen-tests/scene-perf.mjs http://127.0.0.1:5180/ low 180 5
```

- Se usa un perfil temporal de Chrome y una visita sin escritura. Ajusta `CHROME_PATH` si Chrome está en otra ruta y `CHROME_ARGS` si tu equipo usa otro controlador gráfico. El ensayo requiere los controles de prueba del servidor local. La compilación pública los excluye.
- Para comparar con `ff428ae`, sirve esa revisión desde otra carpeta y usa este mismo script apuntando a su puerto. Repite invirtiendo el orden de las versiones. Compara siempre el mismo nivel y los mismos píxeles internos. La calidad adaptativa de una partida normal puede cambiar ambos.
- El ensayo espera 75 fotogramas antes de medir cada vista. Recorre la ventana de la cocina, el cruce de las mesas y el frente. Luego coloca cinco y 22 clientes sentados con el pedido tomado. La referencia conserva cuatro plazas libres en el último caso.
- El JSON contiene FPS, tiempos por fotograma, llamadas de dibujo, triángulos y tiempos de GPU cuando Chrome los expone. Un P95 de 20 ms significa que el 95 % de los fotogramas tardó como máximo 20 ms en esa serie. Compara las medianas y revisa también la dispersión entre series.
- La visita libre mantiene la tarde. `daylight.mjs` fija la hora y la corriente para comparar la planta alta y la cocina en condiciones controladas. La partida normal conserva el ciclo del día.

## Comprobar la memoria del salón

Ejecuta `node tools/kitchen-tests/scene-memory.mjs http://127.0.0.1:5180/ 10` con el mismo servidor de desarrollo. Antes de medir, la prueba termina de calcular el contorno de los recipientes de la cocina para los derrames. Cada ronda repite las mismas elecciones de 22 clientes, recibe sus pedidos, les sirve y espera a que se retiren. Para medir una revisión antigua añade `--report-only` al final. Así se conservan las comprobaciones de servicio sin exigir que la versión anterior comparta la vajilla.

- Comprueba que las 22 entregas utilicen cinco geometrías de vajilla en total. Al terminar deben quedar libres las mesas y vacía la cola del mozo.
- Compara el recuento de geometrías, texturas y programas de Three.js entre rondas de una misma ejecución. La decoración que se carga al abrir el juego puede variar entre ejecuciones.
- Chrome recoge la basura en el perfil temporal de la prueba después de cada ronda. El informe separa el espacio ocupado en el montón de JavaScript (`jsHeapBytes`) y los datos auxiliares de V8 (`backingStorageBytes`). Ninguna de estas cifras mide la memoria total de vídeo.

## A mano

1. Partida nueva: ver la película entera sin saltarla; el cartel se lee; Don Anselmo mira a la cámara.
2. Caminar de la cocina al salón por la media puerta, al almacén y a la terraza. Intentar salir por los bordes.
3. Sentarse en una silla, un taburete y un sillón. Levantarse con E y con un paso.
4. Despejar todo y comparar la luz del salón antes y después.
5. Mirar el mar y la costa desde la terraza en una máquina modesta: que no baje el ritmo. Con Z se ven de cerca la playa y el muelle.
6. En un celular de verdad: caminar con la palanca hasta la terraza, mirar con el otro dedo, preparar un espresso entero, abrir la ventana.
7. En una computadora potente y en una modesta: que no baje el ritmo con el salón lleno de clientes.
8. De noche (dejar correr un día entero, 12 minutos): que el cielo oscurezca, salgan la luna y las estrellas, los faroles alumbren la vereda y la cafetería se vea encendida desde la calle. Que se pueda caminar por la calle sin perderse.
9. Cerrar el día: que las ventanas se apaguen y, el primer día, el dueño llegue al carro. Que se pueda saltar.
10. Empujar la media puerta de la cocina desde los dos lados; que no se atraviese y que vuelva sola.
11. Oír la cocina (música de ascensor) y el salón (murmullo con gente, música): que no se pisen al cruzar la puerta.
12. Correr con Shift y saltar con Espacio en el salón, la terraza y la calle; en un celular, el botón de salto y correr llevando el dedo fuera del aro.
13. Al atardecer, desde la terraza: el camino de destellos del sol en el mar. De noche: el de la luna, y el brillo del aire en cada farol de la calle.
14. Partida nueva: el yeso caído, la silla rota, los listones y las tazas rotas se van al limpiar cada mancha; el listón que cuelga, al cambiar el foco.
15. Cargar con la red lenta: la barra muestra un porcentaje desde el primer segundo y nunca retrocede.

## Historial
- 2027-01-02: las voces de los diálogos nuevos, 441 por idioma en español, portugués e inglés, sin ninguna pendiente: `voices.mjs` 26/26 y `films.mjs` con `PART=1` 15/15. El prólogo de la dueña, a su ritmo y en los tres idiomas: cada voz empieza con su subtítulo y ninguna corta a la anterior. En inglés, el detector de acento todavía da por nativas unas 14 frases (`film-wake-2` a `4`, `film-drive-1` y `3` de la dueña, `summons-4`, `window-1` y otras): se probaron muchas tomas y no cambian. Pendiente de una persona: escucharlas.
- 2027-01-02: los diálogos reescritos (D-061), el narrador en cursiva y el carro que esquiva al estacionado (D-062): `films.mjs` con `PART=1` 15/15 (con la revisión nueva del carro: lo rodea y termina en su sitio) y con `PART=2` 4/4, `dialogue.mjs` 33/33, `arrival.mjs` 18/18, `file.mjs` 11/11, `summons.mjs` 5/5, `voices.mjs` 26/26, `tower.mjs` 61/61, `tower-story.mjs` 33/33, `tower-truth.mjs` 7/7, `night.mjs` 33/33, `world.mjs` 18/18, `day.mjs` 22/22, `shore.mjs` 12/12, `regulars.mjs` 8/8, `back.mjs` con `LAST=1` 3/3, `sabotage.mjs` 20, `guests.mjs` 19, `languages.mjs` 17, `locals.mjs` 15, `salon.mjs` y `daylight.mjs` bien. `file.mjs` y `films.mjs` buscaban frases que ya no existen; `arrival.mjs` y `night.mjs` ahora esperan lo que tarda el juego en una máquina lenta, y `arrival.mjs` pasa completo por primera vez en la de sin tarjeta gráfica. En `tower.mjs` el charco de la taza que falla no salió en una de dos corridas: depende del azar. Pendiente de una persona: leer los diálogos en voz alta y ver la llegada en una PC rápida.
- 2027-01-01: el prólogo nuevo (D-059) y el ratón y la pausa de las películas (D-060): `films.mjs` con `PART=1` 14/14, `dialogue.mjs` 33/33 `summons.mjs` 5/5, `world.mjs` 18/18, `day.mjs` 22/22, `opening.mjs` 17/17, `voices.mjs` 26/26, `free.mjs` 9/9, `menu.mjs` 19/19, `regulars.mjs` 8/8 y `touch.mjs` sin fallos, con Chrome sin tarjeta gráfica. `arrival.mjs` 16/18: la vista aérea no llega en el tiempo de la prueba y el brillo de la luz queda en 0.8, igual que antes del cambio; la vista aérea sí se comprueba en `films.mjs`. Aparte, con un navegador que niega el ratón hasta el primer clic y con una pantalla táctil: no se ve el puntero, el primer clic no salta nada y se pausa con el botón. Los planos se miraron en capturas con los dos personajes. Falta oír el prólogo entero con parlantes.
- 2026-12-30: `world.mjs` salta la película de apertura hasta ver a Don Anselmo (ahora empieza en el depa y sigue en el carro, D-038); 17/17. `films.mjs` con `PART=1` 8/8, `regulars.mjs` 8/8, `residence-geometry.mjs` y `salon.mjs` OK, con Chrome sin tarjeta gráfica.
- 2026-12-30: `upstairs.mjs` 19/19 con Chrome sin tarjeta gráfica y las esperas de la prueba alargadas (a 3 cuadros por segundo, con sus esperas normales quedan 15/19: el mozo, las sombrillas y el paseo con W no llegan a tiempo).
- 2026-12-30: `night.mjs` 33/33 (turno de noche y conversaciones de Rosa, Inés y Ofelia) y `regulars.mjs` 8/8 después de añadir a Inés y Ofelia a la lista de habituales. La oscuridad de la madrugada se miró en capturas del salón y de la cocina: el salón queda al 45 % de su luz, la cocina al 18 % y el almacén al 29 %, y la encimera se sigue leyendo.
