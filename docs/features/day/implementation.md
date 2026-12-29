# El día de la cafetería: implementación

- **Reglas puras** (`kitchen/idle/economy.js`): `newShift`, `dayPart`, `dayTick`, `dayOver`, `dayGoal`, `dayWon`, `dayPrize`, `closeDay`; `duelOpen`, `canDuel`, `startDuel`, `dropCup`; `beansOn`, `beansNoticed`, `throwBeans`, `keepBeans`; `sceneAnswered` aplica lo que cambia una respuesta. `serve` cuenta el día y juzga la cata; `sabotageGap` lee la respuesta al enviado.
- **Estado** (guardado versión 9): `shift` (día, segundos y cuenta), `duel` (día del último intento, tazas que faltan, ganada) y `beansAt`. Lo respondido vive en `scenes` (`envoy`, `beans`, `beans:talk`, `beans:gone`).
- **Pantalla** (`kitchen/idle/cafe.js`): línea del día y de la cata bajo la reputación, tarjeta `books`, filas de la tienda `duelRow` y `beansRow`. `phase()` y `night()` dan la hora a `game.js`, que la pone en `data-phase` y elige la música.
- **Luz** (`styles.css`): `.kitchen__hour`, una capa entre el lienzo y los paneles.
- **Opciones y música**: `kitchen/options.js` (volumen, música, velocidad de la vista; tecla O; clave `black-coffee-brew.options`) y `kitchen/music.js` (sintetizada, sin archivos), en la cocina y en la torre.
- Las pruebas de la cocina apagan el día junto con las escenas (`SCENES_OFF`); `cafeDebug.day(segundos)` lo enciende a mano.
