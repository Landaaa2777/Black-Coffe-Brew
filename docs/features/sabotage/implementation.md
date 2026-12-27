# Sabotajes y logística: implementación

**Actualizado:** 2026-12-25 · [Diseño](design.md) · [Pruebas](testing.md)

## Archivos
| Archivo | Qué hace |
|---|---|
| `kitchen/idle/config.js` | `SABOTAGE`, `SABOTAGES`, `LOGISTICS` |
| `kitchen/idle/economy.js` | Las reglas: `sabotageTick`, `startSabotage`, `answerSabotage`, `active`, `stopped`, `fine`, `buyLogistics`, `routesMult`, `stockShare`, `warning` |
| `kitchen/idle/cafe.js` | La línea de aviso (`sabotageLine`), la tecla K (`answer`), la tarjeta de logística (`freight`) |
| `kitchen/idle/story.js › BETO_SAYS` | La escena de Beto para cada tipo |
| `kitchen/idle/save.js` | Versión 6: `logistics` y `proofs` |

Solo en desarrollo, `cafeDebug` gana `sabotage(tipo)`, `sabotageTick(segundos)`, `answer()`, `logistics(línea)` y `tellBeto(tipo)`.

## Historial
- 2026-12-25: primera versión.
