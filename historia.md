# Historia de Black Coffe Brew

Los textos del juego viven en [kitchen/idle/story.js](kitchen/idle/story.js) (en inglés) y sus traducciones en [i18n/](i18n/). Este documento manda: si cambia la historia, cambia primero aquí. Las reglas y los números están en el [GDD](docs/GDD.md).

**Versión 3 (2026-12-27).** La historia completa, de principio a fin y sin huecos, está en [La historia completa](#la-historia-completa-versión-3). **Donde un apartado más viejo la contradiga, manda la versión 3.** Cada apartado lleva una marca:

- **[en código]**: ya está en el juego.
- **[diseñado]**: decidido aquí, falta programarlo.
- **[por confirmar]**: propuesta; el dueño decide antes de programar.

## Lo nuevo (diciembre de 2026)

Lo que ya se puede jugar de la versión 3. Ojo: cuenta parte de la historia.

**El comienzo**
- La partida abre en tu depa, de madrugada. Das vueltas en la cama, de un lado al otro; miras el techo, cierras los ojos y vuelves a la última barra donde trabajaste, ocho años, con tu mandil mostaza. Después, la misma barra con el letrero de MegaBrew y un robot con tu mandil puesto, y un encargado que te da tu liquidación en un sobre.
- Ya es de mañana. Te sientas en el borde de la cama con ese sobre en la mano: dos años tocando puertas sin que nadie te contrate y sin tocar esa plata, y hoy la inviertes toda en tu propia cafetería. «Solo espero que salga bien, porque es todo lo que tengo.» Te paras, sales del cuarto, cruzas la sala y te vas por la puerta, sobre en mano. Las frases están en `story.js` (`FILM.wake`). Es un depa sencillo: dormitorio, baño y sala. El dormitorio es el que antes estaba en la planta alta de la cafetería.
- Después vas manejando por la calle de la costa, la misma que después se puede caminar: tiendas abiertas, una plaza con su pileta, y entre ellas las cafeterías cerradas, con la persiana baja y tablas en el vidrio. En las esquinas, quioscos de MegaBrew «24 H · SIN PERSONAL» con una cola que no se mueve. «Trabajé en la mitad de estas cafeterías, y hoy yacen cerradas.» Esquivas un carro estacionado, llegas detrás de la cafetería y te estacionas. Aparecen el mar, el acantilado y la cafetería.
- Don Anselmo te espera en la puerta. Cuenta por qué vende, te pone en las manos su caja de herramientas y se va caminando. Tú te quedas afuera, frente a la puerta, y entras cuando quieras. Tu carro viejo queda estacionado en la calle.
- La cafetería no tiene luz. El tablero está en el cuarto de logística, al fondo: se abre, se cambian los fusibles quemados y se sube la llave general. Después la puerta del tablero se cierra. Hasta entonces no entra nadie y no hay pedidos ni recetas.
- Con luz y el salón despejado del todo (las tablas, las cajas, las sábanas, el polvo y los focos quemados), la cafetería abre. Nadie entra antes, tampoco Don Lucho. El primer pedido llega a la pantalla cuando el primer cliente ya pidió; la receta sale recién al tomar ese pedido.
- Empiezas solo. La gente de Don Anselmo vuelve de a uno mientras levantas la cafetería: Tomás frena su bici de reparto y se queda de mozo, un hombre de gorra entra y se va al almacén sin decir su nombre, Rosa pide la barra, y Don Anselmo regresa como cliente.

**El salón y el mar**
- Dos habituales, Don Lucho y Doña Carmen, que dicen cosas distintas según cómo va la ciudad.
- La ventana del salón, en la pared derecha según se entra, se abre: afuera se ve todo el acantilado y, en una punta para ella sola, la planta del rival, enorme, con un tubo que baja por la roca y echa desechos al mar. El mar se limpia por cuartos, uno por cada empresa que compras.
- La cocina tiene media puerta de vaivén que hay que empujar, una ventana a la calle y, arriba, un techo con sus equipos que se ve desde el mirador.

**La cita en la torre**
- Con 8 cafeterías te citan en la torre. No hay nadie: un vestíbulo automático, una pantalla que dice que te esperan y una sala de reuniones. Hugo Brandt aparece en pantalla y propone una alianza.
- Puedes **firmar** o **rechazar**.
- Si firmas, no hay vuelta atrás. La plata se duplica, pero el contrato se va llevando a tu gente. Tiene su propio final.
- Si rechazas, el rival deja de ser educado: llegan los sabotajes duros.

**El expediente**
- Tras rechazar, armas un expediente con cinco partes: pruebas de los sabotajes, la lista de Doña Carmen, los conteos de Beto, los papeles del señor Vidal y los clientes que dejan el café del rival por el tuyo.
- Con 10 cafeterías y el expediente completo sale el reportaje en la tele. Recién entonces se puede comprar MegaBrew, junto con una cooperativa de baristas despedidos.

**El aditivo y el final**
- Una película cuenta qué es el aditivo: no cambia el sabor, engancha.
- El jefe final ahora tiene dos partes, y en la segunda se descubre qué es Hugo Brandt.

**Además**
- Cocina con presión: cada pedido se toma en la pantalla de comandas, sus utensilios se pintan de blanco y el cliente tiene un reloj; si se va, la reputación baja. Y la historia la cuentan los propios personajes; el narrador solo dice lo que ellos no pueden: lo que pasa entre frase y frase, las películas y los papeles de la torre.
- La página de inicio ahora es el menú del juego, en una sola pantalla. No adelanta nada de esta historia: los niveles bloqueados no enseñan su nombre. La web de café quedó guardada en `web-cafeteria/`. El juego empieza de frente y los pedidos llegan a una pantalla de comandas en la cocina, registrados por el mozo en su tablet.
- El recorrido inicial ahora son pensamientos del jugador; cada personaje tiene su voz y hay pisadas y más sonidos al interactuar.
- El reportaje ya es una película frente al televisor; el final malo muestra el salón limpio y con cola; Lucho, Carmen y Anselmo entran por la puerta; los clientes comentan que tu café no «pega» como el otro.
- Sonidos propios para la historia, un tablero de corcho donde se va clavando el expediente, más cosas que arreglar al llegar (polvo, focos, un vidrio tapiado junto a la puerta), clientes que tiemblan y el reportaje en el televisor del salón.
- Controles táctiles para jugar en el celular y un juego más ligero: lo lejano se carga después.

## La historia completa (versión 3)

Acordada con el dueño el 2026-12-27. Lo que no lleve marca está **[diseñado]**: decidido, falta programarlo.

### Una sola causa

Todo lo malo de la ciudad sale del mismo sitio. La planta de la punta, sobre el mar, es de MegaBrew y ahí se fabrica **el aditivo**. El aditivo no mejora el café: **engancha**. Quien lo toma no puede pasar un día sin su vaso, duerme mal y tiembla. Por eso la gente sigue comprando un café malo, y por eso MegaBrew no quiebra sola. Lo que la planta bota al mar es el residuo del aditivo.

Para hacer eso sin que nadie lo cuente hacen falta robots: un obrero habría hablado. Eso es **Cero Manos**. Y el que lo dirige tampoco es una persona.

### Antes de que llegues

| Cuándo | Qué pasó |
|---|---|
| Hace 30 años | Don Anselmo abre la cafetería sobre el barranco. |
| Hace unos 10 | Hugo Brandt, el de verdad, empieza a cambiar personas por máquinas. «Las manos se equivocan.» |
| Hace unos 8 | Se levanta la planta en la punta del acantilado, a la vista del salón. Anselmo clava las contraventanas de esa ventana. Brandt deja de aparecer en público: desde entonces solo sale en pantallas. |
| Hace unos 5 | Los camiones se manejan solos. Beto pierde su ruta de reparto y Anselmo lo recibe. |
| La pandemia | La cafetería cierra. MegaBrew abre con robots en cada esquina y la ciudad se engancha. Las otras cafeterías van cerrando una por una. |
| Después | Anselmo intenta reabrir: le cortan los proveedores, le llenan la puerta de reseñas falsas, encuentra una oferta sin firma en la persiana. Su gente se va a buscarse la vida. Pone el cartel de «se vende». |
| Hoy | Llegas tú. |

### Quién eres

Eras barista. MegaBrew compró la cafetería donde trabajabas y puso robots. Te quedaste sin trabajo, con una liquidación y con lo único que sabes hacer: preparar café a mano. Toda tu vida trabajaste en cafeterías. Llevas dos años sin trabajo, desde que cambiaron a los humanos por máquinas, y no has tocado la liquidación: con ella entera compras la de Anselmo. No tienes nombre.

### Los personajes

| Quién | Qué quiere | Qué sabe o guarda | Cómo entra |
|---|---|---|---|
| **Don Anselmo** | Que la cafetería no acabe en manos de MegaBrew | Por qué cerró la ventana | Te recibe en la puerta el primer día. Vuelve como habitual cuando el salón está limpio y explica cada cosa nueva con una frase |
| **Tomás**, el repartidor | Dejar la bici y volver a su trabajo | Fue el último mozo de Anselmo | Pasa en bici haciendo delivery, frena al ver luz: «¡Entonces era verdad que alguien la había vuelto a abrir!». Es tu primer mozo |
| **Beto**, logística | Nada, parece. Contar sacos | Repartió veinte años para MegaBrew: conoce los muelles, los montacargas y qué lotes salen de la planta y no del puerto | Pasa un día, desaliñado, casi sin mirar. Se queda en el almacén. El juego nunca dice que importa |
| **Rosa**, la barista | Volver a hacer café con las manos | Trabajó en un local de MegaBrew hasta que la cambiaron por un robot: vio cómo se dosifica el aditivo | Llega cuando hay barra que atender |
| **Don Lucho**, pescador | Volver a pescar | Cómo era el mar antes de la planta | Entra por costumbre, como si nunca hubiera cerrado |
| **Doña Carmen**, maestra jubilada | Que alguien lea su lista | Lleva una lista de vecinos enganchados: quién no duerme, quién tiembla, quién no puede dejarlo | Ve las luces desde el otro lado del parque, con el salón medio limpio |
| **Vidal**, el enviado | Seguir vivo y cobrando | Lleva años trabajando para un jefe al que nunca ha visto comer ni dormir | Con 3 cafeterías. Vuelve asustado y termina entregando papeles |
| **La periodista** | Una historia que se pueda probar | — | Publica cuando el expediente está completo |
| **Hugo Brandt** | Crecer. Es la única orden que le quedó | Es un robot. El hombre murió hace ocho años | Primero en el televisor, luego al teléfono, luego en una pantalla de su torre, al final en persona |

Brandt, en detalle. El Hugo Brandt de verdad fundó la empresa y lo primero que automatizó fue a sí mismo. Murió y la máquina siguió. En pantalla se ve humano, pero demasiado quieto, y habla raro: repite frases de sus anuncios. Las pistas están desde el principio y no se explican: no duerme, toma «café» todo el día (es su combustible), nunca hace nada en persona, y en cada torre su disfraz es peor porque se le va cayendo la cara. Donde cae no queda sangre: queda una mancha oscura que huele a café quemado.

### Los actos

**0. El camino.** Película. Una noche sin dormir, el recuerdo del trabajo que perdiste y la mañana en que decides poner toda la liquidación en una cafetería. Sales de tu depa con el sobre. Vas en tu carro por la ciudad: edificios, y cafetería tras cafetería cerrada, con la persiana abajo, cada una de otro color. Llegas al barranco. El cartel de «se vende».

**1. La llegada.** Llegas en tu carro por la calle de la costa. Don Anselmo te recibe en la puerta, te cuenta por qué vende, te da su caja de herramientas y deja la llave puesta. La cafetería está triste y abandonada: sin luz, sucia, la puerta descuadrada, la ventana clavada, tablas en el vidrio del frente, sábanas sobre los muebles, cajas y sacos caídos en el cuarto de logística. Estás solo y todavía no viene nadie: primero la luz, después las tablas.

**2. Resurgir.** Arreglas y limpias con tus manos. A medida que la cafetería revive vuelve su gente, cada uno un día distinto y con una escena corta en la puerta: Tomás, Beto, Rosa, Lucho, Carmen, Anselmo. En el televisor, Brandt sonríe siempre igual. Los primeros clientes que vienen de MegaBrew dicen que tu café «no pega».

**3. Te notan (3 cafeterías).** Entra Vidal, pregunta por el dueño y deja una advertencia. Desde aquí hay sabotajes suaves.

**4. La cita (8 cafeterías).** Te citan en la torre. No hay pelea. Película: el lobby está vacío y todo funciona solo; te recibe una pantalla, «lo están esperando». En la sala de reuniones, otra pantalla: ahí ves a Brandt por primera vez. Te propone aliarte. **Eliges.**

- **Rechazas.** Te amenaza: las cafeterías cerradas que viste al llegar a la ciudad fueron obra suya, y tiene contactos. Sigue el acto 5.
- **Aceptas.** Sigue [el camino del contrato](#el-camino-del-contrato).

**5. La presión (de 8 a 10).** Sabotajes duros; cada uno que resistes deja una prueba. Llegan clientes de MegaBrew que quieren dejarlo: temblorosos, sin dormir. Carmen lleva su lista, Beto cuenta sus sacos, Vidal vuelve asustado. Todo va al **expediente**, el tablero de corcho de la cocina.

**6. El escándalo (10 cafeterías).** Con el expediente completo la periodista publica y sale en el televisor del salón. MegaBrew no quiebra, porque sus clientes siguen enganchados, pero sus accionistas, que sí son personas, ven venir los juicios y quieren salirse. Ningún inversionista serio compra eso. Compra una **cooperativa**: tú, la gente que contrataste, los vecinos y los caficultores a los que MegaBrew dejó de pagar. Y no compra la corporación entera: compra la operación de MegaBrew en tu ciudad.

Para comprar hace falta: 10 cafeterías, la mitad del mercado, el expediente completo, cierta cantidad de clientes desenganchados y la plata.

**7. La primera torre.** La directiva no entrega el edificio. Subes. En el piso 8 aparece Beto. Arriba, el laboratorio y otra película: se ve qué es el aditivo, que lo hacían a propósito y que el residuo va al mar. Brandt cae y escapa. Queda la mancha oscura.

**8. Las otras empresas.** Kolossal Kaffee (café sin café) y Grupo Tueste Negro (cosechas robadas). En cada una Brandt deja algo atrás: el bigote, el sombrero. Vidal entrega sus papeles. La mancha del mar baja con cada empresa comprada.

**9. Bean Empire.** El piso 9 son sillas vacías: no hay directiva. Arriba, Brandt. Primera parte: peleas como en las otras torres, se le acaba la vida y cae. Segunda parte: se levanta, se le abre la cara y debajo hay metal. Habla con la voz de los anuncios. Al vencerlo repite frases del televisor, pide una taza y se apaga.

**10. El final.** No hay a quién juzgar: el hombre murió hace ocho años. El expediente, con la lista de Carmen, los conteos de Beto y los papeles de Vidal, va a la periodista y de ahí a los accionistas, que sí responden. La planta se para, el mar se limpia, Lucho pesca. El programa sigue copiándose en otras ciudades: por eso el juego puede seguir (modo sin fin).

### El camino del contrato

Aceptar no se puede deshacer.

1. La plata sube rápido: Brandt te pasa su café y sus máquinas.
2. Uno por uno, los robots reemplazan a tu gente. Tomás vuelve a la bici. Rosa se va. Beto se va sin decir nada.
3. Lucho y Carmen dejan de venir. Anselmo no vuelve. El mar empeora. Tus clientes llegan temblando.
4. Te citan otra vez en la torre. Entras a la sala. Un golpe; todo se pone negro. No se ve sangre ni nada más.
5. Película final: la cafetería, llena y funcionando sola. Detrás de la barra hay alguien que parece ser tú, y no lo es. Fin.

### Regla para no abrir huecos

Lo que importa al final se muestra antes dos veces sin explicarlo. La lista de Carmen, los conteos de Beto y los papeles de Vidal acaban clavados en el expediente. Lo que Brandt es se ve en su quietud, en su «café» y en la mancha, mucho antes de que se le abra la cara.

### Lo que esta versión cambia de lo ya hecho

| Antes | Ahora |
|---|---|
| El aditivo causa cáncer | El aditivo engancha |
| Mozo y Beto están desde el primer día | Empiezas solo; vuelven de a uno |
| El enviado aparece una vez | Vidal vuelve y cambia de bando |
| Sabotajes desde temprano | Suaves desde las 3 cafeterías, duros desde que rechazas (8) |
| Se compra la empresa con la mitad del mercado | Hacen falta además 10 cafeterías, el expediente y los desenganchados; compra una cooperativa |
| Brandt es un hombre que acaba en el juzgado | Brandt es un robot; el final es el de arriba |
| La lista de Carmen es de niños que tosen | Es de vecinos enganchados |
| La mancha del mar sigue al mercado | Baja además con cada empresa comprada y desaparece con la cuarta |

### Fases para programarlo

1. **Los textos que contradicen.** [en código] Apertura con quién eres y una sola versión de Anselmo; adicción en vez de cáncer; la lista de Carmen.
2. **Empezar solo y que vuelva la gente.** [en código] Tomás, Beto y Rosa llegan con su escena; Anselmo vuelve como habitual. Y más cosas que arreglar: la puerta, los focos, el polvo.
3. **La cita en la torre** con la elección, y **el camino del contrato** con su final. [en código]
4. **El tramo de 8 a 10:** sabotajes por niveles, expediente, clientes desenganchados, reportaje, cooperativa y requisitos de compra. [en código] El tablero de corcho está junto a Beto.
5. **El laboratorio** y la película del aditivo; las pistas de Brandt en cada torre; Vidal que vuelve. [en código]
6. **El jefe final en dos partes** y el final nuevo. [en código]
7. **El camino en carro** por la ciudad cerrada. [en código]

## En una frase

Compras una barra de café que su dueño vende por miedo, preparas café honesto a mano y vas recuperando la ciudad local a local, mientras Hugo Brandt cambia a las personas por robots para que nadie pruebe, ni cuente, lo que lleva su café.

## Por qué importa ganar **[diseñado]**

Antes el motivo era «el rival hace trampa». Ahora la trampa tiene un plan detrás, y el plan te toca a ti.

**El plan de Brandt se llama Cero Manos.** En sus cafeterías ya no trabaja nadie: preparan robots. Un robot no prueba el café, no pregunta qué lleva el aditivo y no se lo cuenta a nadie. Por eso el café de Brandt es malo, y por eso puede hacer trampa a esa escala. Solo quedan humanos arriba: un gerente general por torre y él.

Para que el plan funcione no puede quedar en la ciudad una sola barra donde alguien prepare a mano, porque quien prueba un café de verdad nota la diferencia. Así que Brandt no compite contigo: te quiere cerrar. Primero una oferta, luego presión, luego sabotaje.

Lo que se juega en cada paso:

| Lo que haces | Lo que significa |
|---|---|
| Sirves un pedido a mano | Alguien más en el barrio sabe a qué sabe el café de verdad |
| Contratas a una persona | Es alguien a quien un robot dejó sin trabajo |
| Abres otra cafetería | Un barrio deja de depender de la cadena |
| Resistes un sabotaje | Te quedas con una prueba de quién lo ordenó |
| Compras una empresa | Sus robots se apagan y su gente vuelve |

Si Brandt gana, nadie en la ciudad vuelve a preparar café con las manos, y entonces ya da igual lo que lleve la taza.

## Los personajes

### Tú **[en código]**
Una persona con una barra de café de especialidad y nada más. No tienes nombre: eres quien juega. Mueles, pesas y sirves a mano, con métodos reales. Por eso tu café es «el bueno», y por eso es lo que lanzas en la torre.

No vives en la cafetería. Tienes un depa sencillo (dormitorio, baño y sala) y un carro viejo: de ahí sales la primera mañana y a él vuelves al cierre.

### Don Anselmo, el dueño anterior **[en código]**
Llevó la barra treinta años. Abre el juego: te la vende barata porque prefiere eso a vendérsela a MegaBrew. Le cortaron los proveedores, le llenaron la puerta de reseñas falsas y una mañana encontró una oferta de compra pegada en la persiana, sin firma. No es cobarde: está cansado. Te deja las llaves, la máquina de palanca y a Beto.

Vuelve como cliente habitual. Es quien explica las cosas nuevas (la primera máquina, la primera sucursal) con una frase, no con un tutorial. En código desde el 2026-12-29: ocho consejos (`SCENES.advice`), uno por tipo de compra, como escena de diálogo; el primero trae la tarjeta que dejó en la caja de herramientas. Todavía no se sienta en el salón a decirlo.

### Beto, logística **[en código]** en la torre, **[diseñado]** en la cocina
Repartía para MegaBrew hasta que los camiones empezaron a conducirse solos. Conoce las rutas, los muelles de carga y los montacargas de todas las torres, porque llevó cajas a todas. Se quedó con la barra cuando Anselmo vendió.

En la cocina es **los ojos que todo lo ven**: sabe qué mueve el rival antes de que llegue, avisa de los sabotajes y trae el producto. Es también quien te cuenta la historia entre pedido y pedido.

En la torre es el giro: aparece en el piso 8 ([más abajo](#beto-en-el-piso-8-en-código)).

### Hugo Brandt, el villano **[en código]**
Fundó Bean Empire Ltd. y, a través de ella, es dueño de las otras tres empresas. Es muy gordo, tiene los ojos rojos de tanto café, lleva años sin dormir y la cafeína lo hace más rápido que tú. Nunca hace él mismo el trabajo sucio: firma.

Su taza es el único café de verdad de cada edificio. Sabe perfectamente lo que vende.

Cada vez que pierde una empresa se escapa y aparece dirigiendo la siguiente con un disfraz peor: primero bigote, luego sombrero, al final nada. Cada vez ha tomado más café, y por eso cada torre es más dura.

Nuevo: Brandt habla. Te llama por teléfono a la barra y habla por la megafonía de la torre.

### Los robots **[en código]**
Brandt los llama «empleados modelo». Llevan traje y corbata porque nadie rediseñó el uniforme cuando se fue la gente. Hacen lo que dice el procedimiento: preparar café malo, echarte del edificio, lanzarte lo que venden.

Tu café los para porque es líquido caliente sobre circuitos, no porque sea mágico. El café tóxico que te lanzan es su propio producto.

En la pelea sustituyen a los corporativos y a seguridad de la versión anterior. Los modelos de traje se rehacen como androides con traje; los guardias, como unidades de seguridad.

### Los gerentes generales **[en código]**
Un humano por torre, en el piso 5. Es el mini jefe: dirige a los robots del piso desde un mando, así que al derribarlo los robots que quedan se apagan. Sustituye al jefe de seguridad. Es directiva, de modo que la burla le alcanza.

### Los habituales **[en código]** (2026-12-30)
Tres o cuatro clientes con nombre que vuelven y hablan mientras preparas:

- **Una barista despedida de MegaBrew.** Entrenó al robot que la sustituyó. Es la primera persona que puedes contratar.
- **La caficultora** de la noticia de Grupo Tueste Negro. Trae el lote especial.
- **Una enfermera del turno de noche.** Es quien nota que los clientes de MegaBrew enferman.
- **Don Anselmo.**

Cada uno tiene tres o cuatro conversaciones cortas a lo largo de la partida, atadas a la cuota de mercado, no al azar.

Cómo quedó (D-048 del GDD, reglas 118 a 125 de [el salón](docs/features/salon/design.md)): la barista despedida es **Rosa**, que ya atendía la barra del salón y ahora conversa; la caficultora es **Ofelia**, que baja con su lote y se queda hasta el cierre; la enfermera es **Inés**, que solo viene en el turno de noche; y **Don Anselmo**, en su mesa. Tres conversaciones cada uno, al 10, 25 y 40 % del mercado, en orden, una vez y como mucho una por día. Se piden hablándoles con E; no saltan solas. Cada una da reputación. Don Lucho y Doña Carmen siguen con sus frases del agua y sus escenas de cada empresa.

## Por qué hay una pelea **[en código]**

Los **accionistas** de cada empresa quieren vender cuando tienes la mitad del mercado: tú pagas y ellos salen antes de que estalle el escándalo. La **directiva**, con Brandt al frente, no entrega el edificio, porque una auditoría del nuevo dueño encontraría lo que esconden. Compraste la empresa; ahora hay que entrar en ella.

Con Cero Manos **[en código]**: el edificio lo defienden los robots, porque a la gente ya la echaron.

## Las cuatro empresas **[en código]**

Cada una tiene su propia trampa. En las cuatro la historia se cuenta igual: tres noticias en la cocina, la entrada de la torre, una nota en cada piso y el final.

| # | Empresa | La trampa | Brandt | Cómo acaba |
|---|---|---|---|---|
| 1 | MegaBrew Corp. | Granos baratos y un aditivo que lo disimula. El aditivo engancha y lo sabían | Director general, sin disfraz | El aditivo sale de los estantes. Brandt escapa por el montacargas por el que subió Beto |
| 2 | Kolossal Kaffee AG | Su café no lleva café: cáscaras, cebada y colorante vendidos como arábica pura | «El nuevo director general», con bigote | Sirven café hecho de café. El bigote se queda en el suelo |
| 3 | Grupo Tueste Negro | Se lleva las cosechas, paga con deudas y tuesta todo negro para tapar el moho | «Don Hugo, el fundador», con sombrero | Las fincas vuelven a los caficultores. Te quedas el sombrero |
| 4 | Bean Empire Ltd. | Era la dueña de las otras tres: una sola firma en todos los papeles | Él mismo. No le queda adónde huir | Beto dejó la furgoneta cruzada en la salida de servicio. Brandt acaba en el juzgado, pidiendo un café |

Cómo encaja Cero Manos en cada trampa **[diseñado]**: los robots son lo que permite que nadie dentro la denuncie. En MegaBrew dosifican el aditivo; en Kolossal mezclan cáscaras sin saber qué es café; en Tueste Negro tuestan todo negro porque así lo dice el programa; en Bean Empire ya no queda ni directiva: las sillas vacías del piso 9 lo cuentan.

Después de la cuarta **[por confirmar]**: el modo sin fin tiene explicación. Brandt está en el juzgado, pero el programa que dirige a los robots sigue abriendo cafeterías solo. Los nombres vuelven con un número (MegaBrew Corp. 2) porque es el programa copiando lo que ya conoce.

## Cómo llega la historia a quien juega

1. **Al empezar, un diálogo.** **[en código]** Don Anselmo te vende la barra ([escena](#escena-de-apertura-en-código)).
2. **En la cocina, antes de comprar.** **[en código]** Al llegar al 10 %, al 25 % y al 40 % del mercado aparece una noticia junto a las monedas, y la última se queda en la tienda, bajo «Comprar». La primera es una queja de un cliente o de una caficultora, la segunda es Brandt hablando, la tercera son los accionistas queriendo vender.
3. **Entre pedidos, diálogos cortos.** **[en código]** en parte: Beto avisa y Brandt llama. Los habituales conversan desde el 2026-12-30, cuando se les habla con E.
4. **En los sabotajes.** **[en código]** Cada uno deja una prueba. Falta darles texto y sello (el expediente).
5. **Al comprar.** **[en código]** La tienda dice que los accionistas venden y que a la directiva no le va a gustar.
6. **En la entrada de la torre.** **[en código]** Un párrafo: qué hace esta empresa, quién está arriba y por qué no te dejan pasar.
7. **Piso a piso.** **[en código]** Una nota por piso, siempre en el mismo orden de departamentos: recepción, ventas, marketing, contabilidad, legal, compras, laboratorio (o tostadora), cumplimiento, directiva, director general. Los primeros pisos insinúan, el 7 lo prueba, el 9 muestra que todos firmaron. Nuevo **[diseñado]**: Brandt habla por megafonía al empezar cada piso, y Beto llega en el 8.
8. **Al ganar.** **[en código]** Qué cambia en las cafeterías de esa empresa y cómo se escapa Brandt.

## Los diálogos **[en código]**

Conversaciones en 2D sobre la cocina, como en las novelas visuales de terror de bajo presupuesto: un retrato fijo, una caja de texto y poco más. Cuestan muy poco: son una imagen y HTML encima del 3D, sin modelos ni animación.

Reglas:

1. Un retrato dibujado por personaje, con dos o tres caras (normal, preocupado, enfadado). El retrato tiembla un poco y parpadea; nada más se mueve.
2. El texto se escribe letra a letra. Un clic lo completa; otro pasa a la línea siguiente. Si la línea tiene grabación se oye, las letras van con la voz y al terminar sigue la otra sola ([el salón](docs/features/salon/design.md), regla 105).
3. Seis líneas como máximo por escena. Si hay que decir más, son dos escenas en dos momentos. La única excepción es la apertura, que es una conversación entera en la puerta. Cada línea responde a la anterior: nada de frases sueltas.
4. Como mucho una respuesta a elegir por escena, entre dos o tres. La respuesta cambia el tono de la contestación, no los números, salvo donde este documento diga otra cosa.
5. Las estaciones siguen ganando mientras se habla, y el pedido en mano no cuenta ese tiempo contra la propina. Toda escena se puede saltar y se puede releer en la tienda, en la fila «La historia».
6. Los retratos son inquietantes a propósito: mucha sombra, ojos demasiado abiertos, colores apagados. El de Brandt es el único con color vivo: el rojo de los ojos.
7. Los textos van en `story.js` (`SCENES`) y se traducen como los demás. Los dibuja `kitchen/idle/dialogue.js`; los retratos son SVG en `kitchen/idle/portraits.js`.
8. Enter, espacio o un clic avanzan; 1, 2 y 3 eligen respuesta; Esc salta la escena. Dentro de una película el ratón sigue siendo del juego y no se ve ningún puntero: Espacio, P y Esc pausan, S salta la conversación, y el puntero vuelve solo para elegir una respuesta. Saltar una escena con respuestas elige la de callar.

Dónde hay diálogos:

| Momento | Quién habla | Para qué |
|---|---|---|
| Partida nueva **[en código]** | Don Anselmo | Por qué vende; la caja de herramientas y el tablero de luz |
| Tras cada noticia 2 **[en código]** | Brandt, por teléfono | Oferta, luego amenaza |
| Primera compra de cada tipo **[en código]** | Don Anselmo, como cliente | Explicar en una frase |
| Antes de un sabotaje **[en código]** | Beto | Avisar: qué viene y cuánto falta |
| Hitos de cuota **[en código]** | Un habitual | Dar cara a la trampa de esa empresa: una escena por empresa al 18 % del mercado (`RIVAL.face`, `SCENES.faces`) |
| Piso 8 de la torre **[en código]** | Beto | El giro |
| Piso 10 de la torre **[en código]** | Brandt | Una frase antes de embestir |

### Escena de apertura **[en código]**

En la puerta de la cafetería, al final de la película de llegada. Retrato de Don Anselmo. No avisa de las llamadas: son parte de la sorpresa. Tampoco presenta a Beto: llega después y dice él mismo cómo llamarlo.

> **Anselmo:** Así que tú eres quien va a comprar la cafetería. Yo soy Anselmo, y disculpa el desorden, pero hace dos años que nadie abre esta puerta.
>
> **Anselmo:** Durante treinta años la abrí yo todas las mañanas, y la gente que venía por un café siempre se terminaba quedando por el mar.
>
> **Anselmo:** Todo cambió cuando llegó la cadena y puso un quiosco en cada esquina, a mitad de precio y sin nadie atendiendo. Ahí mis mesas empezaron a quedarse vacías.
>
> **Anselmo:** Aguanté todo lo que pude, hasta que mis proveedores dejaron de contestarme el teléfono sin decirme por qué. Y sin café, no hay cafetería que aguante.
>
> *(Saca del bolsillo un sobre con el sello de MegaBrew Corp. que nunca abrió, y le da vueltas entre las manos mientras habla.)*
>
> **Anselmo:** Nunca lo abrí porque ya sé lo que quieren, que es comprarme la cafetería para cerrarla. Por eso prefiero vendérsela a alguien que perdió su trabajo por una de esas máquinas.
>
> **Anselmo:** No te voy a mentir, le falta bastante trabajo. La luz se fue el invierno en que cerré y el tablero está al fondo, en el cuarto de logística, así que yo empezaría por ahí.
>
> *(Te entrega una caja de herramientas roja y abollada, que pesa bastante más de lo que parece.)*
>
> **Anselmo:** Con esas herramientas arreglé este lugar durante treinta años, así que te van a servir. Cuando tengas luz, quita las tablas de la ventana y dale una buena limpiada, que el barrio se va a dar cuenta.
>
> **Anselmo:** La gente que trabajaba conmigo tuvo que buscarse la vida en otro lado, y no la culpo. Pero los conozco, y cuando vean las luces prendidas más de uno va a querer volver.
>
> **Anselmo:** Bueno, eso es todo. La llave está en la puerta y la cafetería ya es tuya, así que cuídamela mucho.

Anselmo se va caminando por la calle. Tú quedas afuera, frente a la puerta. No hay pedidos hasta que haya luz, la ventana del frente esté libre y el primer cliente haya pedido.

### Las llamadas de Brandt **[en código]**

Suena el teléfono de la barra tras la segunda noticia de cada empresa, durante 30 segundos (`PHONE`). Se contesta con P o con su botón junto a las monedas. Por teléfono a Brandt no se le ve: el retrato es una sombra con los ojos rojos y, cuando se hace pasar por otro, el bigote o el sombrero. Si descuelgas:

1. **MegaBrew:** una oferta amable por la barra. Di lo que digas, cuelga él.
2. **Kolossal Kaffee:** se presenta como otra persona. Tiene la misma voz.
3. **Tueste Negro:** ya no ofrece nada. Enumera lo que sabe de ti.
4. **Bean Empire:** no habla. Se le oye beber.

Responder que no adelanta el siguiente sabotaje. Callar o no descolgar lo retrasa; nadie te lo avisa antes. Es la única elección de diálogo que toca un número.

Lo respondido ya se guarda (1 plantarle cara, 2 callar, −1 no descolgar) y cuenta solo la primera vez. Todavía no cambia nada: lo leerán los sabotajes cuando existan.

## El mundo alrededor

### El barrio y el mapa **[en código]**

Una pantalla 2D con la ciudad por barrios. Tus cafeterías son puntos con luz cálida y el nombre de quien las lleva; las del rival, puntos blancos y fríos, sin nombre. Al crecer tu cuota, los barrios cambian de color. Es la misma cuota de mercado de ahora, dibujada.

Desde el mapa se ve qué local está bajo sabotaje y cuánto rinde cada uno.

En código (2026-12-26), en [El mapa de la ciudad](docs/features/city/design.md): ocho distritos, tecla M. Cada cafetería toma el nombre de su distrito y su encargada tiene nombre propio. Los distritos son un dibujo fijo y se abren en orden.

### Las cafeterías que dejas siguen abiertas **[en código]**

Desde el 2026-12-30 (D-051 del GDD) todas son **sucursales de Black Coffe Brew**, la compañía del jugador: la que dejas al irte a abrir la próxima, y las cafeterías cerradas por el rival que compras y reabres con tu nombre. Solo cambian los nombres en pantalla.

Antes abrir una cafetería nueva lo borraba todo menos las estrellas. Ahora:

1. La cafetería que dejas no cierra. Se queda con su personal y con una persona al mando, la **encargada**, que eliges entre los contratados.
2. Sigue pagando una **renta**: una parte de lo que ganaba por segundo cuando te fuiste. La renta se suma a tus ingresos en la cafetería nueva.
3. El personal no se despide: se queda trabajando en ese local. En el nuevo contratas gente nueva.
4. Las estrellas siguen como están: son la fama que te llevas.
5. Un local sin encargada paga la mitad.
6. Un sabotaje puede parar la renta de un local hasta que lo atiendes; nunca lo cierra ni te lo quita.

Números de partida **[por confirmar]**, todos por simular antes de tocarlos (la decisión D-009 del GDD ya avisó de que valores fuertes rompen el ritmo):

| Nombre | Valor | Nota |
|---|---|---|
| Renta de un local | 5 % de sus ingresos por segundo al dejarlo | Se nota en la cafetería siguiente, se vuelve pequeña después |
| Sin encargada | la mitad | |
| Personas que se quedan | todas | Cuentan para la salud en la torre |

En código (2026-12-26), con sus reglas en [Nueva cafetería](docs/features/new-cafe/design.md). Lo que se aparta de lo escrito: la renta es **1 %**, no 5 % (con 5 % el simulador compraba la primera empresa una hora antes); la encargada no se elige, es una de las contratadas, y a un local sin nadie le mandas a una persona de tu equipo; el sabotaje para la renta de todos los locales a la vez y se corta mandando a Beto, gratis.

### Las cinco cafeteras **[en código]**

La máquina principal de la barra tiene cinco modelos. Cada uno prepara más rápido y perdona más errores. Son máquinas que existen: nada de magia.

| # | Máquina | Qué hace mejor | Se desbloquea |
|---|---|---|---|
| 1 | Palanca manual | La de Don Anselmo. Lenta y exigente | Al empezar |
| 2 | Semiautomática de un grupo | Extrae sola; menos espera por pedido | Reputación 2, hacia la 3.ª cafetería |
| 3 | Dos grupos y doble caldera | Dos pedidos a la vez; el vapor no espera | Reputación 4, hacia la 6.ª cafetería |
| 4 | Multicaldera con control de temperatura | La propina completa admite un error | Reputación 7, hacia la 10.ª cafetería |
| 5 | Máquina de competición, con perfil de presión | La más rápida; el pedido a mano paga más | Reputación 10, tras comprar la primera empresa |

Reglas:

1. Se compran con monedas y en orden. El desbloqueo lo da la reputación, no el dinero.
2. Cada máquina tiene tres mejoras propias (por ejemplo: molino acoplado, segunda lanza de vapor, precalentado). Cada mejora quita tiempo de preparación.
3. La máquina se ve en la barra y cambia el modelo 3D. **[en código]** (`models/src/machines.sculta`, `kitchen/idle/machines.js`): está sobre el murete, del lado de la cocina, y echa vapor con la cafetería abierta.
4. **Al mudarte [en código]** (decidido el 2026-12-29, D-036 del GDD): la máquina va contigo, con sus accesorios. La cafetería nueva trae algo más: desde la segunda tiene un **segundo piso** que solo abre con una máquina a la altura (semiautomática en las cafeterías 2 a 4, dos grupos en la 5 a 7, multicaldera en la 8 a 10, competición desde la 11). Abierto, las estaciones ganan un 20 % más y entra un ticket más en la cola; cerrado no quita nada. Es economía y tienda: el edificio no cambia.
5. Los números (cuánto acelera cada modelo, cuánto cuesta) salen del simulador. Las reputaciones de la tabla son un punto de partida.
6. El árbol de mejoras ya tiene una rama de máquinas (molino, calderas, tostadora). Las cinco cafeteras conviven con ella **[en código]** (decidido el 2026-12-29): la rama sube lo que ganan las estaciones y las cafeteras mejoran el pedido a mano.

En código (2026-12-26), con números del simulador en [Reputación y cafeteras](docs/features/reputation/design.md). Lo que se aparta de la tabla: las máquinas no cambian los pasos de la cocina, así que «más rápido» es hoy más margen para la propina, pedidos que pagan más y un error perdonado; los tres accesorios son los mismos en los cinco modelos; el modelo 3D de la barra no cambia todavía. Al mudarte se aplica la regla 4 tal como está escrita, y las cafeteras conviven con el árbol (las dos cosas siguen por confirmar).

### Reputación **[en código]**

Es la experiencia del juego: un número que solo sube y nunca se gasta.

- Sube con: pedidos servidos a mano (más si llevan propina completa), cafeterías abiertas, sabotajes resistidos, pisos de torre despejados y conversaciones de habituales completadas.
- Desbloquea: las cafeteras, las mejoras de logística y los clientes difíciles.
- No se pierde al abrir cafetería nueva.
- Se muestra como un nivel con su barra, junto a las estrellas.

No sube con las estaciones automáticas. La reputación se gana con las manos (principio 1 del GDD).

En código (2026-12-26): sube con pedidos, cafeterías nuevas, sabotajes respondidos y pisos de torre; abre cafeteras y logística; se muestra bajo las monedas. Falta lo que depende de pasos posteriores: los habituales y los clientes difíciles.

### Logística: lo que hace Beto **[en código]**

No hay inventario que gestionar: el juego sigue siendo entrar, preparar y pasar al siguiente. La logística es un panel de Beto con tres líneas de mejora, cinco niveles cada una, compradas con monedas y desbloqueadas por reputación.

| Línea | Qué mejora | En la historia |
|---|---|---|
| **Rutas** | Las estaciones terminan su ciclo antes; la renta de los locales viejos sube | La furgoneta, luego dos, luego un almacén |
| **Almacén** | Un corte de suministro tarda más en notarse y dura menos | Tener producto guardado |
| **Ojos** | Los sabotajes se avisan con más tiempo; los clientes infiltrados se marcan | Los contactos de Beto en los muelles |

La logística es de la cadena, no de un local: **no se pierde al abrir cafetería nueva [en código]** (confirmado el 2026-12-29). Es lo que hace que crecer en locales tenga sentido.

En código (2026-12-25), con sus números en [Sabotajes y logística](docs/features/sabotage/design.md): las tres líneas se compran con monedas y se conservan al abrir cafetería nueva (así está programado; sigue por confirmar). Rutas da +10 % a las estaciones por nivel; Almacén acorta cortes y apagones; Ojos alarga el aviso. Cada nivel pide ya una reputación (0, 1, 3, 5, 8). Aún no: la renta de los locales viejos y la marca de los infiltrados, que dependen de pasos posteriores.

### Sabotajes **[en código]**

Empiezan con la primera noticia de cada empresa (10 % del mercado) y son más frecuentes cuanto más te acercas a la mitad. Resuelven lo que faltaba: hasta ahora el rival no te quitaba nada.

| Sabotaje | Qué pasa | Cómo se responde |
|---|---|---|
| **Reseñas falsas** | Las propinas caen a cero un rato | Servir tres pedidos con propina completa las tapa |
| **Corte de suministro** | Las estaciones de un método se paran | Beto busca otra ruta: pagar, o esperar según el nivel de Almacén |
| **Apagón** | Se apaga la máquina y las estaciones eléctricas | Preparar a fuego: moka, café de vaquero, turco, percoladora, cuccumella. Pagan el doble mientras dure |
| **Cliente infiltrado** | Un robot con ropa de calle pide café para copiar la receta | Reconocerlo y negarle el pedido ([más abajo](#clientes-más-difíciles-en-código)) |
| **Inspector comprado** | Una multa | Enseñar una prueba guardada la anula |
| **Guerra de precios** | El rival abre cafeterías más rápido un rato | Comprar una cafetería cerrada (una sucursal más) o servir el especial del día lo corta |

Reglas:

1. Beto avisa antes con un diálogo, con más margen según su nivel de Ojos. *Hoy:* el diálogo sale la primera vez de cada tipo; después avisa en una línea junto a las monedas, para no cortar el ritmo.
2. Un sabotaje sin responder cuesta algo temporal. Nunca se pierde nada para siempre.
3. No hay sabotajes mientras no estás (principio 4 del GDD: irse está bien). El rival actúa cuando puedes contestar.
4. Cada sabotaje resistido deja una **prueba** y da reputación. Deja la prueba y da reputación.
5. Cada empresa tiene su sabotaje preferido, ligado a su trampa: MegaBrew corta suministros, Kolossal envía infiltrados, Tueste Negro compra inspectores, Bean Empire los usa todos.

En código están los seis: el infiltrado llegó con los [clientes más difíciles](docs/features/guests/design.md) (2026-12-26). Se responde con la tecla K donde hay que elegir (pagar a Beto, enseñar una prueba). Reglas exactas y números en [Sabotajes y logística](docs/features/sabotage/design.md).

### El expediente **[por confirmar]**

Un tablero de corcho en la pared de la cocina. Ahí se clavan las pruebas de los sabotajes y las notas de los pisos de la torre, unidas con hilo. Sirve para dos cosas:

- Releer la historia que se pasó sin leer en plena pelea (riesgo ya apuntado en el GDD).
- Dar ventaja: cada cinco pruebas de una empresa rebajan su precio de compra o dan una ventaja de torre al entrar.

### Clientes más difíciles **[en código]**

Preparar sigue igual de sencillo. Lo que sube es la cola. Cambia la decisión D-018 del GDD, que dejaba a los clientes como imagen.

Con la reputación y el número de cafeterías aparecen:

1. **Paciencia.** El cliente se va sin pagar si esperas demasiado. El margen se acorta con cada cafetería, con un mínimo.
2. **Cola más larga.** De tres a cinco.
3. **Pedidos con condición.** «Doble», «para llevar», «sin prisa pero perfecto». Una condición por pedido como mucho.
4. **El crítico.** De vez en cuando. Un pedido perfecto da mucha reputación; uno malo, nada.
5. **El infiltrado.** Un robot del rival. Se le reconoce por señales fijas: no parpadea, pide en mililitros exactos, no le sale vaho en la cola de invierno, paga con el importe justo antes de saber el precio. Se le mira con una tecla antes de coger su ticket. Negarle el pedido da una prueba; servirle acelera al rival un rato; echar a un cliente de verdad cuesta reputación.

El infiltrado es el punto donde la cocina se parece a la torre: empiezas a desconfiar de quién tienes delante.

En código (2026-12-26), con reglas y números en [Clientes más difíciles](docs/features/guests/design.md). Se mira con V y se echa con N. Tres señales (parpadeo, cómo pide, cómo paga): dos raras, no es una persona. Lo que se aparta: no hay vaho de invierno; las señales salen en una tarjeta, no en el modelo 3D; las condiciones cambian margen y pago, no la receta. Nadie lo ha jugado: los números son de partida.

## La torre

### Un edificio donde ya no trabaja nadie **[en código]** en parte

En código (2026-12-25): los robots esperan apagados y despiertan, la megafonía con Brandt en cada piso y la voz grabada una vez por piso. Desde el 2026-12-28 también: los rastros de la gente, la luz de emergencia desde el piso 4, los sonidos de fondo y el escaparate de los pisos 1 a 3. Desde el 2026-12-29 también los robots sentados en los escritorios (se levantan al despertar) y los que no se encienden nunca (se caen de la silla al pasar cerca).

En la torre las frases no detienen la pelea: salen abajo, con un retrato pequeño, mientras se juega.

La torre deja de ser una oficina con gente hostil y pasa a ser un sitio abandonado que sigue encendido.

- **Los rastros de la gente.** Tazas con moho, chaquetas en las sillas, fotos familiares, cartas de despido sin abrir, plantas muertas. Cuanto más arriba, más tiempo hace que se fueron.
- **Los robots esperan quietos.** Sentados en los escritorios, a oscuras, con las manos sobre el teclado. Se encienden cuando pasas: primero los ojos, luego se levantan. Algunos no se encienden nunca, y no se sabe cuáles. *Hoy:* esperan de pie, con el visor apagado; despiertan uno tras otro en los primeros segundos, o al instante si te acercas o les cae café.
- **Luz de emergencia.** A partir del piso 4 el edificio funciona con el generador. La lámpara de tu cabeza es casi lo único que ilumina.
- **El sonido.** Zumbido de servidores, una impresora que sigue imprimiendo, pasos metálicos en el piso de arriba, el ascensor que se mueve solo.
- **La megafonía.** Una voz grabada lee avisos de empresa («Recuerde: sonreír es obligatorio en horario de atención»). Entre aviso y aviso habla Brandt, cada piso más nervioso.
- **Abajo es un escaparate, arriba una ruina.** Los pisos 1 a 3 están limpios, para las visitas. Del 4 al 9 nadie ha limpiado desde que echaron a la gente.

Lo que ya hay (paneles muertos, niebla, lluvia, alarma roja desde el piso 5) sirve tal cual; cambia quién está dentro y lo que se oye.

### Los enemigos **[en código]**

| Antes | Ahora | Qué cambia |
|---|---|---|
| Corporativos que pegan de cerca | Robots de oficina | Chispean al mojarse; el chorro los frena porque los cortocircuita |
| Corporativos que lanzan tazas | Robots de barra | Lanzan lo que preparan: café tóxico |
| Chicos de las sillas | Robots de mantenimiento | Levantan muebles porque es su trabajo |
| Seguridad | Unidades de seguridad | Sin cambios de regla |
| Jefe de seguridad, piso 5 | **Gerente general, humano** | Controla a los robots del piso con un mando; al caer, se apagan |
| Director general, piso 10 | **Hugo Brandt, humano** | Sin cambios de regla; ahora habla |

Las reglas y los números de la pelea no cambian con esto: cambian los modelos, los sonidos y los textos. Dos excepciones, por el gerente general: tiene 350 de salud (el jefe de seguridad tenía 700) porque no pelea, se aleja y cada 8 segundos pulsa el mando, con lo que los robots corren 2.5 segundos; y el guardia del piso 5 vuelve a ser uno normal.

Los robots de barra y los de mantenimiento usan todavía el mismo modelo que los de oficina (los de barra, con traje gris).

### Beto en el piso 8 **[en código]**

El piso 8 (cumplimiento) es donde todo se tuerce. Al entrar, Brandt corta la luz por megafonía. Los robots se encienden todos a la vez, con los ojos en rojo, y son más de los que el piso puede tener. No se puede ganar: la salud baja hasta quedar casi a cero.

Tampoco se puede perder: Beto llega cuando te queda un cuarto de la salud, o a los 22 segundos. Los robots que sobraban se apagan, los demás quedan tumbados unos segundos, vuelve parte de la luz y recuperas salud.

Entonces se abre el montacargas del lado. Es Beto, con el carro de reparto.

> **Beto:** Veinte años subiendo cajas a este edificio. El montacargas llega hasta el ocho.
>
> **Beto:** De aquí para arriba nunca entregué nada. Vamos a ver qué hay.

Desde ahí sube contigo los pisos 8, 9 y 10:

1. Su carro rellena el tanque y cura cuando estás cerca. Beto se queda con el carro y solo te alcanza cuando te alejas: hay que volver a él.
2. Cada cierto tiempo lanza un saco de café que tumba a los robots que alcanza.
3. Avisa de las embestidas con una voz («¡a tu izquierda!»).
4. No tiene salud y no puede caer: no es una misión de escolta.
5. En la primera torre es una sorpresa. En las siguientes ya se le espera en el 8, y Brandt intenta impedirlo cada vez de una forma distinta (el montacargas bloqueado, el muelle cerrado), sin conseguirlo.

Esto da sentido a dos finales que ya estaban escritos: en la primera torre Brandt escapa por el montacargas que Beto dejó abierto; en la cuarta no puede, porque Beto dejó la furgoneta cruzada en la salida.

Un detalle para el final: el carro de Beto lleva desde el principio una caja con la etiqueta «piso 10». Es el café de Brandt, el único de verdad del edificio. Beto se lo estuvo entregando veinte años. Lo dice él mismo al llegar al piso 10.

La emboscada pasa una sola vez por partida: queda guardada. En las torres siguientes Beto sube solo a los pocos segundos de empezar el piso 8, con una frase distinta en cada torre. Antes, Brandt ordena por megafonía cerrarle el paso (montacargas, muelle, escalera de servicio: `TOWER.block`) **[en código]**; es solo voz, no cambia la pelea.

## Ideas para elegir **[por confirmar]**

Las que no dicen **[en código]** no están decididas. Están ordenadas de más barata a más cara.

1. **La prueba del vaso.** **[en código]** Un cliente trae un café del rival y pide el mismo método. Sirves el tuyo al lado. Paga doble y da reputación.
2. **El lote de la caficultora.** **[en código]** Beto trae de vez en cuando un saco excepcional: los próximos pedidos pagan mucho más. Es el premio raro que hace mirar la pantalla.
3. **Contestar que sí.** **[en código]** (en las dos llamadas que traen oferta: MegaBrew y Kolossal Kaffee). En la llamada de Brandt se puede aceptar la oferta. Pantalla de final falso: «Ahora sirves café sin café». Un botón devuelve a antes de la llamada. Es un chiste y un logro.
4. **Robots reciclados.** **[en código]** Los robots de una torre ganada cargan cajas para Beto y suben un nivel de Rutas. Nunca preparan café: esa es la regla del juego entero.
5. **La radio de la cocina.** **[en código]** (las palabras siguen leyéndose junto a las monedas, con «En la radio:» delante; cada empresa tiene sus tres anuncios). Las noticias dejan de ser un texto junto a las monedas y salen de una radio en la encimera, entre anuncios de MegaBrew cada vez más desesperados.
6. **Duelo de catación.** **[en código]**, con el nombre de «cata a ciegas»: no es obligatoria para comprar, solo baja el precio. Antes de poder comprar una empresa, una cata a ciegas en directo: tu taza contra la de un robot. Tres pedidos seguidos sin error. Ganar baja el precio de compra.
7. **El turno de noche.** **[en código]** (2026-12-30, D-049: una cuarta parte del día, la «madrugada», que se pide en el cierre de caja; reglas 22 a 29 de [el día](docs/features/day/design.md)). Con la mejora «turno de noche», la cocina se puede jugar a oscuras: menos clientes, más raros, más infiltrados, más reputación.

De dónde salen: clientes con historia que hablan mientras preparas (Coffee Talk, VA-11 Hall-A); mirar a quien tienes delante antes de dejarle pasar (Papers, Please y los juegos de terror de visitantes); un premio raro que aparece de vez en cuando (Cookie Clicker); encargados que mantienen lo que dejas atrás (AdVenture Capitalist, Idle Miner Tycoon); un aliado que se une a mitad de la subida y un tablero que cuenta la historia que se ganó (Hades).

## Las decisiones **[en código]**

Hasta aquí solo se elegía una vez: firmar o no el contrato. Ahora hay dos decisiones antes, más pequeñas, y las dos se notan. Reglas y números en [El día](docs/features/day/design.md).

- **La respuesta al enviado.** Vidal se sienta, hace su oferta y espera. «Este café no se vende»: las dos mesas de la pared lo oyen, y los sabotajes llegan antes. «Lo voy a pensar»: deja una tarjeta bajo la azucarera y por un tiempo nadie molesta. No cambia lo que pasa después en la torre.
- **Los granos baratos.** Con cuatro cafeterías llega un camión que Beto no conoce: cuarenta sacos a mitad de precio, sin finca en la etiqueta. Beto los pone donde le digan, pero esos no los cuenta. Si se aceptan, la cafetería gana más y sus tazas dejan de significar algo. Unos pedidos después Doña Carmen deja la suya a medias: «Lo raro es que todavía no la terminaba y ya estaba pensando en pedirte otra». Conoce esa sensación; tiene un cuaderno lleno. No acusa: pregunta si lo sabes.

Lo que no puede pasar: que aceptar los sacos cierre el camino bueno. Se pueden tirar siempre.

**La cata, en directo.** Brandt acepta porque cree que no puede perder: «Las mías salen siempre iguales, en cualquier cafetería y a cualquier hora. ¿Puede usted decir lo mismo de las suyas?». Es la misma idea del final, dicha antes y por él.

## El tono

La cocina es seria con el café; la historia es una sátira que da un poco de miedo. El puente son las noticias y los diálogos: empiezan creíbles (una clienta enferma, un hombre cansado que vende) y se vuelven absurdos poco a poco (un director «que se parece mucho a Hugo Brandt con bigote»), de modo que una pelea a tazazos contra un hombre hipercafeinado ya no sale de la nada. Reglas para escribir textos nuevos:

- Los diálogos suenan como una persona normal que cuenta algo. El modelo son las cuatro frases del camino: «Ya llevo dos años sin trabajar, desde que cambiaron a los humanos por máquinas. Trabajé en la mitad de estas cafeterías, y hoy yacen cerradas. Y las reemplazan por un café genérico de franquicia. Aún queda una cafetería auténtica junto al mar. Vieja, pero funciona.» Es decir: frases completas, de unas catorce palabras, que dicen un hecho y lo enlazan con el siguiente («desde que», «hasta que», «así que», «aunque», «pero»). Una línea son una, dos o tres de esas frases.
- Lo que no va: trozos sueltos («Cerrados, todos.»), pausas con puntos suspensivos, muletillas de adorno («pues», «¿ah?», «¿no?») y preguntas que uno mismo se contesta. Hasta el 2027-01-01 se pedía justo eso, y se sentía estático. Tampoco oraciones largas que encadenan tres o más ideas con «y… y… porque…»: si al decirla te quedas sin aire, son dos frases. Lo que se grita en plena pelea («¡A tu izquierda!») sí va suelto.
- Cada uno habla a su manera: Don Anselmo, cálido, cuenta las cosas con calma; Beto, literal y práctico; Rosa, directa; Don Lucho, con sorna de pescador; Doña Carmen, exacta, de maestra; Inés, cansada y amable; Ofelia, tranquila, del valle; Tomás, joven; Vidal, educado y luego asustado. Brandt es la excepción: educado, parejo y sin una sola muletilla, siempre de usted, porque no es una persona.
- El español es el de acá, peruano sin exagerar (plata, carro, botar); el portugués es el hablado en Brasil; el inglés usa contracciones y no es estadounidense. En `story.js` el apóstrofo es ’ y no ', porque la prueba de idiomas lee las comillas.
- El humor está en lo que se dice, no en chistes añadidos.
- Los secretos no se dicen a la cara. Antes de que la historia los revele (el expediente, el reportaje, el laboratorio, la última torre), los personajes solo dan detalles que se pueden ver y el malestar que dejan: manos que tiemblan, una cola antes de abrir, un hombre que nunca toma el café de su propia empresa, una cuenta de sacos que no cuadra. Quien juega une los puntos. Las escenas que revelan lo hacen con pruebas y con lo que el personaje vio, y no explican más de lo que esa escena necesita.
- Lo que se lee en plena acción sigue corto: la megafonía y Beto en la torre, y el comentario suelto de un cliente.
- Lo que la empresa hace mal es siempre una trampa con el café: lo que lleva, de dónde sale o a quién se le quita.
- Nunca se bromea con los enfermos, con los caficultores ni con la gente despedida; la burla es para Brandt y su directiva.
- Tu café nunca es mágico. Gana porque es café de verdad, y porque está caliente.
- Los robots no son malos: hacen lo que se les programó. No hablan, no suplican y no hacen gracia. El miedo viene de que no hay nadie dentro.
- Ningún robot prepara café para ti, nunca, ni reciclado.

## Lo que hay que cambiar en lo ya escrito

Cuando se programe esta versión, estos textos y documentos se quedan viejos:

- `story.js`: faltan la nota del piso 5 sobre el gerente general y los textos de sabotajes y de los diálogos que quedan. Las entradas de torre, la megafonía y Beto ya están (2026-12-25).
- [Nueva cafetería](docs/features/new-cafe/design.md) y [Personal y sucursales](docs/features/chain/design.md): el personal ya no se pierde; aparece la renta.
- [Vida de la cafetería](docs/features/cafe-life/design.md): los clientes dejan de ser solo imagen.
- [GDD](docs/GDD.md): decisiones nuevas para Cero Manos, los diálogos, las cafeteras, la logística, los sabotajes y la renta; D-015 y D-018 quedan reemplazadas en parte.
- Modelos: `ceo` no cambia (Brandt es humano); en la segunda y la tercera torre lleva el bigote y el sombrero en 3D. Los robots de barra (los que lanzan) y los de mantenimiento (los de las sillas) tienen traje propio (`tower/people.js`). Los retratos 2D siguen siendo provisionales.

## Orden propuesto

Cada paso se puede jugar solo y deja el juego mejor que antes.

1. **Diálogos y apertura.** **Hecho (2026-12-25).** El sistema de retratos, la escena de Don Anselmo y las llamadas de Brandt. Faltan los retratos de los habituales, que llegan con sus escenas.
2. **Robots y Beto en la torre.** **Hecho (2026-12-25).** Textos, megafonía, modelos, gerente general en el piso 5 y el giro del piso 8. Queda del diseño lo que se lista en [La torre](#la-torre).
3. **Sabotajes y logística.** **Hecho (2026-12-25)**, sin el expediente (por confirmar) y sin el infiltrado (paso 6).
4. **Reputación y las cinco cafeteras.** **Hecho (2026-12-26).** Falta el modelo 3D de cada máquina.
5. **Las cafeterías que dejas siguen abiertas.** **Hecho (2026-12-26)**, con simulador. Los locales tienen nombre y barrio desde el paso 7.
6. **Clientes más difíciles e infiltrados.** **Hecho (2026-12-26).** Sin jugar por una persona.
7. **El mapa del barrio** y lo que se elija de la lista de ideas. **Hecho el mapa (2026-12-26).** De la lista de ideas no se ha elegido ninguna: sigue por confirmar.

## Decisiones por confirmar

1. ~~¿Al mudarte se queda el desbloqueo de la cafetera y se vuelve a comprar a mitad de precio, o se va contigo entera?~~ **Decidido (2026-12-29):** va contigo, y la cafetería nueva trae un segundo piso que pide una máquina mejor.
2. ~~¿La logística de Beto se conserva al abrir cafetería nueva?~~ **Decidido:** sí.
3. ~~¿Las cinco cafeteras sustituyen a la rama de máquinas del árbol de mejoras, o conviven?~~ **Decidido (2026-12-29):** conviven.
4. ~~¿Los nombres Don Anselmo y Beto se quedan?~~ **Decidido:** se quedan.
5. ~~¿El cliente que se cansa se va sin pagar, o solo se pierde la propina como ahora?~~ **Decidido (2026-12-29):** se va sin pagar y nada más; al cierre del turno cuenta como queja y baja la reputación («Quejas y reclamos»).
6. ~~¿El modo sin fin se explica con el programa que sigue solo?~~ **Decidido (2026-12-29):** sí. Al comprar la cuarta empresa, Beto llega con una factura de una empresa nueva: en la silla de Brandt ya no hay nadie, pero el programa nunca se apagó y sigue fundando empresas solo.
7. ~~¿Cuáles de las siete ideas para elegir entran?~~ **Decidido (2026-12-29):** el lote de la caficultora, contestar que sí, los robots reciclados y la radio de la cocina (además de la prueba del vaso y la cata, que ya estaban). El turno de noche quedó fuera ese día y **entra el 2026-12-30**.

## Lo que falta

Los siete pasos del [orden propuesto](#orden-propuesto) están en código (2026-12-26). Queda:

- **Probarlo una persona.** Los números de sabotajes, clientes y reputación son de partida; solo la renta y las cafeteras pasaron por el simulador, con un jugador que no falla.
- **Por decidir:** del expediente, dos usos del diseño viejo que no están en código: releer en el tablero la historia que se pasó sin leer, y que cada cinco pruebas rebajen el precio o den ventaja en la torre. Los habituales y el turno de noche están decididos y en código (2026-12-30). Las [decisiones por confirmar](#decisiones-por-confirmar) están todas cerradas.
- **Diseñado y sin programar:** nada de la lista anterior (programado el 2026-12-29). Queda a medias: los consejos de Don Anselmo salen como escena, no dichos desde su mesa; los retratos 2D son provisionales. (El segundo piso ya se ve y recibe clientes: D-041.)
- Nadie ha jugado la torre ni leído la historia jugando (riesgos ya apuntados en el GDD).

## La tercera tanda (2026-12-26): la cafetería entera

Lo que pidió el dueño, tal como manda a partir de aquí. Hecho por fases; el estado de cada una está al final de esta sección.

**Un solo estilo.** Todo el juego se ve como la cocina: mismos materiales, misma luz horneada, mismo cuidado. Nada de dos estilos. Si pesa más, se asume. Los modelos nuevos se hacen en Blender (`tools/blender/`), con los materiales de `kitchen.glb`.

**El salón.** Fuera de la cocina hay una cafetería de verdad: una barra en el medio donde sentarse, mesas de dos pegadas a la pared, mesas de cuatro en el medio y una zona grande para seis: dos sillones cara a cara con una mesa baja y larga en medio. El jugador se puede sentar en sillas y sillones con E. Los clientes entran por la puerta principal, se sientan y piden. La cocina se ve a medias: la separa una barra divisoria grande y una media puerta de vaivén. Los clientes no entran a la cocina. Los NPCs que estaban parados en la cocina sin hacer nada se quitan.

**Pedidos.** El cliente se sienta, pide, y el pedido llega a la cocina. La cantidad de pedidos va medida, porque preparar lleva tiempo.

**Televisor.** En el salón. Pone cosas al azar y de pronto un anuncio del dueño de la competencia. Algunos clientes comentan sobre esa marca que está causando problemas.

**Una ventana cerrada.** Está en el salón; su interacción llega después.

**El lugar.** Inspirado en una cafetería del malecón de Miraflores, en Lima: encima del barranco, con vista a la playa, la Costa Verde y la arena. Con calidad. El jugador no se puede caer; puede explorar un poco alrededor, algo puntual.

**Preparar más corto.** Como mucho cuatro pasos por café, cinco ya es el límite. El utensilio que toca coger parpadea con un borde blanco.

**Un comienzo menos brusco.** Una cinemática: la cámara apunta a la cafetería, se acerca, hay un cartel de «en venta». Llega nuestro personaje y la compra. Nos recibe Don Anselmo y lo cuenta poco a poco: cada vez vino menos gente, la competencia ganaba, el COVID fue fuerte, «te vendo todo y te dejo todos mis sueños». Nombra a la empresa.

**El almacén y Beto.** Hay un almacén con sacos de café. Ahí está Beto, con aspecto descuidado. Que el jugador piense que es alguien sin importancia: **eso no se dice ni se escribe en el juego.** Saluda: está ahí para ayudar.

**El mozo.** Uno se queda desde el principio y ayuda. Después se contratan más mozos, más baristas y máquinas que hacen el café solas.

**De la bancarrota a la vida.** Al principio la cafetería está descuidada, sucia, casi abandonada. Con el juego se limpia y se llena de empleados y de clientes; la reputación sube.

**El enviado.** Con tres cafeterías (contando la primera) llega un enviado del jefe rival. Cinemática: la cámara apunta a la puerta, lo sigue, se sienta y pide hablar con el jefe. Nos amenaza: o lo dejamos o habrá consecuencias.

**Diálogos.** El personaje está ahí, y delante sale la pantalla con su retrato y su texto. Sin animaciones caras.

### Fases

1. **El salón y la barra divisoria.** [en código] `tools/blender/cafe_build.py` → `models/cafe.glb`, con los materiales de la cocina y luz horneada.
2. **Clientes que entran, se sientan y piden; el mozo.** [en código] `kitchen/idle/customers.js` y `people.js` (`models/person.glb`). Fuera los NPCs parados. El jugador se sienta con E en sillas, taburetes y sillones.
3. **El exterior:** el barranco, la Costa Verde, el mar. [en código] `tools/blender/vista_build.py` → `models/vista.glb`. La terraza se pisa; del barranco no se cae.
4. **Recetas de cuatro o cinco pasos** y el utensilio que parpadea. [en código] Los pasos de preparación vienen hechos (granos en la tolva, vasito en su sitio) y los que no deciden nada se hacen solos; lo que toca usar lleva un borde blanco que late.
5. **El almacén, Beto y el personal.** [en código] El almacén está junto a la cocina, con su puerta al salón. Beto está ahí y se le habla con E. Con 2 contratados hay barista en la barra del salón; con 4 y con 9, un segundo y un tercer mozo.
6. **Cinemática de apertura** y la nueva escena de Don Anselmo; **el enviado** a las tres cafeterías. [en código] `kitchen/idle/world.js` (las películas) y `story.js` (los textos).
7. **El televisor** y los clientes que comentan. [en código] Tres programas y, cada tres, unas palabras de Hugo Brandt; al acabar, alguien sentado dice algo de la marca.
8. **De cafetería en bancarrota a cafetería viva.** [en código] El salón empieza en penumbra, con sábanas sobre los muebles, cajas y periódicos en los vidrios. Cada cosa se despeja con E y queda en la partida; al despejar, el salón recupera su luz.
9. **La torre y sus personajes** al estilo de la cocina. [en código] Los robots, el guardia, el gerente, Brandt y Beto son el mismo cuerpo que la gente de la cafetería (`tower/people.js`).

10. **Más ligero.** [en código] La vista lejana se carga con el juego ya en marcha; la gente ya no obliga a redibujar las sombras; la mira solo prueba lo que está al alcance.
11. **El celular.** [en código] Palanca para caminar, teclas E, X y R en pantalla, tarjeta de receta plegada, pantalla ordenada en vertical y en horizontal.
12. **La planta del rival y la ventana.** [en código] La planta está sobre una punta del acantilado, a la izquierda de la terraza mirando al mar: enorme, con un tubo que baja por la roca y bota desperdicios al mar; la mancha y el humo crecen con la parte del mercado que tiene el rival. La ventana del salón está en la pared derecha según se entra y se abre con E: una película sin personaje que hable, solo lo que ves. Beto ya no aparece ahí: se presenta él mismo cuando vuelve al almacén («Me dicen Beto»).
13. **Los habituales.** [en código] Don Lucho, pescador, en la barra; Doña Carmen, maestra jubilada, junto a la pared cuando el salón está medio despejado. Lo que dicen cambia con el agua: sucia, mejorando, limpia o con la planta parada.

**Por confirmar** [por confirmar]: si despejar el salón debe dar reputación; más cosas que comprar para el salón; si el mar sucio debe quitar clientes.

**Ideas para darle más fondo** [por confirmar], habladas el 2026-12-27 y aún sin hacer: decisiones con consecuencia (qué se le responde al enviado, aceptar granos baratos del rival); los conteos de Beto como prueba contra la empresa; el día con mañana, tarde, noche y cierre de caja.

## La idea original

> para hacerlo más incremenetal permite que se pueda ir contratando gente y después comprar más cafeterías y así para que se vaya haciendo más fácil podemos pensar en crearle una competencia al jugador donde un bot o ncp tenga una cafetería vaya contratando gente y tmb comprando pero la idea es que el cliente sea más rápido, le empiece a ganar terreno, compre su empresa y para comprarla tiene que ir a una torre de la empresa donde irá subiendo 10 pisos donde se enfrenta a los corporativos que resultaba eran corruptos y hacían café que producía cáncer o algo así. Y se irá peleando lanzando tazas de café, podría tener un suministro de café en la espalda que va lanzando en chorritos hasta que en la última torre se enfrenta al CEO un señor muy obeso y gordo que tiene los ojos rojos furia de tanto café y es muy rápido por tanta cafeina

## La segunda tanda de ideas (2026-12-25)

Resumen de lo que pidió el dueño y dónde quedó en este documento:

- Un motivo más grande para enfrentar al jefe → [Por qué importa ganar](#por-qué-importa-ganar-diseñado).
- Mantener al personal y que las cafeterías sigan dando dinero → [Las cafeterías que dejas siguen abiertas](#las-cafeterías-que-dejas-siguen-abiertas-en-código).
- Jugabilidad sencilla, con clientes cada vez más difíciles → [Clientes más difíciles](#clientes-más-difíciles-en-código).
- Cinco cafeteras que se desbloquean con experiencia → [Las cinco cafeteras](#las-cinco-cafeteras-en-código) y [Reputación](#reputación-en-código).
- El de logística, con mejoras, como los ojos que todo lo ven → [Beto](#beto-logística-en-código-en-la-torre-diseñado-en-la-cocina) y [Logística](#logística-lo-que-hace-beto-en-código).
- Diálogos 2D, empezando por el dueño anterior que vende → [Los diálogos](#los-diálogos-en-código).
- El de logística aparece en el piso 8 y sube contigo → [Beto en el piso 8](#beto-en-el-piso-8-en-código).
- Sabotajes del rival → [Sabotajes](#sabotajes-en-código).
- Una torre abandonada, de ultratumba → [Un edificio donde ya no trabaja nadie](#un-edificio-donde-ya-no-trabaja-nadie-en-código-en-parte).
- El rival funciona con robots y los humanos son los mini jefes → [Los robots](#los-robots-en-código) y [Los enemigos](#los-enemigos-en-código).
