# Reputación y cafeteras: pruebas

**Actualizado:** 2026-12-29 · [Diseño](design.md) · [Implementación](implementation.md)

## Criterios de aceptación
- [x] La reputación sale de pedidos, pisos, sabotajes y cafeterías nuevas, nunca de las estaciones; niveles; se conserva y se guarda; un guardado anterior la recibe. (`tools/idle-tests.mjs`)
- [x] Las cinco cafeteras en orden, por reputación y sin crédito; lo que da cada una; la quinta pide una empresa. (`tools/idle-tests.mjs`)
- [x] Los accesorios; la cafetera y sus accesorios van a la cafetería nueva; guardado dañado. (`tools/idle-tests.mjs`)
- [x] El segundo piso: cerrado en la primera cafetería, abre con la máquina que pide, sube estaciones y cola. (`tools/idle-tests.mjs` › the floor upstairs)
- [x] El segundo piso se ve y recibe clientes: mesas, sillas y sombrillas en el mirador; un cliente sube, el mozo lo atiende arriba; cerrado, nadie sube. (`tools/kitchen-tests/upstairs.mjs`, 19 comprobaciones; 19/19 el 2026-12-30)
- [x] Las quejas no quitan nada al irse el cliente y sí al cerrar caja, sin bajar de cero. (`tools/idle-tests.mjs`)
- [x] La cafetera comprada está sobre el murete, de cara a la cocina; la tarjeta dice que la primera cafetería no tiene segundo piso. (`tools/kitchen-tests/reputation.mjs`; foto `reputation-on-the-bar.png` mirada el 2026-12-29)
- [x] En la cocina: el nivel bajo las monedas, un pedido lo sube, el aviso, la tarjeta, comprar modelo y accesorio, la logística que pide reputación, el guardado. (`tools/kitchen-tests/reputation.mjs`, 14 comprobaciones, Chrome sin ventana)
- [ ] El ritmo se siente bien jugando. *(no probado: solo simulador)*

## Historial
- 2026-12-26: criterios escritos y ejecutados con Chrome sin tarjeta gráfica.
- 2026-12-29: criterios del segundo piso y de las quejas; `reputation.mjs` 12/12 tras el cambio.
