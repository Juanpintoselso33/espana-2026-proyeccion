# Proyección en vivo — elecciones generales de España, 29-nov-2026 (Congreso)

Hermano de `~/dev/brasil-2026-proyeccion`, `~/dev/bps-2026-proyeccion` y `~/dev/midterms-2026-proyeccion`.

- Fuente: API de difusión de Interior (`resultados.29neleccionesgenerales.es/backend-difu/`), detrás de
  un chequeo anti-bot: se lee con el Chrome de Juan vía AppleScript (`model/collect.py`), sólo en la pestaña de 29N.
  `getHome/2` = nacional + 52 provincias; `getScopeData/{prov}/1/2/1/1/90` = municipios con 2023 incluido.
- Modelo: `model/project.py` (regresión ecológica NNLS 2026~2023 por municipio + efectos provinciales,
  bootstrap + shocks, d'Hondt 3 % por circunscripción). Ensayo: `model/rehearse.py`.
- En vivo: `model/live.py` → empuja `data.json`/`history.json` a la rama `data` (worktree `site-data/`).
- Tablero: `dash/` → rama `gh-pages`.
