# El salón, el malecón y su gente

**Status:** in progress · **Actualizado:** 2026-12-30 · [GDD](../../GDD.md) · [Arquitectura](../../ARCHITECTURE.md)

La cafetería entera, fuera de la cocina: el salón donde se sientan los clientes, el almacén de Beto, la terraza sobre el barranco y el mar. Todo con el aspecto de la cocina. Lo que manda está en [historia.md](../../../historia.md), «La tercera tanda».

## Reglas

### El lugar
1. La cocina da al salón por una barra divisoria muy larga y una media puerta de vaivén. Solo el personal pasa a la cocina.
2. El salón tiene 22 plazas. Seis están en la barra, seis en las mesas redondas junto a las paredes, cuatro en las dos mesas cuadradas y seis en los sofás enfrentados. Entre las mesas cuadradas queda un paso de 1,01 m. Detrás de la silla junto a la pared, la moldura deja el mismo ancho libre. A ambos lados de la segunda mesa hay 1,25 m hasta la barra y 1,45 m hasta el alféizar.
3. El televisor está en la pared del fondo. Las contraventanas de la pared derecha se abren desde el interior con E (ver «La ventana y la planta»). Son independientes de las tablas de la apertura.
4. La entrada central queda abierta hacia la terraza del malecón, entre cinco paños de vidrio fijo. El mural del Pacífico se ve en la pared lateral de la terraza. En la visita de prueba se puede comparar otra ubicación sobre los sofás.
5. El jugador camina por la cocina, el salón, el almacén, la terraza y la calle de atrás. Desde el patio puede subir por la escalera a la vivienda y al mirador. Los clientes se sientan en el salón y, con el segundo piso abierto ([Reputación y cafeteras](../reputation/design.md), regla 11), también en el mirador: seis mesas redondas con dos sillas y una sombrilla cada una. Suben por la escalera exterior, pisando los escalones, y el mismo mozo sube a tomarles el pedido y a llevarles la taza. Mientras ninguno de los que esperan está arriba, el siguiente cliente sube. Con el piso cerrado las mesas siguen ahí con la sombrilla atada a su mástil y nadie sube; quien ya estaba arriba es atendido y se va por la escalera. El jugador camina entre las mesas y no las atraviesa ([D-041](../../GDD.md#decisiones)).
6. En el almacén, los sacos de café se apoyan en parihuelas y estantes. Las cajas y la escoba quedan contra la pared de entrada. Hay 2,52 m entre la cara interior del muro y el escritorio de Beto para girar hacia el tablero de luz. Se entra desde el salón por una corredera de 98 cm. Se maneja con E desde ambos lados y se vuelve a abrir si alguien ocupa el umbral.

### Sentarse
7. El jugador se sienta al mirar hacia el asiento libre y pulsar E. Con E otra vez, o al dar un paso, se levanta.
8. Un asiento ocupado por el jugador no lo toma ningún cliente.

### Los clientes y el personal
9. Los clientes entran de forma escalonada por la puerta principal. Eligen un asiento libre y descubierto, con preferencia por una mesa para ellos solos. Se sientan y piden. El aforo físico y la cola de pedidos son independientes. Se empieza con tres pedidos y se llega a cinco por reputación, más el especial.
10. El mozo va a la mesa a tomar el pedido y lleva la taza cuando se cobra. El cliente se queda un rato tomándola y se va.
11. El primer mozo es Tomás, desde que vuelve (regla 41). Con 2 personas contratadas hay un barista en la barra del salón; con 4, un segundo mozo; con 9, un tercero.
12. La gente es solo imagen de lo que ya cuenta `cafe.js`: no cambia cuánto se cobra.

### Beto
13. Beto se sienta a su escritorio del almacén desde el día en que vuelve (regla 41). Se le habla con E. La primera vez se presenta y después dice una frase corta en cada conversación.
14. Su aspecto es descuidado. El juego nunca dice qué tan importante es: eso lo juzga el jugador.

### Las películas
15. Partida nueva: el despertar en el depa (regla 110), el recorrido en carro por la calle de verdad (regla 79), la cámara baja hasta la cafetería con el mar y el acantilado detrás, se ve el cartel de «se vende» y Don Anselmo recibe en la puerta. Cuenta por qué vende y entrega su caja de herramientas. Al terminar, el cartel ya no está, Anselmo se va caminando y el jugador queda de pie afuera, frente a la puerta: entra cuando quiere.
16. Con tres cafeterías (contando la que se juega) llega un enviado de Hugo Brandt: la cámara lo sigue desde la puerta, se sienta, pregunta por el dueño y amenaza. Pasa una sola vez.
17. Un plano de película se salta con Enter (en un celular, con un toque). Mientras dura no hay tablero ni se mueve el jugador, el juego se queda con el ratón y no se ve ningún puntero. Si el navegador todavía no lo permite (pide antes un clic o una tecla), el puntero igual no se ve, y el primer clic o tecla se lo da sin saltar nada (D-060).
130. Una película se pausa con Espacio, P o Esc, o con el botón «Pausa» en un celular: sale el menú de pausa y la imagen, las voces, los sonidos y las letras de la charla se quedan donde estaban y siguen desde ahí. En ese menú no salen «Reiniciar la receta» ni «Práctica o modo libre».
131. Lo que dice el narrador se escribe en cursiva: las letras de las películas (también las frases del dueño en su depa y en el carro), las notas dentro de una charla y, en la torre, la entrada, la nota de cada piso y el final. Lo que dice un personaje va en letra normal.
132. En el recorrido, el carro va por su carril, se abre para pasar al que está estacionado, frena y termina detrás de la cafetería, donde queda el carro viejo. Mientras dura, ese carro viejo no está en la vereda (`kitchen/fx/old-car.js`).
18. En las charlas sale una foto fija de quien habla, tomada del modelo 3D, con el texto al lado.
110. Antes del recorrido en carro, el dueño pasa la noche en su depa (dormitorio, baño y sala) y recuerda (D-059): de madrugada da vueltas en la cama; abre los ojos, los cierra y vuelve a la barra donde trabajó ocho años; el mismo sitio con el letrero de MegaBrew y un robot con su mandil; un encargado le da la liquidación en un sobre. Ya de mañana abre los ojos, se sienta en el borde de la cama con el sobre, se para, sale del cuarto, cruza la sala y se va por la puerta, que se abre delante de él. Lo cuenta él mismo en siete frases (`FILM.wake`), con la voz del personaje elegido, y cada plano dura lo que tarda su frase; sin voz, lo que se tarda en leerla. Enter pasa directo al carro. El depa es un decorado de esta película: no se camina y al cierre el dueño sigue yéndose en su carro (D-034). El dormitorio es el que estaba en la planta alta de la cafetería, con la misma cama, el mismo armario y las mismas ventanas (D-038).

### El televisor
19. Pone tres programas que se turnan. Cada tres, salen unas palabras de Hugo Brandt con el nombre de la empresa rival.
20. Al acabar el anuncio, un cliente que está tomando su café dice algo sobre esa marca.
21. Con la empresa rival ya comprada no hay anuncio.

### De abandonada a viva
22. Al empezar el salón está en penumbra y con siete cosas que dejaron los años cerrados: sábanas sobre los muebles, cajas, periódicos en los vidrios.
23. Cada cosa se despeja con E, para siempre: queda en la partida y pasa a la cafetería siguiente.
24. Cada cosa despejada devuelve parte de la luz. Con todo despejado el salón se ve como nuevo.

### Preparar
25. Un café pide como mucho cinco pasos. Lo que antes era preparación (granos en la tolva, vasito bajo el molino) viene hecho, y los pasos que no deciden nada se hacen solos.
26. Solo lo que toca usar en el paso actual se pinta de blanco, y late. Lo demás de la receta no se pinta.

### La ventana y la planta
27. A la izquierda de la terraza mirando al mar, sobre una punta del mismo acantilado, está la planta de la empresa rival: enorme, con naves, tanques, dos chimeneas y una torre con las iniciales de la empresa. Se ve desde la terraza y desde la ventana del salón.
28. La planta bota sus desperdicios al mar por un tubo que baja por la roca. La mancha en el agua y el humo son tan grandes como la parte del mercado que tiene el rival: con el mercado ganado, la mancha casi no se ve.
29. Con la empresa rival comprada la planta está parada: sin humo, sin vertido, el agua limpia.
30. La ventana del salón se abre con E, una sola vez y para siempre. La primera vez hay una película: las contraventanas se abren, la cámara sale y mira el acantilado, la planta y el vertido. No habla nadie: son cuatro notas de lo que se ve. Beto no sale ahí; dice su nombre cuando vuelve al almacén.
31. Abierta, la ventana queda abierta en la partida y en las cafeterías siguientes.

### En el celular
32. En pantalla táctil hay una palanca abajo a la izquierda para caminar; se mira arrastrando el dedo por la pantalla.
33. Abajo a la derecha está la tecla E (usar; con algo en la mano, mantener para lanzar). Con algo en la mano salen también X (soltar) y R (inclinar).
34. La tarjeta de la receta muestra solo el paso actual; un toque en su título la abre entera.
35. Las películas y las charlas siguen con un toque.

### Los habituales
36. Don Lucho, pescador, se sienta en un taburete de la barra desde el primer día. Doña Carmen, maestra jubilada, toma una mesa junto a la pared cuando se han despejado al menos cuatro cosas del salón.
37. Con E se les habla. La primera vez cuentan quiénes son; queda en la partida.
38. Después dicen una frase cada vez, según el agua: sucia (menos del 25 % del mercado es del jugador), mejorando (del 25 al 60 %), limpia (más del 60 %) o con la planta parada (la empresa rival comprada).
39. No piden ni pagan: su asiento no cuenta para los pedidos.

### La gente vuelve
40. El primer día no hay nadie más que el jugador: sin mozo, los pedidos se oyen desde la cocina.
41. La gente de Don Anselmo vuelve de a uno, cada quien con una película corta en la puerta: Tomás (3 pedidos servidos y 1 cosa despejada) frena su bicicleta de reparto y se queda de mozo, con la bici junto a la puerta; Beto (8 pedidos y 3 cosas) entra sin decir su nombre y se va al almacén; Rosa llega cuando hay dos personas contratadas y toma la barra.
42. Don Anselmo vuelve como habitual cuando el salón está despejado del todo.
43. En una partida anterior a esto, todos están donde estaban, sin película.

### La cita en la torre y el contrato
44. Con 8 cafeterías (contando la que se juega) la torre cita al jugador: una película por el vestíbulo, donde no hay nadie y una pantalla dice que lo esperan, hasta la sala de reuniones del piso 40. Hugo Brandt aparece en una pantalla: no se mueve.
45. La escena termina en una elección: firmar o rechazar. Salir sin responder cuenta como rechazar.
46. Rechazar: Brandt amenaza y el jugador vuelve a su cafetería. Nada cambia en los números.
47. Firmar no se puede deshacer. Todo ingreso se duplica (`PACT.income`). Cada 3 pedidos servidos (`PACT.every`) el contrato se lleva algo: primero Tomás (máquinas atienden las mesas y la bici ya no está), después Rosa y Beto, después Don Lucho y Doña Carmen; el mar se oscurece en cada paso.
48. Después del tercer paso, a los 3 pedidos, citan otra vez al jugador: la sala con la pantalla apagada, un golpe, todo negro. No se ve nada más. Sigue una película de la cafetería llena, con alguien detrás de la barra que se parece al jugador.
49. Tras ella queda una tarjeta de fin con un solo botón: empezar otra vez desde el primer día, que borra la partida. Si se recarga la página, vuelve la tarjeta.

### El expediente y la compra de la primera empresa
50. Antes de rechazar el contrato el rival solo hace sabotajes suaves (reseñas falsas, guerra de precios). Al rechazarlo llegan los duros. Con el contrato firmado no hay sabotajes.
51. Al rechazar, Beto abre el expediente. Tiene cinco partes: 3 pruebas de sabotajes respondidos, la lista de Doña Carmen (se le pide hablándole), los conteos de Beto (igual), los papeles del señor Vidal (vuelve solo con 9 cafeterías) y 12 clientes que dejaron el café del rival: cada pedido servido con la propina completa cuenta uno.
52. La tienda muestra el expediente junto al rival, y qué falta para comprar.
53. Con 10 cafeterías y el expediente completo sale el reportaje en el televisor del salón. Solo entonces, y con la mitad del mercado y la plata, se puede comprar la primera empresa. Compra una cooperativa de baristas despedidos, con el jugador.
54. Las empresas siguientes se compran como antes: con la mitad del mercado.

### El aditivo, el mar y el final
55. Al volver de la primera torre con el piso 7 despejado, una película sobre la planta cuenta qué es el aditivo: no cambia el sabor, hace que el cuerpo pida la siguiente taza; lo que sobra va al mar. Rosa la cierra.
56. El mar se limpia por cuartos: la planta trabaja para las cuatro empresas y cada una comprada apaga un cuarto. Antes de la primera compra, el mercado ganado ya se nota un poco.
57. En las tres primeras torres Brandt cae una vez y deja una mancha oscura que huele a café quemado. En la última cae, se levanta con la cara abierta (acero y ojos rojos), habla con la voz de los anuncios, vuelve a pelear con el 60 % de su vida y, al caer otra vez, pide una taza y se apaga.
58. El texto final dice lo que era: Hugo Brandt murió hace ocho años y la máquina siguió firmando. El expediente va a los accionistas.

### El recorrido
59. Tras el despertar (regla 110), el jugador maneja por una avenida: todas las cafeterías cerradas, cada una de un color y con su nombre, la persiana abajo y un papel de «cerrado» o «se alquila»; en cada esquina, un quiosco de MegaBrew con una máquina y una cola que no se mueve. Cuatro frases; una tecla lo salta. Después sigue la llegada a la cafetería, como antes.

### Lo que faltaba de la versión 3
60. Hay más que arreglar al llegar, además de lo que trae el modelo: polvo en el piso en cuatro sitios, dos focos quemados sobre la barra (al cambiarlos se encienden) y dos tablas clavadas en cruz sobre el vidrio junto a la puerta. Se despejan igual, con E, y ninguno le quita el asiento a nadie. Don Anselmo vuelve cuando todo está despejado.
61. Al abrir el expediente aparece un tablero de corcho en la pared del fondo del almacén. Cada parte se clava al llegar (tarjetas por las pruebas, el cuaderno de Carmen, la hoja de cifras, el sobre de Vidal y palitos de cinco en cinco por los clientes), unidas por un hilo rojo.
62. Tras rechazar el contrato, cerca de un tercio de los clientes tiembla en su sitio. Con el contrato firmado y los habituales idos, casi todos.
63. Desde que sale el reportaje hasta que se compra la empresa, el televisor solo muestra el informe especial.
64. Las escenas y películas de la historia tienen sonido propio: el carro del recorrido, el zumbido de la torre, el ascensor, la pantalla, el golpe, la puerta o el timbre de bici de quien llega, papel, chinche y la cortina del reportaje. Salen de paquetes CC0 de Kenney (`tools/story-sfx.py`).

### Empezar de frente y la pantalla de comandas
65. La página de inicio (`index.html`, `menu.css`, `menu.js`) es el menú del juego, en una sola pantalla: Continuar (o Jugar), Partida nueva, Niveles, Cómo se juega y Opciones. Conserva el estilo de la web de café: la palabra gigante detrás de un objeto que se mueve cuadro a cuadro; cada opción tiene su palabra y su objeto. Al entrar, la imagen cae dentro de la taza. Se maneja con el ratón, las flechas o el dedo. Lee la partida guardada y muestra día, nivel, cafeterías, pedidos y monedas. Partida nueva pide confirmación antes de borrar. **El menú no cuenta la historia:** su título y su subtítulo venden el juego, y un nivel bloqueado no enseña ni su nombre. La web de café de la que salió está entera en `web-cafeteria/` (comparte `images/` e `i18n/`), sin enlace desde el menú.
66. El juego empieza solo y nadie elige un café en un menú. En una partida nueva no hay pedidos ni recetas hasta que la cafetería abre (reglas 84 a 87); después, cada pedido llega a la pantalla. `kitchen.html?menu` abre el menú de práctica (métodos, modo libre, controles), al que también lleva el botón «Practicar o modo libre».
67. Las comandas están en una pantalla en la pared de la cocina, junto a la máquina: una tarjeta por pedido con su número, la mesa y el método. La tarjeta está gris mientras toman el pedido en la mesa y se enciende, con un timbre, cuando el mozo lo registra en su tablet (sin mozo contratado, la mesa lo registra sola). La primera tarjeta es el pedido en mano.

### Pedidos con reloj
68. Un pedido espera en la pantalla hasta que se toma: con E, mires lo que mires (menos la caja, que abre la tienda), con Enter, con el botón de la tarjeta o mirando la pantalla de comandas y haciendo clic. No hace falta soltar el ratón. Sobre el cliente que pide flota una taza, y la línea de abajo dice su mesa y su café. Hasta entonces la tarjeta dice «Nuevo pedido», sin receta, y no corre ningún reloj.
69. Al tomarlo, la receta sale en la tarjeta. En la cocina se pinta de blanco, y late, solo lo que se usa en el paso en curso. Es una segunda piel sobre cada pieza: no cambia sus materiales.
70. El pedido en mano tiene reloj: una barra bajo las comandas y en su tarjeta de la pantalla, verde, ámbar y roja. Los tres primeros pedidos de una partida no tienen reloj; hasta reputación 3 el cliente espera 6 veces el tiempo de una preparación limpia, y desde ahí lo de antes (4, menos con cada cafetería).
71. El cliente que se va sin su pedido quita 2 puntos de reputación (nunca por debajo de cero): es lo único que la baja, y puede bajar de nivel.
72. La historia la cuentan sus personajes: el contrato firmado lo dicen Tomás, Rosa y Doña Carmen; el reportaje lo comenta Rosa; Vidal dice por qué cambia de lado; las notas del laboratorio son las del laboratorio.
73. El reportaje es una película: la cámara va al televisor del salón, que da el informe mientras se habla.
74. En el final malo el salón sale limpio y con cola desde la puerta: seis personas quietas, y el doble en la barra.
75. Lucho, Carmen y Anselmo entran por la puerta y caminan a su sitio cuando les toca llegar; si ya estaban al abrir la partida, salen sentados.
76. Vidal se sienta en una mesa ya descubierta, si queda alguna.
77. Tras el reportaje del rival, los clientes también comentan que el café de la casa no «pega» como el otro.
78. Un toque de E cuenta por la hora en que se pulsó y se soltó, no por la hora en que se atendió: en un equipo lento no se vuelve lanzamiento.

### La calle
79. Detrás de la cafetería pasa la calle de la costa, que sigue la curva de la bahía: pista, veredas, 26 locales (tiendas abiertas con vitrina y toldo, cafeterías cerradas con persiana, papel y tablas, y tres quioscos «24 H · SIN PERSONAL»), faroles, carros estacionados, un cruce peatonal y una plaza con pileta, bancas y árboles. No es un decorado de película: es el mismo lugar por el que se llega y se puede caminar.
80. Un camino de cinco gradas anchas baja de la entrada de la cafetería a la vereda. Se camina por el camino, la vereda de enfrente de la cafetería y la plaza. Las tiendas no se abren ni responden.
81. El carro viejo del jugador queda estacionado en la calle, con la carga en el techo.
82. La cocina y el cuarto de logística tienen techo, con grava, un equipo de aire, ductos y un tanque: se ve desde el mirador. La ventana de la cocina da a la calle.
83. La media puerta de la cocina es una puerta: no se atraviesa. Se empuja al caminar contra ella, se abre hacia donde se la empuja y vuelve sola.

### Sin luz, cerrada, abierta
84. Una partida nueva empieza con la cafetería sin luz: el salón solo tiene lo que entra por los vidrios y el cuarto de logística está casi a oscuras. Las partidas que ya habían servido algo siguen con luz y abiertas.
85. La luz se arregla en el tablero del cuarto de logística, con E, en tres veces: abrir la puerta del tablero, cambiar los fusibles quemados y subir la llave general. El piloto rojo parpadea hasta entonces. Al volver, la luz titila un segundo. Con luz, E cierra y abre la puerta del tablero, sin tocar nada más; al cargar la partida está cerrada.
86. La cafetería abre cuando hay luz y no queda nada por despejar (regla 60). Hasta entonces no entra ningún cliente, no corre el día y la tarjeta dice qué falta y cuánto; Q mira lo que queda más cerca. Una partida que abrió con la regla anterior y no ha servido a nadie vuelve a estar cerrada hasta despejar.
87. Abierta, pasan unos 12 segundos hasta el primer pedido: el primer cliente llega, se sienta y pide. El pedido aparece en la pantalla y la receta sale recién al tomarlo (regla 68).

### La hora
88. El día se ve pasar. La luz horneada es la de una tarde y no se vuelve a hornear: un pase de pantalla completa oscurece y tiñe lo que está afuera según la hora, y deja el interior con sus lámparas. Así, de noche la cafetería se ve encendida desde la calle.
89. El cielo cambia con la hora: amanecer rosado, tarde, atardecer con el sol bajando al mar, y noche con luna sobre la punta de la planta y estrellas.
90. De noche se encienden los faroles de la calle (un charco de luz cálida bajo cada uno) y la terraza queda a media luz si la cafetería tiene corriente. Por los vidrios entra menos luz al salón.
91. Sin día en marcha (cafetería cerrada, modo libre, pruebas) es siempre la tarde.
92. Al contar la caja y pasar al día siguiente hay una película corta: las ventanas se apagan y la pantalla va a negro. El primer día, y cada cinco, es la versión larga: el dueño camina por la vereda hasta su carro y se encienden los faros. Se salta como las demás. El día nuevo empieza de mañana.

### El menú de pausa
93. Esc abre un menú con el mismo aspecto que el de inicio: seguir, reiniciar el pedido, pantalla completa, sonido, opciones (gráficos automáticos incluidos), práctica o modo libre, y salir al menú. Mientras está abierto no corre nada.

### El sonido de cada lugar
94. En la cocina suena música de ascensor. En el salón y la terraza, la música del salón y el murmullo de la gente, que sale de las mesas, es más fuerte cuanta más gente hay y empieza con dos clientes sentados; desde la cocina se oye bajo. Está hecho con las voces grabadas del juego (`tools/voice/murmur.py`), sin que se entienda ninguna frase. De noche, la música de noche. Cerrada, no suena nada.

### Caminar, correr y saltar
95. Con Shift se corre (1,8 veces el paso) y con Espacio se da un salto corto, que no pasa por encima de nada: paredes y mostradores siguen donde están. Usar es solo E. En pantalla táctil hay un botón de salto, y se corre llevando el dedo bien fuera del aro de la palanca.
96. El juego no entra solo a pantalla completa: se entra desde el menú de pausa.

### La carga
97. Desde el primer instante hay una barra con el porcentaje, que no retrocede: archivos (con sus bytes), física, cortes de lo que se rompe y calentamiento. Al entrar de frente a la cafetería no se ve el menú de métodos ni por un cuadro.
98. Todos los modelos se piden a la vez. Las texturas se suben a la tarjeta una por una y lo que no está a la vista se dibuja por partes, para que la página no se quede quieta. Lo que no hace falta para empezar (la vista lejana si es partida guardada) se carga después del calentamiento.

### El mar y la noche
99. El mar se mueve: seis oleajes calculados por píxel (sin mover vértices) dan la pendiente del agua, y con ella el lado claro de cada ola, el cielo reflejado (más cuanto más rasante la mirada) y el camino de destellos del sol o de la luna hasta el horizonte. Las olas más pequeñas que un píxel no se dibujan: lejos el agua es lisa y el destello ancho.
100. De noche el aire alrededor de cada farol brilla, más hacia abajo que hacia arriba; una pared lo tapa. Los parapentes no vuelan de noche y el rayo de sol de la cocina se apaga con el sol.
101. Lo que el abandono dejó incluye cosas rotas: yeso caído, una silla en pedazos, listones del techo en el suelo y colgando junto a los focos quemados, telarañas y tazas rotas. Cada cosa se va con la mancha o el foco al que pertenece cuando el jugador limpia.

### Sonido e imagen
102. Las sábanas son telas: caen en pliegues hasta el piso, se abultan sobre lo que tapan y están grises de polvo y manchas.
103. Caminar suena: una pisada por cada 0,7 m andados de verdad (ninguna contra una pared).
104. Suenan también sentarse y levantarse, quitar una sábana, abrir y cerrar la tienda, tomar la comanda y el cliente que se va.
105. Quien habla se oye: cada línea tiene su grabación en los tres idiomas (`kitchen/speech.js`, `kitchen/assets/voice/`). Las letras van con la voz; al terminar, la línea siguiente sigue sola, y la última espera al jugador. La música baja mientras alguien habla. Brandt suena por teléfono, por pantalla o por megafonía, según dónde esté. El volumen de las voces y los subtítulos se ajustan en las opciones. Lo que no dice nadie de la escena lo cuenta el **narrador**: las acotaciones, los letreros de las películas (`FILM`) y, en la torre, la entrada, los papeles de cada piso (después de quien hable primero) y el final. Mientras cuenta, el plano espera: ninguna película corta una frase, y Enter la salta. En el viaje en carro se oye pensar a quien juega, con voz de mujer o de hombre según la opción. La radio de la cocina lee sus noticias y sus anuncios, y los clientes de las mesas dicen en voz alta sus comentarios, pero solo si nadie más está hablando. Una línea sin grabación tiene un tono corto cada tres letras, y un pensamiento es un tic suave.
106. El recorrido inicial lo piensa el jugador en primera persona; nadie lo narra.
107. La imagen del salón tiene doce capas en orden (`kitchen/looks.js`): ruido procedural, relieve, rugosidad, oclusión más ancha, sombras suaves de la gente, luz bajo la piel, reflejo plano del piso, luz de contorno, niebla bajo las lámparas, profundidad de campo, resplandor y curva tonal.
108. La profundidad de campo solo actúa en las películas: jugando, todo se ve nítido.
109. En los niveles gráficos bajos no hay niebla, resplandor, reflejo ni relieve; en el más bajo tampoco ruido.

### La playa y el barranco
111. La playa al pie del barranco está viva: sombrillas, toldos, toallas, gente echada, sentada y caminando, bañistas, vóley y fulbito, heladeros, quioscos, salvavidas y un paseo con palmeras. Hacia el oeste está llena; al pie de la cafetería hay menos gente y junto al desagüe del rival no hay nadie. La arena mide unos 112 m desde el malecón hasta la orilla (`WIDE`), y el parque frente a la terraza baja como talud de césped hasta el borde del barranco (`BANK`): plano, tapaba la playa desde las mesas. Desde las mesas de adelante se ve toda la arena; desde las del fondo, la franja junto al agua; desde dentro del local se ve solo el mar, porque la terraza misma tapa la playa.
112. En el agua hay olas que revientan, tablistas, un muelle con pescadores y restaurante, y **pocos** botes: cuatro de pesca, dos veleros, una lancha y un barco de carga lejano.
113. El barranco tiene plantas y dos caminos en zigzag por donde baja gente, cada uno con su puente sobre la pista. Los carros y los buses circulan, cada carril a su velocidad.
114. La playa se llena en la mañana y se vacía al atardecer. De noche alumbran los faroles, los carros, el muelle y los botes. En la partida libre es siempre una tarde llena.
115. Con el mar sucio (la parte del mercado del rival) pasan menos pelícanos, como dice Don Lucho.
116. En los niveles gráficos bajos hay un tercio de la gente; los botes y el muelle están siempre.
117. La arena se ve pisada: montículos, huellas y grano de cerca, y una franja mojada en la orilla que refleja el cielo. Desde la terraza solo se notan los montículos.

### Las conversaciones de los habituales
118. Cuatro personas tienen, además de su primera charla y sus frases del agua (reglas 37 y 38), tres conversaciones cortas cada una (`REGULARS`, campo `talks`): Don Anselmo, Rosa, Inés y Ofelia.
119. Cada conversación pide una cuota de mercado: 10 %, 25 % y 40 % (`TALKS`). Salen en orden y una sola vez. Cada persona dice como mucho una por día de juego. Pasada la primera empresa ya no piden cuota.
120. Mientras no tienen conversación nueva, dicen su frase del agua.
121. **Rosa** está detrás de la barra del salón desde que pide trabajo, y con E se le habla como a un habitual. Con el contrato firmado y una máquina en su barra, no.
122. **Inés**, enfermera de noches en el hospital de la loma, viene solo en el turno de noche ([el día](../day/design.md), regla 29) y se sienta en un taburete de la barra. Lucho, Carmen, Anselmo y Ofelia no están de madrugada.
123. **Ofelia**, la caficultora, baja con su lote: cuando Beto trae el saco entra por la puerta, toma una mesa junto a la pared y se queda hasta el cierre de caja. No se guarda: al volver a abrir la partida no está hasta el lote siguiente.
124. Ninguna conversación revela lo que la historia todavía no ha contado. Dicen lo que vieron: manos que tiemblan, un papel con el precio ya puesto, dos toques de algo transparente.
125. Una conversación terminada da reputación (`REP.talk`, +3). La primera charla y las frases del agua no dan.
126. **Quién eres:** el dueño es una mujer o un hombre, a elección del jugador ([D-053](../../GDD.md#decisiones)). Se elige en el menú al empezar una partida sin guardado («Your café») y al empezar de nuevo, y se cambia en las opciones del menú y del juego. Se guarda con las opciones, en el navegador, no en la partida. Sin elegir es la mujer. Es la misma persona en la película del despertar, en la de volver a casa y en el cuerpo de la regla 127 (`people.js` › `OWNERS`).
127. **Tu cuerpo:** al mirar hacia abajo se ven el torso, los brazos, las piernas y los pies del dueño, con su sombra. No tiene cabeza: ahí está el ojo. No tiene cuello tampoco: taparía la vista. De pie, el cuerpo mira hacia donde miras, y el ojo va 0.2 m por delante de la columna (`SPINE`) para que al bajar la vista se vean el pecho, las manos y los pies y no el cuello de la camisa. Durante una película no está.
128. **Sentado:** el cuerpo queda como mira la silla, y la vista gira como mucho `NECK_SEATED` (1.75 rad, unos 100°) a cada lado. Antes daba la vuelta entera.

### La cocina y su isla
129. La isla se rodea entera: quedan 1,2 m de paso entre los taburetes o la isla y el mostrador del comedor. Para eso la cocina es 90 cm más honda que su modelo, hacia atrás: todo lo de la cocina va 90 cm más lejos del comedor, menos la ventana, la puerta y la pared del frente.

## Fuera de alcance

- Que el mar sucio quite clientes o reputación: por ahora solo se ve.
- Bajar a la playa: se mira desde la terraza y el mirador.
- Que los clientes ocupen la terraza de la planta baja (el mirador de arriba sí, regla 5).
- Que despejar el salón dé reputación o monedas.

## Historial
- 2026-12-30: la playa, el mar y el barranco con vida (reglas 111 a 116), y la arena pisada (regla 117).
- 2026-12-29: el mirador recibe clientes con el segundo piso abierto (regla 5, D-041).
- 2026-12-30: las conversaciones de los habituales, con Inés y Ofelia (reglas 118 a 125, D-048).
- 2026-12-30: la arena pasa de 32 m a 112 m de ancho y el parque frente a la terraza se vuelve talud, para que la playa se vea desde las mesas (regla 111); el muelle y el desagüe del rival se alargan lo mismo. La vista lejana ya no congela la escena al entrar (ver [implementación](implementation.md)).
- 2026-12-30: el dueño se elige, mujer u hombre, y tiene cuerpo en primera persona; sentado, el cuello ya no da la vuelta entera (reglas 126 a 128, D-053).
- 2027-01-01: la cafetería abre con todo despejado, el tablero se cierra, el pedido se toma con E, la cocina gana fondo y el murmullo son voces (reglas 68, 85, 86, 94 y 129; D-056 a D-058).
