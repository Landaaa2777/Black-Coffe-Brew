# El salón, el malecón y su gente

**Status:** in progress · **Actualizado:** 2026-12-27 · [GDD](../../GDD.md) · [Arquitectura](../../ARCHITECTURE.md)

La cafetería entera, fuera de la cocina: el salón donde se sientan los clientes, el almacén de Beto, la terraza sobre el barranco y el mar. Todo con el aspecto de la cocina. Lo que manda está en [historia.md](../../../historia.md), «La tercera tanda».

## Reglas

### El lugar
1. La cocina da al salón por una barra divisoria muy larga y una media puerta de vaivén. Solo el personal pasa a la cocina.
2. El salón tiene una barra en el medio con taburetes, mesas de dos contra las paredes, dos mesas de cuatro y una zona para seis: dos sillones cara a cara con una mesa baja y larga.
3. Hay un televisor en la pared del fondo y una ventana con las contraventanas cerradas (ver «La ventana y la planta»).
4. La puerta principal da a una terraza con mesas y sombrillas, sobre el barranco. Detrás: el parque del malecón, la bajada, la Costa Verde, la playa y el mar.
5. El jugador camina por la cocina, el salón, el almacén y la terraza. No puede salir de ahí ni caerse.
6. Junto a la cocina hay un almacén con sacos de café, estantes y el rincón de Beto. Se entra desde el salón.

### Sentarse
7. Con E frente a una silla, un taburete o un sillón libre, el jugador se sienta. Con E otra vez, o al dar un paso, se levanta.
8. Un asiento ocupado por el jugador no lo toma ningún cliente.

### Los clientes y el personal
9. Los clientes entran por la puerta principal, van a un asiento libre (prefieren una mesa para ellos solos), se sientan y piden.
10. El mozo va a la mesa a tomar el pedido y lleva la taza cuando se cobra. El cliente se queda un rato tomándola y se va.
11. El primer mozo es Tomás, desde que vuelve (regla 41). Con 2 personas contratadas hay un barista en la barra del salón; con 4, un segundo mozo; con 9, un tercero.
12. La gente es solo imagen de lo que ya cuenta `cafe.js`: no cambia cuánto se cobra.

### Beto
13. Beto está en el almacén desde el día en que vuelve (regla 41). Con E se le habla: la primera vez se presenta; después dice una frase corta cada vez.
14. Su aspecto es descuidado. El juego nunca dice qué tan importante es: eso lo juzga el jugador.

### Las películas
15. Partida nueva: la cámara llega desde el mar, se ve el cartel de «se vende» y Don Anselmo recibe en la puerta. Cuenta por qué vende. Al terminar, el cartel ya no está.
16. Con tres cafeterías (contando la que se juega) llega un enviado de Hugo Brandt: la cámara lo sigue desde la puerta, se sienta, pregunta por el dueño y amenaza. Pasa una sola vez.
17. Una película se salta con Enter, Espacio, Esc o un clic. Mientras dura no hay tablero ni se mueve el jugador.
18. En las charlas sale una foto fija de quien habla, tomada del modelo 3D, con el texto al lado.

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
26. Lo que toca usar en el paso actual lleva un borde blanco que late.

### La ventana y la planta
27. A la izquierda de la terraza, sobre una plataforma en el mar, está la planta de la empresa rival: naves, tanques, dos chimeneas y una torre con las iniciales de la empresa.
28. La planta bota sus desperdicios al mar. La mancha en el agua y el humo son tan grandes como la parte del mercado que tiene el rival: con el mercado ganado, la mancha casi no se ve.
29. Con la empresa rival comprada la planta está parada: sin humo, sin vertido, el agua limpia.
30. La ventana del salón se abre con E, una sola vez y para siempre. La primera vez hay una película: las contraventanas se abren, la cámara sale y mira la planta, y Beto dice unas palabras.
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
59. Una partida nueva abre con el jugador manejando por una avenida: todas las cafeterías cerradas, cada una de un color y con su nombre, la persiana abajo y un papel de «cerrado» o «se alquila»; en cada esquina, un quiosco de MegaBrew con una máquina y una cola que no se mueve. Cuatro frases; una tecla lo salta. Después sigue la llegada a la cafetería, como antes.

### Lo que faltaba de la versión 3
60. Hay más que arreglar al llegar, además de lo que trae el modelo: polvo en el piso en cuatro sitios, dos focos quemados sobre la barra (al cambiarlos se encienden) y dos tablas clavadas en cruz sobre el vidrio junto a la puerta. Se despejan igual, con E, y ninguno le quita el asiento a nadie. Don Anselmo vuelve cuando todo está despejado.
61. El expediente tiene su tablero de corcho, de pie junto a Beto desde que se abre: cada parte se clava al llegar (tarjetas por las pruebas, el cuaderno de Carmen, la hoja de cifras, el sobre de Vidal y palitos de cinco en cinco por los clientes), unidas por un hilo rojo.
62. Tras rechazar el contrato, cerca de un tercio de los clientes tiembla en su sitio. Con el contrato firmado y los habituales idos, casi todos.
63. Desde que sale el reportaje hasta que se compra la empresa, el televisor solo muestra el informe especial.
64. Las escenas y películas de la historia tienen sonido propio: el carro del recorrido, el zumbido de la torre, el ascensor, la pantalla, el golpe, la puerta o el timbre de bici de quien llega, papel, chinche y la cortina del reportaje. Salen de paquetes CC0 de Kenney (`tools/story-sfx.py`).

### Empezar de frente y la pantalla de comandas
65. La página de inicio (`index.html`, `menu.js`) es el menú del juego: inicio, cómo se juega, seis niveles, crecer y tu avance. Lee la partida guardada: el botón dice Continuar, cada nivel aparece hecho, en curso o bloqueado, y los cuatro números son los del jugador. La web de café de la que salió está entera en `web-cafeteria/` (comparte `images/` e `i18n/`).
66. El juego empieza solo, con el primer pedido de la pantalla: nadie elige un café. `kitchen.html?menu` abre el menú de práctica (métodos, modo libre, controles), al que también lleva el botón «Practicar o modo libre».
67. Las comandas están en una pantalla en la pared de la cocina, junto a la máquina: una tarjeta por pedido con su número, la mesa y el método. La tarjeta está gris mientras toman el pedido en la mesa y se enciende, con un timbre, cuando el mozo lo registra en su tablet (sin mozo contratado, la mesa lo registra sola). La primera tarjeta es el pedido en mano.

### Pedidos con reloj
68. Un pedido espera en la pantalla hasta que se toma: con Enter, con el botón de la tarjeta o mirando la pantalla de comandas y haciendo clic. Hasta entonces la tarjeta dice «Nuevo pedido», sin receta, y no corre ningún reloj.
69. Al tomarlo, la receta sale en la tarjeta y los utensilios que usa se pintan de blanco en la cocina; el del paso en curso late. Es una segunda piel sobre cada pieza: no cambia sus materiales.
70. El pedido en mano tiene reloj: una barra bajo las comandas y en su tarjeta de la pantalla, verde, ámbar y roja. Los tres primeros pedidos de una partida no tienen reloj; hasta reputación 3 el cliente espera 6 veces el tiempo de una preparación limpia, y desde ahí lo de antes (4, menos con cada cafetería).
71. El cliente que se va sin su pedido quita 2 puntos de reputación (nunca por debajo de cero): es lo único que la baja, y puede bajar de nivel.
72. La historia la cuentan sus personajes: el contrato firmado lo dicen Tomás, Rosa y Doña Carmen; el reportaje lo comenta Rosa; Vidal dice por qué cambia de lado; las notas del laboratorio son las del laboratorio.
73. El reportaje es una película: la cámara va al televisor del salón, que da el informe mientras se habla.
74. En el final malo el salón sale limpio y con cola desde la puerta: seis personas quietas, y el doble en la barra.
75. Lucho, Carmen y Anselmo entran por la puerta y caminan a su sitio cuando les toca llegar; si ya estaban al abrir la partida, salen sentados.
76. Vidal se sienta en una mesa ya descubierta, si queda alguna.
77. Tras el reportaje del rival, los clientes también comentan que el café de la casa no «pega» como el otro.
78. Un toque de E cuenta por la hora en que se pulsó y se soltó, no por la hora en que se atendió: en un equipo lento no se vuelve lanzamiento.
79. Las sábanas son telas: caen en pliegues hasta el piso, se abultan sobre lo que tapan y están grises de polvo y manchas.
80. Caminar suena: una pisada por cada 0,7 m andados de verdad (ninguna contra una pared).
81. Suenan también sentarse y levantarse, quitar una sábana, abrir y cerrar la tienda, tomar la comanda y el cliente que se va.
82. Quien habla se oye: un tono corto cada tres letras, a la altura de su voz; Brandt suena plano, como máquina. Un pensamiento es un tic suave.
83. El recorrido inicial lo piensa el jugador en primera persona; nadie lo narra.
84. La imagen del salón tiene doce capas en orden (`kitchen/looks.js`): ruido procedural, relieve, rugosidad, oclusión más ancha, sombras suaves de la gente, luz bajo la piel, reflejo plano del piso, luz de contorno, niebla bajo las lámparas, profundidad de campo, resplandor y curva tonal.
85. La profundidad de campo solo actúa en las películas: jugando, todo se ve nítido.
86. En los niveles gráficos bajos no hay niebla, resplandor, reflejo ni relieve; en el más bajo tampoco ruido.

## Fuera de alcance

- Que el mar sucio quite clientes o reputación: por ahora solo se ve.
- Que los clientes ocupen la terraza.
- Que despejar el salón dé reputación o monedas.
