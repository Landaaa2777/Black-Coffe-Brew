# El día de la cafetería: pruebas

- **Reglas:** `node tools/idle-tests.mjs` (partes y cierre, noche, prueba del vaso, cata, granos, enviado, guardado versión 8 → 9, cafetería nueva).
- **En el navegador:** `node tools/kitchen-tests/run-all.mjs 1280 720 day` (opciones, las tres luces, cierre de caja, cata y granos). Capturas en `tools/kitchen-tests/out/day/`.
- **La limpieza:** `node tools/kitchen-tests/dirt.mjs <carpeta>` (30 comprobaciones; `PART=1` el día y el cierre, `PART=2` abrir sucio: los diez sitios se alcanzan y se limpian con E, la tarjeta, limpiar antes, sin pedidos mientras tanto, abrir limpio y abrir sucio, la queja en voz alta y su costo). La prueba mueve a los clientes a mano: un cuadro los adelanta 0,05 s como mucho, y en un equipo lento quedarían atrás del reloj del día. Las reglas y el guardado, en `tools/idle-tests.mjs`.
- **Falta una persona jugando:** duración del día, dificultad de la cata y si la música cansa.
- 2026-12-30: `day.mjs` 22/22 y `dirt.mjs` 30/30 con Chrome sin tarjeta gráfica (1 a 3 cuadros por segundo). Antes `day.mjs` daba 18/22 ahí: pulsaba Enter a tiempo fijo y tomaba otro pedido antes de que saliera la tarjeta; ahora espera la tarjeta y el guardado.
