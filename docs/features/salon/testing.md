# El salón, el malecón y su gente · Pruebas

**Status:** in progress · **Actualizado:** 2026-12-27 · [Diseño](design.md)

## Automáticas

| Prueba | Qué mira |
| --- | --- |
| `node tools/idle-tests.mjs` | Las escenas están bien formadas (la apertura puede tener hasta nueve líneas). |
| `node tools/i18n-tests.mjs` | Todos los textos nuevos tienen español y portugués. |
| `node tools/kitchen-tests/world.mjs <carpeta>` | La película de apertura y su escena, las siete cosas que se despejan con E y la luz que vuelve, Beto, el anuncio del televisor y el comentario, el enviado, el personal que se ve. |
| `node tools/kitchen-tests/shore.mjs <carpeta>` | La vista lejana llega después y la planta está en su punta del acantilado; la ventana se abre con E, corre su película sin que hable nadie, queda abierta y se guarda. |
| `node tools/kitchen-tests/regulars.mjs <carpeta>` | Don Lucho está en la barra desde el primer día y Doña Carmen llega con el salón despejado; la primera charla se guarda y después dicen una frase. |
| `PART=1 node tools/kitchen-tests/summons.mjs <carpeta>` (y `PART=2`, `PART=3`) | La cita en la torre: rechazar (1); firmar, el ingreso se duplica y los tres pasos del contrato (2); el final y empezar otra vez (3). |
| `node tools/kitchen-tests/file.mjs <carpeta>` | El expediente: Beto lo abre, Vidal vuelve, Beto y Carmen dan lo suyo, la tienda lo muestra, y el reportaje sale solo cuando está completo. |
| `node tools/kitchen-tests/tower-truth.mjs <carpeta>` | La última torre: Brandt cae, se levanta, nada lo hiere mientras tanto, habla y vuelve a pelear; la segunda vez se apaga. En las otras cae una vez. |
| `PART=1 node tools/kitchen-tests/films.mjs <carpeta>` (y `PART=2`) | El recorrido por la calle del juego que abre la partida (1) y la película del aditivo al volver del piso 7 (2): sus frases, y que siguen a su escena. |
| `node tools/kitchen-tests/fixes.mjs <carpeta>` (`ONLY=1` o `ONLY=2` para una parte) | Polvo, focos y tablas se despejan y se guardan; el tablero junto a Beto; clientes que tiemblan; el informe en el televisor. |
| `node tools/kitchen-tests/direct.mjs <carpeta>` | El juego empieza solo con el primer pedido; la pantalla de comandas; la tablet del mozo; `?menu` abre la práctica. |
| `node tools/kitchen-tests/back.mjs <carpeta>` | El primer día no hay nadie; Tomás y Beto vuelven con su película y se quedan; una partida anterior los conserva. |
| `node tools/kitchen-tests/arrival.mjs <carpeta>` | La primera hora de una partida nueva, sin tocar el guardado de pruebas: el recorrido por la calle del juego con sus cuatro frases, Don Anselmo y la caja de herramientas, el jugador afuera frente a la puerta, la cafetería cerrada sin luz ni pedidos, las tablas sobre el vidrio, el tablero de luz en tres veces, la apertura y el primer pedido sin receta hasta tomarlo. |
| `node tools/kitchen-tests/touch.mjs [foto]` | Teléfono emulado: la palanca camina, un segundo dedo mira, E toma lo que se apunta, salen X y R, la tarjeta se pliega. Con `PORTRAIT=1`, en vertical. |
| `node tools/kitchen-tests/perf.mjs [foto]` | Cuánto se dibuja por cuadro desde cinco lugares, y que el exterior llega después. |
| `node tools/kitchen-tests/methods.mjs <carpeta>` | Los métodos de la isla se completan con los pasos acortados. |
| `node tools/kitchen-tests/looks.mjs <carpeta>` | Las doce capas de la imagen: el mismo cuadro del salón con cada una, sin errores en la página. |
| `node tools/kitchen-tests/look-around.mjs <carpeta> <vistas>` | Fotos desde puntos elegidos, para mirar. |

## A mano

1. Partida nueva: ver la película entera sin saltarla; el cartel se lee; Don Anselmo mira a la cámara.
2. Caminar de la cocina al salón por la media puerta, al almacén y a la terraza. Intentar salir por los bordes.
3. Sentarse en una silla, un taburete y un sillón. Levantarse con E y con un paso.
4. Despejar todo y comparar la luz del salón antes y después.
5. Mirar el mar y la costa desde la terraza en una máquina modesta: que no baje el ritmo.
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
