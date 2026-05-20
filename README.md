# Quantum Portfolio Lab

**A live, interactive comparison of classical Markowitz vs. quantum QAOA portfolio optimisation under data corruption.**

This is a one-day implementation of the research idea *"Data Quality Sensitivity of Quantum vs. Classical Portfolio Optimisation"*. It compresses the proposed 6-month study into a runnable webapp you can demo, click around, and submit as a college final project.

## What it does

1. Pulls **real Yahoo Finance** daily closes (1 year) for 10 large-cap US stocks via `yfinance`.
2. Computes annualised mean returns `μ` and covariance `Σ`.
3. Solves the binary "pick exactly k stocks" portfolio problem **two ways**:
   - **Classical**: brute-force Markowitz over all `C(n,k)` subsets — exact gold-standard.
   - **Quantum**: a QAOA circuit built and simulated with **Qiskit + Qiskit Aer**.
4. Lets you choose a **corruption channel** (return noise, missing data, outliers, covariance error) and an intensity sweep.
5. Re-runs both solvers at every intensity level, **scores the resulting portfolio against the clean μ and Σ**, and plots side-by-side degradation curves with uncertainty bands.
6. Renders a plain-English **verdict** ("Quantum was more robust to outliers — classical lost 12% expected return vs. quantum's 7%").

## Run it

```bash
cd /Users/rivalin/Downloads/quantum_project
python3 -m venv .venv
source .venv/bin/activate
pip install fastapi uvicorn qiskit qiskit-optimization qiskit-aer qiskit-algorithms cvxpy yfinance pandas numpy matplotlib
uvicorn server:app --port 8765
```

Then open <http://127.0.0.1:8765/>. The dashboard auto-runs an initial experiment so you immediately see a populated comparison.

## Project layout

```
quantum_project/
├── server.py              FastAPI app · serves dashboard + JSON API
├── core/
│   ├── data.py            yfinance fetch + caching (CSV in data_cache/)
│   ├── classical.py       brute-force Markowitz solver
│   ├── quantum.py         QAOA circuit construction + Aer simulation
│   ├── corruption.py      4 corruption operators + default level sweeps
│   └── experiment.py      sweep harness, N-trial averaging, scoring
├── static/
│   ├── index.html         dashboard markup
│   ├── styles.css         IBM Plex / slate-teal professional theme
│   └── app.js             fetch + Plotly + verdict generation
├── report/REPORT.md       4-page write-up (results + interpretation)
└── data_cache/            cached yfinance pulls
```

## API

- `GET  /api/tickers`        list of default tickers and corruption types
- `GET  /api/data-info`      data source, date range, per-ticker annualised μ
- `POST /api/run-experiment` body `{tickers, k, corruption_type, n_trials, qaoa_reps}` → full sweep

## How the dashboard explains itself

The page is split into:

- **Intro callouts** — three steps explaining the whole experiment in 30 seconds.
- **Verdict card** — a generated paragraph stating who won and by how much.
- **KPI row** — clean-data scores plus a "robustness winner" KPI.
- **Side-by-side baseline portfolios** — green rows = both methods agreed; violet rows = disagreement.
- **Degradation chart** — the headline figure. Two tabs (return / variance), mean lines, shaded ±1σ bands.
- **Stability bars** — match rate against the clean-baseline selection at each intensity.
- **How it works** — under-the-hood walk-through of data → solver → corruption → scoring.
- **Background** — what QAOA actually is and why it might matter.

Every metric label has a `?` hint with a hover tooltip explaining the math.

## Notes

- We use a custom QAOA implementation (Hadamard + cost-layer `RZ`+`CX` + mixer `RX`) rather than `qiskit-optimization`'s high-level API so the install is small and the algorithm is transparent. See `core/quantum.py`.
- QAOA depth `p=1` runs in ~1–2 s per call; `p=2` is ~3 s; `p=3` is ~6 s. The default sweep (6 levels × 5 trials) takes about 60 s for `p=1`.
- yfinance is rate-limited; the first run caches a CSV under `data_cache/`. Subsequent runs are instant.
