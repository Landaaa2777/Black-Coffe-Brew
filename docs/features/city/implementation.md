# El mapa de la ciudad: implementación

**Actualizado:** 2026-12-26 · [Diseño](design.md) · [Pruebas](testing.md)

## Archivos
| Archivo | Qué hace |
|---|---|
| `kitchen/idle/config.js` | `CITY`: distritos, nombres, luces del rival |
| `kitchen/idle/economy.js` | `cafePlace(k)`, `cityHeld(s)` |
| `kitchen/idle/cafe.js` | La tarjeta `chain`: `mapSvg` (un SVG de 400 × 240), `localRows`, `placeName`; tecla M |
| `styles.css` | `.city*` |

Nada se guarda: el lugar y el nombre de cada cafetería salen de su número. Solo en desarrollo, `cafeDebug.held()`.

## Historial
- 2026-12-26: primera versión.
