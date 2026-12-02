# Spain 2026 general election — live projection

**Live dashboard:** https://juanpintoselso33.github.io/espana-2026-proyeccion/?lang=en

![Dashboard](docs/screenshot.png)

Live seat projection for Spain's general election of 29 November 2026 (Congreso de los Diputados), updated from the Ministry of the Interior's provisional results by municipality as they come in.

## Method

- **Ecological regression (NNLS)** of each party's 2026 vote on the 2023 composition of every municipality (party groups, blank/null and abstention), fitted only on the counted electorate.
- **Province effects**: mean residual of counted municipalities, shrunk toward zero.
- **Pending vote**: each municipality's uncounted electorate blends its own observed rate with the regression prediction, weighted by the share already counted.
- **Uncertainty**: bootstrap of counted municipalities within each province, plus national and provincial shocks on the pending vote.
- **Seats**: every simulation goes through d'Hondt with the 3% threshold in all 52 constituencies, so the dashboard shows seat intervals and majority probabilities, not just vote shares.

## Structure

| Folder | What it holds |
|---|---|
| `model/` | Collector, projection model (`project.py`), rehearsal on past nights (`rehearse.py`) and live loop (`live.py`) |
| `dash/` | Static dashboard (deployed to `gh-pages`) |
| `data/` | Base data (2023 results, municipality crosswalks) |

`python3 model/project.py --src data/raw/latest --sims 400`

**Stack:** Python (NumPy, SciPy), JavaScript, HTML/CSS, GitHub Pages.

Part of a series of live election projections: [US midterms 2026](https://github.com/Juanpintoselso33/midterms-2026-proyeccion) · [Brazil 2026 runoff](https://github.com/Juanpintoselso33/brasil-2026-proyeccion) · [Uruguay BPS 2026](https://github.com/Juanpintoselso33/bps-2026-proyeccion).
