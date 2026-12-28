# Black Coffee Brew: Café Tycoon — Documento de diseño

**Versión:** 0.22 · **Actualizado:** 2026-12-28 · [Funciones](#índice-de-funciones) · [Decisiones](#decisiones) · [Historial](#historial-de-cambios) · [Arquitectura](ARCHITECTURE.md)

## Resumen
Diriges una barra de café de especialidad desde su cocina 3D en primera persona. Los pedidos llegan como tickets; los preparas a mano con las herramientas reales de la encimera y cobras, con propina si lo haces rápido y sin errores. Con las monedas compras métodos nuevos, máquinas pro que reducen un método a un solo paso y estaciones que preparan solas, incluso cuando no estás. Cuando el crecimiento se estanca, abres una cafetería nueva: empiezas de cero con estrellas que suben todos los ingresos y llegas a los métodos siguientes. Mientras tanto contratas personal y abres sucursales, y le ganas terreno a MegaBrew Corp., la cadena rival, que hace trampa con su café: las noticias de lo que esconde llegan a la cocina según creces. Con la mitad del mercado sus accionistas te la venden, pero su directiva no la entrega: para quedártela subes los diez pisos de su torre peleando a tazazos hasta su director general, Hugo Brandt. Detrás hay tres empresas más y el mismo hombre en todas ([historia](../historia.md)).

| | |
|---|---|
| Género y cámara | Incremental / idle tycoon, 3D en primera persona |
| Público | Jugadores casuales a los que les gusta el café y los juegos idle; 16+ |
| Plataformas y controles | Navegadores de escritorio (Chrome, Edge, Firefox) con teclado y ratón; la cocina también en el celular en horizontal, con controles táctiles ([D-028](#decisiones)) |
| Sesión | De 5 a 30 min, varias al día; los 15 métodos en una semana aprox. |
| Motor | three.js r170 + Rapier 0.21, JS sin framework, Vite (la cocina actual) |
| Alcance | Lanzamiento pequeño; la monetización después ([D-002](#decisiones)) |
| Referencias | Adventure Capitalist (niveles, hitos, prestigio tipo ángeles); Cookie Clicker (jugar activo paga); Overcooked (pedidos como tickets) |

## Principios
1. **Primero tus manos, luego tus máquinas.** Cada método se prepara a mano antes de poder automatizarlo; la automatización se gana y quita pasos que ya hiciste muchas veces. Al principio nada se salta la cocina 3D.
2. **Café real, herramientas reales.** Métodos, pasos, moliendas y ratios fieles al oficio. Las mejoras son equipo creíble (máquinas pro, estaciones), nunca magia.
3. **Siempre hay una compra a la vista.** En la primera hora, siempre hay algo que se puede comprar o que está a menos de un minuto de juego; los hitos y los métodos nuevos se ven antes de alcanzarlos.
4. **Irse está bien.** Las estaciones ganan mientras no estás, así que una visita corta siempre tiene algo que cobrar.

## Bucle principal
```
coger un ticket → prepararlo a mano (3D) → monedas + propina → comprar máquina pro / estación / método
   → más ingresos por segundo → tickets y métodos más caros → estancamiento → abrir cafetería nueva (estrellas) → otra vez

contratar personal → abrir sucursales → más cuota de mercado que el rival → comprar la empresa → la torre (10 pisos) → el director general
```
- **Segundos:** los pasos de preparación en [Preparación](features/brewing/design.md); pago y propina en [Pedidos](features/orders/design.md).
- **Minutos:** comprar la siguiente estación o máquina pro ([Estaciones](features/stations/design.md), [Progresión](features/progression/design.md)); hitos que aceleran.
- **Sesión y entre sesiones:** ingresos sin conexión al volver; abrir una cafetería nueva cuando la partida se estanca ([Nueva cafetería](features/new-cafe/design.md)).
- **La partida entera:** [personal y sucursales](features/chain/design.md) para crecer más rápido que el [rival](features/rival/design.md), y [la torre](features/tower/design.md) como final.

## Índice de funciones
Estados: `idea` → `designed` (diseñada) → `in progress` (en código) → `implemented` (hecha); también `changed — code pending` y `cut`. Se quedan en inglés porque los lee el verificador de documentos.

| Feature | Status | Alcance | Resumen | Docs |
|---|---|---|---|---|
| Preparación | implemented | MVP | Preparar en primera persona 15 métodos, paso a paso, dial de molienda 1–7 | [diseño](features/brewing/design.md) |
| Pedidos | in progress | MVP | Riel de tickets; un pedido hecho a mano paga 20 ciclos o 30 s de ingresos, + hasta 50 % de propina | [diseño](features/orders/design.md) |
| Progresión | in progress | MVP | Los métodos se desbloquean en orden fijo; la máquina pro reduce un método a un paso y habilita estaciones | [diseño](features/progression/design.md) |
| Estaciones | in progress | MVP | Cafeteras automáticas en la encimera y en dos repisas; precio ×1.12 cada una, velocidad ×2 en hitos, sin conexión 50 % hasta 8 h | [diseño](features/stations/design.md) |
| Caja registradora | in progress | MVP | Una caja registradora al fondo de la isla: un clic en ella abre la tienda (también con B); su cajón se abre al cobrar | [diseño](features/till/design.md) |
| HUD de la cafetería | in progress | MVP | Monedas, ingresos por segundo, riel de tickets, resumen "mientras no estabas"; en código (`kitchen/idle/cafe.js`), sin documento propio | [arquitectura](ARCHITECTURE.md) |
| Guardado | implemented | MVP | Guardado con versión en localStorage cada 10 s y al salir; se exporta y se importa como una línea de texto desde la tienda | [arquitectura](ARCHITECTURE.md#guardado) |
| Nueva cafetería | in progress | MVP | Prestigio: reinicio a cambio de estrellas, cada una +10 % de ingresos | [diseño](features/new-cafe/design.md) |
| Personal y sucursales | in progress | MVP | Contratar personas (+1 % de ingresos cada una) y abrir sucursales (×1.5 cada una, 5 personas por sucursal) | [diseño](features/chain/design.md) |
| Rival | in progress | MVP | MegaBrew Corp. abre cafeterías a ritmo fijo; con el 50 % del mercado se compra, y comprarla da ×1.5 de ingresos para siempre | [diseño](features/rival/design.md) |
| La torre | in progress | MVP | Diez pisos en primera persona, más oscuros al subir, contra robots de traje y, desde el piso 5, seguridad; un gerente general humano en el piso 5; Beto sube contigo desde el piso 8; tazas y chorro de café; el director general en el piso 10 | [diseño](features/tower/design.md) |
| Árbol de mejoras | in progress | MVP | Nueve mejoras que se compran con monedas, una vez y en orden: un molino y cuatro ramas de dos (máquinas, mostrador, personas, noche); una cafetería nueva lo reinicia | [diseño](features/upgrades/design.md) |
| Sensación de juego | in progress | MVP | Campana de la caja, monedas que saltan de su cajón, números que suben junto a las monedas, vapor de las estaciones | [diseño](features/till/design.md) |
| Especial del día | in progress | MVP | Un pedido extra al día, de un método que cambia, que paga 10 pedidos; servirlo días seguidos sube la racha | [diseño](features/cafe-life/design.md) |
| Clientes | in progress | MVP | Los clientes entran por la puerta principal, se sientan en el salón y piden; el mozo toma el pedido y lleva la taza | [diseño](features/salon/design.md) |
| Hora punta | in progress | MVP | Cada 5 a 10 min de juego, un minuto en que los pedidos pagan el doble | [diseño](features/cafe-life/design.md) |
| Logros | in progress | MVP | Doce logros; cada uno +2 % de ingresos para siempre | [diseño](features/cafe-life/design.md) |
| Empresas sucesivas | in progress | MVP | Tras comprar una empresa se puede ir a por la siguiente: 10 000 veces mayor, con una torre más dura y otro ×1.5 | [diseño](features/cafe-life/design.md) |
| Historia | in progress | MVP | Cuatro empresas, cada una con su trampa, y Hugo Brandt detrás de todas; tres noticias en la cocina (al 10, 25 y 40 % del mercado), la entrada de la torre, una nota por piso y el final | [historia](../historia.md) |
| Diálogos | in progress | MVP | Escenas en 2D sobre la cocina: un retrato, una línea escrita letra a letra y, a veces, una respuesta. La apertura (Don Anselmo vende la barra) y una llamada de Brandt por empresa, que suena tras la segunda noticia | [historia](../historia.md#los-diálogos) |
| Sabotajes y logística | in progress | MVP | Desde su primera noticia el rival sabotea la cafetería mientras juegas (reseñas falsas, corte de suministro, apagón, inspector, guerra de precios); Beto avisa antes y lleva tres líneas de mejora: rutas, almacén y ojos | [diseño](features/sabotage/design.md) |
| Reputación y cafeteras | in progress | MVP | La reputación sube con lo que se hace a mano y nunca se pierde; abre cinco cafeteras para la barra, con tres accesorios cada una, y los niveles de la logística | [diseño](features/reputation/design.md) |
| Clientes más difíciles | in progress | MVP | Con la reputación la cola crece, los pedidos traen condición, el cliente se cansa y se va, llega un crítico y el rival manda infiltrados que hay que reconocer | [diseño](features/guests/design.md) |
| El salón, el malecón y su gente | in progress | MVP | La cafetería entera con el aspecto de la cocina: salón, almacén de Beto, terraza sobre el barranco y el mar; películas de apertura y del enviado; televisor; el salón abandonado que se despeja; recetas de cinco pasos como mucho | [diseño](features/salon/design.md) |
| El mapa de la ciudad | in progress | MVP | Ocho distritos que toman tu color con la cuota de mercado; tus cafeterías como luces cálidas con nombre, las del rival blancas | [diseño](features/city/design.md) |
| El día, la cata y las decisiones | in progress | MVP | Mañana, tarde, noche y cierre de caja con meta; la prueba del vaso; una cata a ciegas que abarata al rival; granos baratos y respuesta al enviado, con consecuencia | [diseño](features/day/design.md) |
| Opciones y música | in progress | MVP | Volumen, música y velocidad de la vista (tecla O); música sintetizada para el salón, la noche, la torre y los jefes | [implementación](features/day/implementation.md) |
| Monetización | idea | después | Por diseñar ([D-002](#decisiones)) | — |

## Etapas
1. **M1, ciclo con espresso:** Pedidos, Progresión y Estaciones solo para espresso, Caja registradora, HUD, Guardado · terminada cuando: desde una partida nueva, un jugador prepara 3 espressos a mano, compra la máquina pro y una primera estación, recarga la página y lo sigue teniendo.
2. **M2, cuatro métodos y tiempo fuera:** las 4 recetas completas (espresso, V60, prensa francesa, moka), estaciones visibles en la encimera, ingresos sin conexión · terminada cuando: cerrar la pestaña 1 h y volver paga el 50 % de 1 h de ingresos de estaciones.
3. **M3, todos los métodos y nueva cafetería:** los 15 métodos en orden, Nueva cafetería · terminada cuando: los objetivos del simulador se cumplen en una prueba real con un margen de ×2.
4. **M4, sensación y pruebas:** Sensación de juego, una prueba automática del ciclo en `tools/kitchen-tests/`.
5. **M5, cadena, rival y torre:** Personal y sucursales, Rival, La torre · terminada cuando: una persona llega a la mitad del mercado hacia el día 4, compra la empresa, sube los diez pisos y vence al director general sin trucos.

## Decisiones

| ID | Fecha | Decisión | Alternativas consideradas | Por qué | Afecta a |
|---|---|---|---|---|---|
| D-001 | 2026-12-16 | La cocina 3D es el juego; solo escritorio | Panel 2D como juego principal y 3D como modo opcional (apto para móvil) | Decisión del dueño: la cocina es lo que distingue al juego | todo |
| D-002 | 2026-12-16 | La monetización se diseña después | anuncios con recompensa ya; pack de pago | Decisión del dueño: primero el bucle | Monetización |
| D-003 | 2026-12-16 | Todos los números de la economía viven en `kitchen/idle/config.js`, que comparten el juego y `tools/idle-sim.mjs` | números en cada módulo | Lo que prueba el simulador es lo que se publica | Pedidos, Progresión, Estaciones |
| D-004 | 2026-12-16 | Estrellas = ⌊√(monedas de toda la vida / 5×10⁷)⌋, +10 % de ingresos cada una; abrir cafetería nueva con 5+ estrellas o el doble de las actuales | escala 10⁹ (primera cafetería el día 2, 8/15 métodos el día 7) | Simulador, 4 × 30 min al día: primera cafetería tras 1 h de juego, los 15 métodos el día 7 | Nueva cafetería |
| D-005 | 2026-12-17 | V60, prensa francesa y moka van justo después del espresso; la cafetera de filtro pasa al 5.º lugar | mantener la cafetera de filtro en 2.º | Son las recetas completas de la encimera, y M2 se construye con ellas | Progresión |
| D-006 | 2026-12-17 | Las 11 estaciones que no caben en la encimera van en dos repisas en la pared detrás de la isla | otra encimera; solo un número en pantalla | Se ven todas a la vez, no estorban al preparar y los huecos vacíos son metas | Estaciones |
| D-007 | 2026-12-17 | Preparar a mano son 3 o 4 pasos por método, con un clic cada uno; las herramientas se mueven solas. **Reemplazada por D-008** | un clic por acción (5 a 12 por método); un solo clic para todo el café | Decisión del dueño: simplificar. Se sigue viendo el proceso real, y la máquina pro (un paso) sigue valiendo la pena | Preparación, Pedidos, Progresión |
| D-008 | 2026-12-21 | Preparar a mano es paso a paso (5 a 12 por método) y servir se hace a mano, como en el repositorio original | mantener los 3 o 4 pasos de D-007 | Decisión del dueño al unir el repositorio original: su forma de preparar manda donde choca con la del fork | Preparación, Pedidos, Progresión |
| D-009 | 2026-12-22 | Personal (+1 % cada persona, precio ×1.3) y sucursales (×1.5 cada una, precio ×1000, 5 personas por sucursal), débiles a propósito | +5 % por persona y ×2 por sucursal con precio ×25 | Con los valores fuertes el simulador compraba al rival en 49 min y abría una cafetería nueva cada minuto; con estos, la primera cafetería nueva sigue llegando tras 1 h | Personal y sucursales, Nueva cafetería |
| D-010 | 2026-12-22 | El rival crece en línea recta (una cafetería cada 620 s, valor = 4×10⁷ × cafeterías²) y la cuota se mide con las monedas de toda la vida | rival exponencial; rival simulado con la misma economía | Un rival exponencial con ritmo parecido al del jugador no se alcanza nunca si juegas un poco más lento; el lineal siempre se alcanza, y un jugador más rápido lo alcanza antes. La cuota no baja al abrir cafetería nueva | Rival |
| D-011 | 2026-12-22 | Comprar al rival se resuelve en una torre de 10 pisos: una pelea en primera persona, en página aparte, con tazas y chorro de café, y un director general como jefe final | comprar con un clic; una pelea dentro de la cocina | Decisión del dueño. En página aparte no toca la cocina ni su física, y comparte solo el guardado. El tono de caricatura es una excepción al principio 2 | La torre, Rival |
| D-012 | 2026-12-22 | Los modelos 3D nuevos se hacen con sculta-3d, desde un `.sculta` en `models/src/` | Blender, como los de la cocina | Decisión del dueño. Son texto: se pueden revisar, cambiar y regenerar con un comando | La torre |
| D-013 | 2026-12-23 | La torre se ve clara: menos niebla, más luz, relieve en las superficies, la lente de la cocina y la luz de rebote de cada piso calculada al montarlo; los pisos siguen oscureciéndose al subir, pero menos | hornear mapas de luz fuera del juego, como los de la cocina; dejar los pisos tan oscuros como estaban | Decisión del dueño: la torre no se veía con el detalle ni la claridad de la cocina. Los pisos cambian con la semilla y con los paneles muertos, así que la luz se calcula en el navegador en vez de hornearse | La torre |
| D-014 | 2026-12-23 | La caja registradora va al fondo de la isla, detrás de los kits | en el extremo derecho de la isla, delante | Delante tapaba el puesto de preparación: los 11 métodos de la isla se quedaban sin poder apuntarle. Solo abre la tienda si es lo primero bajo la mira | Caja registradora |
| D-015 | 2026-12-23 | Un árbol de nueve mejoras que se compran con monedas y se reinician con cada cafetería nueva | mejoras que se quedan para siempre; mejoras que se compran con estrellas | Decisión del dueño: un árbol comprado con monedas. Se reinicia como el personal y las sucursales, para que lo permanente siga siendo solo las estrellas y el rival | Árbol de mejoras, Nueva cafetería |
| D-016 | 2026-12-23 | El final se alarga con empresas sucesivas: cada una se compra como la primera, en una torre más dura | un segundo rival fijo; una torre repetible sin empresa detrás | Decisión del dueño (opciones 1 a 8 de la lista). Reutiliza todo el camino del rival y da un uso sin fin a las monedas del final | Empresas sucesivas, La torre, Rival |
| D-017 | 2026-12-23 | Entre dos pisos de la torre se elige una ventaja entre tres, y el personal y las sucursales dan salud y tanque | sin ventajas; ventajas compradas con monedas | Decisión del dueño. Responde a la pregunta abierta de qué aportan el personal y las sucursales en la torre | La torre |
| D-018 | 2026-12-23 | Los clientes y las mejoras a la vista son solo imagen: no cambian números ni estorban | clientes con paciencia propia que se van sin pagar | La propina ya castiga la tardanza; una segunda regla encima la duplicaría | Clientes, Árbol de mejoras |
| D-019 | 2026-12-23 | Cuando la torre va lenta, primero pierde píxeles (0.8, luego 0.65) y solo después oclusión y sombras | quitar primero efectos, como hasta ahora | Decisión del dueño: más fluida sin perder calidad. Una imagen más suave conserva su luz; una nítida sin sombras no | La torre |
| D-020 | 2026-12-24 | Una historia por empresa y un solo villano, Hugo Brandt, que escapa de cada torre y dirige la siguiente con un disfraz peor. Los accionistas venden; la directiva no entrega. La historia empieza en la cocina, con noticias al crecer la cuota | un director general distinto por empresa; la misma historia del aditivo en las cuatro torres; contar la historia solo en la torre | Decisión del dueño: la historia se sentía floja y poco consistente. Un solo villano explica el mismo modelo en las cuatro torres y que cada una sea más dura; las noticias dan un motivo antes de la pelea y preparan el tono de caricatura (D-011). Los textos viven en `kitchen/idle/story.js` | Historia, Rival, La torre, Empresas sucesivas |
| D-021 | 2026-12-25 | La historia se amplía (versión 2 de [historia](../historia.md)): Brandt cambia a las personas por robots, hay un dueño anterior y un hombre de logística, y se cuenta con escenas en 2D. Se programa por pasos; el primero, los diálogos, está en código | seguir solo con noticias y notas de piso; escenas en 3D | Decisión del dueño: faltaba un motivo mayor para enfrentar a Brandt y personajes con vida. El 2D cuesta una imagen y HTML, sin modelos ni animación | Historia, Diálogos, La torre, Rival |
| D-022 | 2026-12-25 | En la torre ya no hay gente: los enemigos son robots que esperan apagados; el jefe de seguridad del piso 5 pasa a ser un gerente general humano que no pelea y cuya caída apaga el piso; en el piso 8 hay una emboscada que no se puede perder y de la que saca Beto, que sigue hasta arriba curando y lanzando sacos; las frases se muestran sin detener la pelea | escenas que pausan la pelea, como en la cocina; Beto con salud, a proteger | Paso 2 de [historia](../historia.md). Una pausa a media pelea corta el ritmo, y una escolta castiga al jugador por algo que no controla | La torre |
| D-023 | 2026-12-25 | El rival sabotea la cafetería: uno a la vez, solo mientras se juega, con aviso de Beto y siempre con una respuesta; nada se pierde para siempre. La logística de Beto son tres líneas de cinco niveles que se conservan al abrir cafetería nueva | sabotajes también en ausencia; inventario que gestionar; un diálogo que pausa en cada sabotaje | Paso 3 de [historia](../historia.md). Irse tiene que seguir estando bien (principio 4) y preparar tiene que seguir siendo sencillo. Sin simular: los números son de partida | Sabotajes y logística |
| D-024 | 2026-12-26 | La reputación es la experiencia del juego: solo sube, sale de lo que se hace a mano y abre las cinco cafeteras y la logística. Las cafeteras dan margen para la propina, pago y un error perdonado; no cambian los pasos de la cocina | que las cafeteras acorten la receta en la cocina; desbloquear con monedas | Paso 4 de [historia](../historia.md). Tocar las recetas de quince métodos era otro trabajo y otro riesgo; así el efecto está en la economía, donde el simulador lo mide: la primera empresa pasa de 5 h 30 a 4 h 43 | Reputación y cafeteras |
| D-025 | 2026-12-26 | La cafetería que dejas sigue abierta: paga de renta el 1 % de lo que ganaban sus estaciones y conserva a su gente; sin encargada paga la mitad | renta del 5 %; cerrar el local como hasta ahora | Paso 5 de [historia](../historia.md). Con 5 % el simulador compraba la primera empresa a las 3 h 36 en vez de 4 h 43; con 1 %, a las 4 h 00 | Nueva cafetería, Sabotajes y logística, La torre |
| D-026 | 2026-12-26 | Los clientes dejan de ser solo imagen: se cansan y se van sin pagar, traen condiciones, y entre ellos hay críticos e infiltrados. Cambia D-018 | dejarlos como imagen; cambiar la receta según el cliente | Paso 6 de [historia](../historia.md): la dificultad sube en la cola, no en la preparación. Todo entra por reputación, para que el principio siga siendo el de antes | Clientes más difíciles, Vida de la cafetería |
| D-027 | 2026-12-26 | El mapa es un dibujo de lo que ya se cuenta (cuota, locales, sabotajes) y no añade reglas; lugar y nombre de cada cafetería salen de su número | elegir distrito al abrir; un mapa con reglas propias | Paso 7 de [historia](../historia.md): «la misma cuota de mercado de ahora, dibujada». Sin reglas nuevas no hay nada que equilibrar ni que guardar | El mapa de la ciudad, Nueva cafetería |
| D-028 | 2026-12-28 | La cocina se juega también en el celular, con palanca y teclas táctiles. Cambia D-001 en lo de «solo escritorio» | seguir diciendo que no hay móvil | Los controles táctiles ya estaban en código desde la 0.20; el documento no lo decía | todo |
| D-029 | 2026-12-28 | Las primeras 100 estrellas cuentan enteras; a partir de ahí suman según su raíz (`PRESTIGE.full`, `PRESTIGE.fade`). Cambia D-004 | dejar el +10 % sin freno; topes de 50 o 300 | Simulador: los 15 métodos vuelven al día 7 (se habían ido al 4) y la primera empresa sigue cayendo el día 4 | Nueva cafetería |
| D-030 | 2026-12-28 | El día no castiga: cada parte da algo y fallar la meta no quita nada. Las decisiones sí tienen precio, pero siempre se pueden deshacer | cuotas diarias con multa; elecciones sin vuelta atrás | Principio 4: irse está bien. Una mala elección no puede bloquear el expediente, que hace falta para el final | El día, la cata y las decisiones |
| D-031 | 2026-12-28 | Una partida nueva empieza con la cafetería cerrada y sin luz: primero el tablero del cuarto de logística, después las tablas del frente; recién abierta llegan los clientes, y con ellos los pedidos y las recetas | Empezar con el primer pedido en pantalla | Decisión del dueño: nadie pide un café en un local a oscuras y sucio; el orden es menú, llegada, arreglar, abrir, pedidos | Salón, Pedidos |
| D-032 | 2026-12-28 | La calle de la película de llegada es un lugar del juego, hecho y horneado en Blender (`tools/blender/street.py`), no un decorado aparte | Ciudad falsa solo para la película; piezas con sculta-3d movidas por código | Decisión del dueño: lo que se ve al llegar tiene que estar después, y las piezas del mundo llevan luz horneada | Salón |
| D-033 | 2026-12-28 | La hora del día no se hornea: un pase de pantalla completa oscurece lo de afuera por la posición de cada píxel y el cielo se pinta por shader (`kitchen/fx/hours.js`) | Hornear varios juegos de luz y mezclarlos; cambiar materiales uno por uno | Un solo horneado, cuesta casi nada, alcanza a todo lo que hay afuera sea del material que sea y deja el interior con sus lámparas | Salón, Día |
| D-034 | 2026-12-28 | El cierre del día se ve: las luces se apagan y, el primer día y cada cinco, el dueño va hasta su carro. El resto de días es la versión de tres segundos | Solo un cartel de «día siguiente»; la película larga todos los días | Da cierre sin cansar: se salta con Enter | Día |

## Preguntas abiertas
- **Supuestos por confirmar:** cada `[ASSUMPTION]` de las notas de funciones; el orden de métodos en [Progresión](features/progression/design.md); 4 sesiones de 30 min al día como jugador objetivo.
- **Riesgos:**
  - *¿Sigue siendo divertido preparar a mano el espresso número 50?* La máquina pro es la respuesta; se comprueba en la prueba de M1 midiendo cuánto siguen preparando a mano después de comprarla.
  - *El final se disparaba:* frenado con D-029. Falta comprobarlo con una persona.
  - *El jugador simulado es codicioso y perfecto;* los reales van más lento. Comparar los tiempos de M1 con `node tools/idle-sim.mjs 1 --log`.
  - *Comprar al rival dispara el final:* en el simulador, de 211 estrellas el día 3 a 4.7 millones el día 4. Con la torre el juego ya tiene un final; falta decidir qué queda después.
  - *El simulador no compra mejoras:* sus tiempos son ahora un máximo. Enseñarle el [árbol](features/upgrades/design.md) y volver a medir antes de tocar precios.
  - *La historia no la ha leído nadie jugando:* doce segundos por noticia y una nota por piso pueden pasar sin leerse en plena pelea. Lo que falta está en [historia](../historia.md#lo-que-falta).
  - *La torre no la ha jugado nadie:* salud, daño y el director general salen de cálculo. Probar con una persona antes de dar M5 por hecha.
  - *Los tiempos de preparación a mano son estimados* en la parte humana (4 s para apuntar y hacer clic en cada paso, 15 s con máquina pro); lo que tardan las recetas en ejecutarse ya está medido. Medir el resto con una persona jugando.

## Historial de cambios
**0.23 (2026-12-28):** en [el salón](features/salon/design.md): la calle de atrás con sus locales y su plaza, caminable; la cafetería empieza sin luz y cerrada (tablero de luz en el cuarto de logística, caja de herramientas de Don Anselmo) y los pedidos llegan recién al abrir (D-031, D-032); la planta pasa a una punta del acantilado y la ventana a la pared derecha; techo para la cocina; media puerta que se empuja; solo el utensilio del paso en blanco; menú de pausa con Esc; música de ascensor en la cocina y murmullo en el salón; la hora del día con cielo, luna y faroles (D-033) y el cierre del día (D-034). Diálogos reescritos: frases más largas y seguidas, y los secretos no se le dicen al jugador a la cara (regla de tono en `historia.md`). Correr con Shift y saltar con Espacio; ya no entra solo a pantalla completa; barra de carga con porcentaje desde el inicio y carga más corta; mar con oleaje y reflejos, brillo del aire en los faroles de noche y cosas rotas en la cafetería abandonada (reglas 95 a 101).

**0.22 (2026-12-28):** [el día de la cafetería](features/day/design.md): mañana, tarde, noche y cierre de caja, prueba del vaso, cata a ciegas, granos baratos y respuesta al enviado (D-030). Opciones y música. Las estrellas pasan a rendir menos desde la 100 (D-029). En [la torre](features/tower/design.md), pisos 1 a 3 limpios y, desde el 4, rastros de la gente, luz de emergencia y ruidos del edificio. La carga ya no se congela en equipos sencillos. Guardado versión 9.

**0.1 (2026-12-16):** primer borrador; Pedidos, Progresión y Estaciones diseñadas; D-001 a D-004 registradas. Traducido al español el mismo día.

**0.2 (2026-12-16):** M1 en código para espresso: [Pedidos](features/orders/implementation.md), [Progresión](features/progression/implementation.md), [Estaciones](features/stations/implementation.md); [Arquitectura](ARCHITECTURE.md) escrita.

**0.3 (2026-12-17):** M2 en código: cuatro métodos con máquina pro, tickets que se pueden elegir y estaciones visibles en la encimera ([Estaciones](features/stations/implementation.md)); D-005 registrada.

**0.4 (2026-12-17):** M3 en código: los 15 métodos con máquina pro, las otras 11 estaciones en repisas (D-006) y [Nueva cafetería](features/new-cafe/design.md). Falta la prueba con una persona jugando.

**0.6 (2026-12-21):** unido el repositorio original: servir a mano, los kits de los 15 métodos siempre en la cocina, roturas que duran. Preparar a mano vuelve a ser paso a paso (D-008); la máquina pro deja solo el último paso. `steps` de `config.js` con los pasos reales.

**0.5 (2026-12-17):** preparar a mano simplificado a 3 o 4 clics por método (D-007); tiempo par recalculado con tiempos medidos. En el simulador el ritmo casi no cambia: primera máquina pro en 1 min 20 s (antes 2 min 14 s), moka a los 14 min, primera cafetería nueva tras 1 h.

**0.7 (2026-12-22):** [personal y sucursales](features/chain/design.md), el [rival](features/rival/design.md) MegaBrew Corp. y [la torre](features/tower/design.md) con su director general, en código (M5); D-009 a D-012 registradas. Guardado versión 2. Modelos de la torre hechos con sculta-3d. En el simulador: primera persona a los 2 min, primera sucursal a los 27 min, primera cafetería nueva tras 1 h, mitad del mercado el día 3.

**0.8 (2026-12-22):** [la torre](features/tower/design.md) se dibuja como la cocina (tono AgX, sombras, oclusión) y sus pisos se oscurecen al subir. Los corporativos tiran lo que encuentran a su paso, algunos lanzan sillas desde el piso 3 y seguridad sube desde el piso 5. Sonido sintetizado. Cinco modelos más con sculta-3d.

**0.9 (2026-12-23):** [la torre](features/tower/design.md) se ve clara (D-013): relieve, lente de la cocina, luz de rebote por piso y diez modelos rehechos con más detalle. [Caja registradora](features/till/design.md) en la isla (D-014), sensación de juego (campana, monedas, números, vapor) y guardado como texto para exportar e importar.

**0.10 (2026-12-23):** [árbol de mejoras](features/upgrades/design.md) en código (D-015): nueve mejoras compradas con monedas, en su propia tarjeta de la tienda. Guardado versión 3.

**0.11 (2026-12-23):** en [la torre](features/tower/design.md) el café tóxico que cae al suelo deja charcos que queman, y cada piso sube más la dificultad: más lanzadores, tazas más seguidas y charcos más anchos, largos y dañinos.

**0.12 (2026-12-23):** [vida de la cafetería](features/cafe-life/design.md): clientes en cola, especial del día, hora punta, doce logros y empresas sucesivas (D-016, D-018). En [la torre](features/tower/design.md): una ventaja a elegir entre pisos, salud y tanque por personal y sucursales (D-017), jefe de seguridad en el piso 5. Las mejoras del árbol se ven en la cocina. La torre se dibuja más rápido y, si va lenta, pierde píxeles antes que efectos (D-019). Guardado versión 4.

**0.12 (2026-12-24):** [historia](../historia.md) reescrita (D-020): cuatro empresas con su propia trampa y Hugo Brandt detrás de todas. Noticias del rival en la cocina al 10, 25 y 40 % del mercado (`RIVAL.news`), y la entrada, las notas de piso y el final de la torre distintos en cada empresa (`kitchen/idle/story.js`). La tienda ya no dice que los dueños venden mientras la torre dice que no entregan: venden los accionistas, se niega la directiva.

**0.13 (2026-12-25):** [historia](../historia.md) versión 2 (D-021) y su primer paso en código: las escenas en 2D (`kitchen/idle/dialogue.js`, `portraits.js`), la apertura con Don Anselmo en una partida nueva, y el teléfono de la barra, por el que Brandt llama una vez por empresa tras la segunda noticia (`PHONE`); se contesta con P y lo respondido se guarda para los sabotajes. La tienda tiene una fila «La historia» para releer las escenas. Guardado versión 5.

**0.14 (2026-12-25):** [la torre](features/tower/design.md) según la [historia](../historia.md) versión 2 (D-022): robots en lugar de corporativos y guardias, megafonía de Brandt, gerente general en el piso 5, emboscada del piso 8 y Beto en los pisos 8 a 10. Modelos nuevos: robot, unidad de seguridad, gerente, Beto y su carro.

**0.15 (2026-12-25):** [sabotajes y logística](features/sabotage/design.md) (D-023): cinco sabotajes del rival con aviso de Beto, pruebas, y las líneas de rutas, almacén y ojos. Guardado versión 6.

**0.16 (2026-12-26):** [reputación y cafeteras](features/reputation/design.md) (D-024): nivel de reputación bajo las monedas, cinco cafeteras con accesorios y logística que pide reputación. Guardado versión 7. El simulador compra cafeteras y rutas.

**0.17 (2026-12-26):** las [cafeterías que dejas](features/new-cafe/design.md) siguen abiertas (D-025): renta, personal que se queda, encargada y un sexto sabotaje. Guardado versión 8.

**0.18 (2026-12-26):** [clientes más difíciles](features/guests/design.md) (D-026, cambia D-018): cola de hasta cinco, condiciones, paciencia, crítico e infiltrado.

**0.21 (2026-12-27):** la [historia](../historia.md) pasa a su versión 3, completa y sin huecos: el aditivo engancha, Brandt es un robot, la cita en la torre con su elección, el camino del contrato. De ella ya están en código los textos corregidos y que la gente vuelve de a uno (Tomás, Beto, Rosa, Don Anselmo): [el salón](features/salon/design.md), reglas 40 a 43; y la cita en la torre a las 8 cafeterías con el camino del contrato y su final, reglas 44 a 49; el expediente y los requisitos de la compra, reglas 50 a 54. La película del aditivo, el mar por cuartos y el jefe final en dos partes: reglas 55 a 58. El recorrido por la avenida de cafeterías cerradas que abre la partida: regla 59. Más que arreglar, el tablero de corcho, clientes que tiemblan, el reportaje en la tele y sonidos propios: reglas 60 a 64. Menú del juego como página de inicio, arranque directo y pantalla de comandas: reglas 65 a 67. Tomar el pedido, utensilios en blanco, reloj del cliente y reputación que baja: reglas 68 a 72. En el simulador la primera compra pasa de unas 4 h jugadas a unas 5 h y media.

**0.20 (2026-12-27):** más ligero y jugable en el celular (la vista lejana se carga después, la gente no redibuja las sombras, palanca y teclas táctiles); la planta del rival en el mar, con la mancha que crece con su parte del mercado, y la ventana del salón que se abre; dos habituales, Don Lucho y Doña Carmen, que cuentan cómo está el agua. Ver [el salón](features/salon/design.md), reglas 27 a 39.

**0.19 (2026-12-27):** [el salón, el malecón y su gente](features/salon/design.md): un solo aspecto para todo el juego. Salón con barra, mesas y sillones; almacén; terraza y vista al mar; gente nueva (clientes, mozos, barista, Beto, Don Anselmo, el enviado); películas; televisor; salón abandonado que se despeja; recetas más cortas con borde blanco. La gente de la torre usa el mismo cuerpo.

**0.19 (2026-12-26):** [el mapa de la ciudad](features/city/design.md) (D-027), con nombre para cada cafetería y cada encargada. Con esto están hechos los siete pasos de la [historia](../historia.md).
