# Historia de Black Coffee Brew

Los textos del juego viven en [kitchen/idle/story.js](kitchen/idle/story.js) (en inglés) y sus traducciones en [i18n/](i18n/). Este documento manda: si cambia la historia, cambia primero aquí. Las reglas y los números están en el [GDD](docs/GDD.md).

## En una frase

Preparas café honesto a mano, creces más rápido que las cadenas que hacen trampa y, cada vez que compras una, subes a su torre para sacar al mismo hombre que las dirige todas: Hugo Brandt.

## Quién eres

Una persona con una barra de café de especialidad y nada más. No tienes nombre: eres quien juega. Lo que te distingue es lo que haces en la cocina: mueles, pesas y sirves a mano, con métodos reales. Por eso tu café es «el bueno», y por eso es lo que lanzas en la torre.

## Quién es el villano

**Hugo Brandt.** Fundó Bean Empire Ltd. y, a través de ella, es dueño de las otras tres empresas. Es muy gordo, tiene los ojos rojos de tanto café, lleva años sin dormir y la cafeína lo hace más rápido que tú. Nunca hace él mismo el trabajo sucio: firma.

Cada vez que pierde una empresa se escapa y aparece dirigiendo la siguiente con un disfraz peor: primero bigote, luego sombrero, al final nada. Cada vez ha tomado más café, y por eso cada torre es más dura.

## Por qué hay una pelea

Los **accionistas** de cada empresa quieren vender cuando tienes la mitad del mercado: tú pagas y ellos salen antes de que estalle el escándalo. La **directiva**, con Brandt al frente, no entrega el edificio, porque una auditoría del nuevo dueño encontraría lo que esconden. Compraste la empresa; ahora hay que entrar en ella.

## Las cuatro empresas

Cada una tiene su propia trampa. En las cuatro la historia se cuenta igual: tres noticias en la cocina, la entrada de la torre, una nota en cada piso y el final.

| # | Empresa | La trampa | Brandt | Cómo acaba |
|---|---|---|---|---|
| 1 | MegaBrew Corp. | Granos baratos y un aditivo que lo disimula. El aditivo causa cáncer y lo sabían | Director general, sin disfraz | El aditivo sale de los estantes. Brandt escapa por el ascensor de servicio |
| 2 | Kolossal Kaffee AG | Su café no lleva café: cáscaras, cebada y colorante vendidos como arábica pura | «El nuevo director general», con bigote | Sirven café hecho de café. El bigote se queda en el suelo |
| 3 | Grupo Tueste Negro | Se lleva las cosechas, paga con deudas y tuesta todo negro para tapar el moho | «Don Hugo, el fundador», con sombrero | Las fincas vuelven a los caficultores. Te quedas el sombrero |
| 4 | Bean Empire Ltd. | Era la dueña de las otras tres: una sola firma en todos los papeles | Él mismo. No le queda adónde huir | Brandt acaba en el juzgado, pidiendo un café |

Después de la cuarta, los nombres vuelven a empezar con un número (MegaBrew Corp. 2) y la historia de cada una se repite. Es el modo sin fin, no un capítulo nuevo.

## Cómo llega la historia a quien juega

1. **En la cocina, antes de comprar.** Al llegar al 10 %, al 25 % y al 40 % del mercado aparece una noticia junto a las monedas, y la última se queda en la tienda, bajo «Comprar». La primera es una queja de un cliente o de una caficultora, la segunda es Brandt hablando, la tercera son los accionistas queriendo vender. Así el villano y su trampa se conocen antes de la torre.
2. **Al comprar.** La tienda dice que los accionistas venden y que a la directiva no le va a gustar.
3. **En la entrada de la torre.** Un párrafo: qué hace esta empresa, quién está arriba y por qué no te dejan pasar.
4. **Piso a piso.** Una nota por piso, siempre en el mismo orden de departamentos, para que suba como una investigación: recepción, ventas, marketing, contabilidad, legal, compras, laboratorio (o tostadora), cumplimiento, directiva, director general. Los primeros pisos insinúan, el 7 lo prueba, el 9 muestra que todos firmaron.
5. **Al ganar.** Qué cambia en las cafeterías de esa empresa y cómo se escapa Brandt.

## El tono

La cocina es seria con el café; la historia es una sátira. El puente son las noticias: empiezan creíbles (una clienta enferma) y se vuelven absurdas poco a poco (un director «que se parece mucho a Hugo Brandt con bigote»), de modo que una pelea a tazazos contra un hombre hipercafeinado ya no sale de la nada. Reglas para escribir textos nuevos:

- Frases cortas y secas. El humor está en lo que dice el documento, no en chistes añadidos.
- Lo que la empresa hace mal es siempre una trampa con el café: lo que lleva, de dónde sale o a quién se le quita.
- Nunca se bromea con los enfermos ni con los caficultores; la burla es para Brandt y su directiva.
- Tu café nunca es mágico. Gana porque es café de verdad.

## Lo que falta

- Brandt no habla en la torre: solo se le lee en las noticias y en las notas. Una frase suya al empezar el piso 10 le daría voz.
- Los disfraces (bigote, sombrero) están en el texto, no en el modelo del director general.
- Los clientes de la cola no dicen nada; las quejas llegan solo como noticia.
- El rival no te quita nada mientras va por delante. La historia dice que hace trampa; el juego todavía no lo hace sentir.
- Tras Bean Empire la historia se repite. Falta decidir si el modo sin fin merece texto propio.

## La idea original

> para hacerlo más incremenetal permite que se pueda ir contratando gente y después comprar más cafeterías y así para que se vaya haciendo más fácil podemos pensar en crearle una competencia al jugador donde un bot o ncp tenga una cafetería vaya contratando gente y tmb comprando pero la idea es que el cliente sea más rápido, le empiece a ganar terreno, compre su empresa y para comprarla tiene que ir a una torre de la empresa donde irá subiendo 10 pisos donde se enfrenta a los corporativos que resultaba eran corruptos y hacían café que producía cáncer o algo así. Y se irá peleando lanzando tazas de café, podría tener un suministro de café en la espalda que va lanzando en chorritos hasta que en la última torre se enfrenta al CEO un señor muy obeso y gordo que tiene los ojos rojos furia de tanto café y es muy rápido por tanta cafeina
