# La torre: implementación

**Actualizado:** 2026-12-22 · [Diseño](design.md) · [Pruebas](testing.md)

## Enfoque
Una página propia con su escena de three.js, sin Rapier: las colisiones son círculos contra cajas y los disparos son puntos con gravedad. La imagen pasa por lo mismo que la de la cocina (`kitchen/render.js`): tono AgX, sombras suaves, oclusión ambiental (GTAO, a media resolución) y multimuestreo ×4 sobre un destino de media precisión. Lee y escribe el mismo guardado que la cocina con `kitchen/idle/save.js`, y las reglas de piso y compra son de `economy.js › clearFloor`.

## Mapa del código
| Archivo | Papel en esta función |
|---|---|
| `tower.html` | La página: panel de entrada y final, HUD |
| `tower/game.js` | Escenas (calle y oficina), luces de cada piso, jugador, corporativos, guardias, director general, lo que se cae, tazas, chorro, ascensor, guardado |
| `tower/sound.js` | El sonido, sintetizado con Web Audio: no hay archivos |
| `tower/config.js` | Todos los números de la pelea |
| `tower/tower.css` | Panel y HUD, con los tokens de `styles.css` |
| `models/src/tower/*.sculta` | La fuente de cada modelo, en el lenguaje de sculta-3d |
| `models/tower/*.glb` | Los modelos exportados: `suit`, `ceo`, `guard`, `mug`, `sprayer`, `tank`, `desk`, `chair`, `monitor`, `plant`, `cooler`, `elevator`, `tower` |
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
- **Luces de un piso (`dress`):** cinco filas de tres paneles; cada fila tiene un foco con sombra cuya fuerza es el número de paneles vivos. `ambience` hace parpadear las filas, dispara los rayos y gira la alarma. La lámpara del jugador es un foco colgado de la cámara, sin sombra.
- **Calidad (`setTier`):** 0 todo · 1 sin oclusión · 2 sin sombras y menos píxeles · 3 sin multimuestreo. Si la media de 120 fotogramas baja de `MOOD.slowFrame`, baja un escalón y lo guarda en `localStorage` (`black-coffee-brew.tower-quality`). `tower.html?quality=0` vuelve a pedirlo todo.
- Medido en una gráfica integrada (Intel UHD, 1600 × 900): 40 fotogramas por segundo en el escalón 0 y de 49 a 57 en el 1, con la pelea en marcha.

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
