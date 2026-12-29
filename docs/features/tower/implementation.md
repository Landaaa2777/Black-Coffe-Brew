# La torre: implementación

**Actualizado:** 2026-12-22 · [Diseño](design.md) · [Pruebas](testing.md)

## Enfoque
Una página propia con su escena de three.js, sin Rapier: las colisiones son círculos contra cajas y los disparos son puntos con gravedad. La imagen pasa por lo mismo que la de la cocina (`kitchen/render.js`): tono AgX, sombras suaves, oclusión ambiental (GTAO, a media resolución) y multimuestreo ×4 sobre un destino de media precisión. Lee y escribe el mismo guardado que la cocina con `kitchen/idle/save.js`, y las reglas de piso y compra son de `economy.js › clearFloor`.

## Mapa del código
| Archivo | Papel en esta función |
|---|---|
| `tower.html` | La página: panel de entrada y final, HUD |
| `tower/game.js` | Escenas (calle y oficina), luces de cada piso, jugador, robots (`suit`, `guard`), gerente general, director general, lo que se cae, tazas, chorro, ascensor, quién habla (`say`), la emboscada y Beto, guardado; los sentados (`sitPose`, `e.rise`) y los que no se encienden (`husks`, `spawnHusk`, `moveHusks`) |
| `kitchen/idle/story.js › TOWER` | Lo que se oye en la torre: megafonía, voz grabada, Beto |
| `kitchen/idle/portraits.js` | Los retratos de quien habla, los mismos de las escenas de la cocina |
| `tower/sound.js` | El sonido, sintetizado con Web Audio: no hay archivos |
| `tower/config.js` | Todos los números de la pelea |
| `tower/tower.css` | Panel y HUD, con los tokens de `styles.css` |
| `models/src/tower/*.sculta` | La fuente de cada modelo, en el lenguaje de sculta-3d |
| `models/tower/*.glb` | Los modelos exportados: `suit` (robot de oficina), `ceo`, `guard` (unidad de seguridad), `manager`, `beto`, `cart`, `mug`, `sprayer`, `tank`, `desk`, `chair`, `monitor`, `plant`, `cooler`, `elevator`, `tower` |
| `vite.config.js` | `tower.html` como tercera entrada de la compilación |

## Modelos
Hechos con [sculta-3d](https://github.com/wrong-nebula/sculta) ([D-012](../../GDD.md#decisiones)). Para regenerar uno:

```
npx sculta-3d eval --scene --out models/tower/ceo.glb --render models/src/tower/ceo.png models/src/tower/ceo.sculta
```

- Z hacia arriba y frente hacia −Y en el `.sculta`; el `.glb` sale con Y hacia arriba y frente hacia +Z.
- Cada parte con nombre es un nodo: `game.js › rig` cuelga `arm_l`, `arm_r`, `leg_l` y `leg_r` de un pivote en su extremo superior para balancearlos, y clona los materiales para manchar a cada corporativo de café según el daño.
- `elevator.glb`: `door_l` y `door_r` se deslizan; `lamp` pasa de rojo a verde.

## Imagen y luz
- **Texturas:** moqueta, paredes, techo, ciudad y carteles se pintan en un lienzo al cargar (`paint`); no hay archivos de imagen.
- **Relieve (`relief`):** un campo de alturas pintado en un lienzo se convierte en mapa de normales y, si se pide, de rugosidad: el pelo de la moqueta y sus juntas, el panelado de madera, los poros del techo. Su fuerza es `MOOD.relief`.
- **Modelos (`finish`):** al cargar, lo redondo se sombrea redondo (aristas de menos de 40°), cada cara recibe coordenadas de textura de caja (1 = 1 m) y cada material el relieve de lo que es, por su nombre (`FINISHES`): tela, madera, plástico, acero cepillado, hojas.
- **Luz de rebote (`bake`):** al montar un piso se calcula, para suelo, techo y las cuatro paredes, un mapa de luz pequeño (un téxel cada 25 cm): lo que devuelve la moqueta bajo cada fila encendida, lo que baja del techo, la noche de las ventanas y la sombra de las esquinas. Es un cálculo con la sala vacía, no un horneado con trazado de rayos; una fila que parpadea cuenta la mitad. Fuerza: `MOOD.bounce`.
- **Lente:** `LensPass` de `kitchen/fx/look.js`, la misma dispersión, medición de exposición y curva que la cocina, sin su luz de día ni sus reflejos. `MOOD.shadows` es lo oscuro que deja lo más oscuro (0.56 en la cocina, 0.8 aquí).
- **Luces de un piso (`dress`):** cinco filas de tres paneles; cada fila tiene un foco con sombra cuya fuerza es el número de paneles vivos. `ambience` hace parpadear las filas, dispara los rayos y gira la alarma. La lámpara del jugador es un foco colgado de la cámara, sin sombra.
- **Calidad (`setTier`, tabla `TIERS`):** 0 todo · 1 todo, con 0.8 de los píxeles por lado · 2 con 0.65 · 3 sin oclusión · 4 sin sombras · 5 con 0.5, sin multimuestreo ni lente ([D-019](../../GDD.md#decisiones)). Si la media de 120 fotogramas baja de `MOOD.slowFrame`, baja un escalón y lo guarda en `localStorage` (`black-coffee-brew.tower-quality-2`). `tower.html?quality=0` vuelve a pedirlo todo.
- **Lo que se ahorra sin cambiar la imagen:** el lienzo no tiene antialias propio (solo recibe un triángulo; la escena se suaviza en el destino del compositor); la lente escribe en pantalla ella misma, con el mapa de tonos, y `OutputPass` solo corre sin ella; las filas de luces muertas no existen para los sombreadores; las sombras se redibujan cada fotograma en la fila sobre el jugador y por turnos en las demás; el HUD solo toca la página cuando cambia.
- Medido en una gráfica integrada (Intel UHD, 1920 × 1080, Chrome sin cabeza y sin límite de fotogramas, escalón 0): antes de esos cambios 12, 17 y 16 fotogramas por segundo en los pisos 1, 5 y 9; después 17–18 en el piso 1 y 19–20 en el 9. El piso 5 bajó solo al escalón 1 durante la medida y dio 23–27. Sigue por debajo de `MOOD.slowFrame` en esa gráfica: allí la torre acaba en un escalón con menos píxeles.

## Lo que se cae
`props` guarda sillas, plantas, dispensadores, monitores y pilas de papeles. No usan un motor de física: cada uno tiene velocidad, gravedad, rebote y un ángulo de vuelco sobre un eje horizontal (`knock`, `moveProps`). `trample` los empuja cuando alguien camina contra ellos. Las hojas sueltas (`sheets`) y las manchas (`stains`) son grupos fijos que se reutilizan.

El escritorio ya no lleva el monitor ni los papeles en su modelo: `furnish` los pone encima para que puedan caer.

## Datos y configuración
- **Persistencia:** `rival.floor` y `rival.bought`, guardado versión 2. `keep()` paga antes el tiempo pasado con `E.away`.
- **Depuración (solo Vite):** `document.querySelector('[data-tower]').towerDebug`; `tower.html?floor=7` abre ese piso sin guardar.
- **Dos semillas por piso:** una para escritorios y corporativos, otra para todo lo demás (luces, muebles, papeles). Añadir decorado no mueve a nadie de sitio.

## Diferencias con el diseño
- Los corporativos rodean los escritorios deslizándose por su borde, sin búsqueda de caminos: pueden tardar en una esquina.
- El piso 10 no tiene escritorios.
- Lo que se cae no bloquea el paso ni las tazas: se atraviesa.
- Una silla tumbada puede asomar por una pared: gira sobre su base, sin colisión de su forma.

## Historial
- 2026-12-22: implementada.
- 2026-12-22: imagen como la de la cocina, luces por piso, lo que se cae, guardias, sillas, sonido.
- 2026-12-23: relieve, acabado de los modelos, luz de rebote, lente de la cocina; corporativo, guardia, director general, escritorio, monitor, silla, dispensador, planta, ascensor, taza y rociador rehechos con más detalle.
- 2026-12-25: robots (`suit.sculta` y `guard.sculta` rehechos), `manager`, `beto` y `cart` nuevos; `say`/`speak` para las frases; `visor` (apagado, encendido, verde, rojo); `rescue`, `betoActs`, `moveSacks`. `towerDebug` gana `beto()`, `ambush()`, `blackout()`, `said()`, `sacks()`, `wake()` y `alone()` (quita a Beto).
- 2026-12-29: `SEATED` y `HUSK` en `tower/config.js`; `barista` y `mover` en `tower/people.js`, y `loadCast(guise)` para el bigote y el sombrero de Brandt; `TOWER.block`, `TOWER.manager` y tres frases en `TOWER.beto.again`. `towerDebug` gana `husks()` y `seated` en `enemies()`.
