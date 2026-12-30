# El día de la cafetería: pruebas

- **Reglas:** `node tools/idle-tests.mjs` (partes y cierre, noche, prueba del vaso, cata, granos, enviado, guardado versión 8 → 9, cafetería nueva).
- **En el navegador:** `node tools/kitchen-tests/run-all.mjs 1280 720 day` (opciones, las tres luces, cierre de caja, cata y granos). Capturas en `tools/kitchen-tests/out/day/`.
- **Falta una persona jugando:** duración del día, dificultad de la cata y si la música cansa.
- 2026-12-30: `day.mjs` 18/22 con Chrome sin tarjeta gráfica (unos 3 cuadros por segundo). Tres fallos salen del margen de 900 ms de la tarjeta del cierre (`BOOKS_HOLD`): la prueba pulsa Enter a los 350 ms y aquí la tecla llega tarde. Con una variante que espera la tarjeta antes de pulsar, el día 2 se abre y se guarda (20/22). El cuarto, `three flawless cups win it`, queda con una taza por servir: no se pudo repetir en una máquina rápida.
