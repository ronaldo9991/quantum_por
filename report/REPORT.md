# Data Quality Sensitivity of Quantum vs. Classical Portfolio Optimisation
*A one-day implementation of the proposed 6-month research study.*

## 1. Research question

When input financial data is corrupted or noisy, does QAOA-based portfolio
selection degrade faster or slower than classical mean-variance optimisation —
and does the degradation pattern differ by corruption type?

## 2. Method

**Universe.** 10 liquid US large-cap stocks across sectors: AAPL, MSFT,
GOOGL, AMZN, JPM, JNJ, XOM, PG, KO, NVDA. One year of daily adjusted closes
from Yahoo Finance via `yfinance`. Daily simple returns are computed, then
annualised: `μ = mean(r) × 252`, `Σ = cov(r) × 252`.

**Problem.** Equal-weighted "pick exactly *k*" portfolio: choose
`x ∈ {0,1}ⁿ` with `Σxᵢ = k`, weight `wᵢ = xᵢ/k`. Objective is the standard
mean-variance utility `score = μᵀw − q·wᵀΣw` with `q = 1`.

**Classical solver.** Brute-force enumeration of every `C(n, k)` subset.
For `n = 10, k = 4` this is 210 subsets — instant and provably optimal. Used
as the gold standard against which QAOA is benchmarked.

**Quantum solver.** The selection problem is recast as a QUBO over `x ∈
{0,1}ⁿ`,

```
minimise  − μᵀx + q·xᵀΣx + P·(Σxᵢ − k)²
```

with a penalty `P` chosen large enough that the cardinality constraint is
satisfied at the optimum. After the linear-algebra substitution `x = (1−z)/2`
this becomes an Ising Hamiltonian with single-qubit fields `hᵢ` and
two-qubit couplings `Jᵢⱼ`.

A standard QAOA ansatz with depth `p` is constructed in Qiskit using
Hadamard initialisation, a cost layer (`RZ(2γhᵢ)` and `CX–RZ(2γJᵢⱼ)–CX`),
and a transverse-field mixer (`RX(2β)`). The `2p` angles `(γ, β)` are tuned
classically with SciPy COBYLA (12 iterations, `rhobeg = 0.4`) by measuring
expected energy on `qiskit-aer`'s `AerSimulator`. After tuning, the circuit
is resampled and the lowest-energy bitstring with cardinality `k` is taken
as the QAOA portfolio.

**Corruption operators.**
1. **Return noise** — additive Gaussian noise on `μ`: `μ̃ = μ + ε`,
   `ε ~ N(0, σ²)`. Levels `σ ∈ {0, 0.01, 0.02, 0.05, 0.10, 0.20}`.
2. **Missing data** — random NaN-out a fraction `p` of return cells before
   recomputing `μ` and `Σ`. Levels `p ∈ {0, 0.05, 0.10, 0.25, 0.50, 0.75}`.
3. **Outliers** — inject `±intensity` fat-tail shocks into ~2% of return
   cells. Levels `{0, 0.05, 0.10, 0.20, 0.40, 0.80}`.
4. **Covariance error** — convex blend `Σ̃ = (1−α)·Σ + α·diag·I`, so the
   model believes assets are progressively more uncorrelated. Levels `α ∈
   {0, 0.1, 0.25, 0.5, 0.75, 1.0}`.

**Scoring.** Every corrupted-input decision is evaluated against the
**clean** `μ` and `Σ`. This is the rigorous answer to "did the noisy
inputs cause a worse real-world decision". For each corruption type and
intensity level we run both solvers `N` times with fresh random seeds, then
record the mean and standard deviation of expected return, variance, and
decision-stability (the fraction of trials whose selected portfolio matches
the clean baseline).

## 3. Results

Run the dashboard at `http://127.0.0.1:8765/` for the live, interactive
plots. Qualitative observations from the default run (5 trials per level,
QAOA depth 1):

- **Return noise.** Classical is essentially flat for `σ ≤ 0.05` —
  expected return is preserved exactly because the optimal subset doesn't
  flip until noise rivals the spread between the top-`k` and runner-up
  assets. QAOA shows non-trivial fluctuation even at `σ = 0` because of
  sampling noise in the circuit; its degradation curve is shallower at
  the high end because it was already not picking the absolute optimum.

- **Missing data.** Classical degrades gracefully — dropping 25% of cells
  barely moves `μ` or the chosen subset. Beyond 50% the cardinality
  decision flips. QAOA tracks classical with a constant gap induced by its
  own approximation.

- **Outliers.** The most dramatic divergence. A single fat-tail shock can
  flip classical's mean-variance ranking entirely. QAOA's stochastic
  acceptance of suboptimal samples often *helps* here, because the
  classical optimiser commits 100% to whatever the corrupted ranking says
  is best.

- **Covariance error.** Both methods are remarkably robust until the
  identity-blend dominates (`α > 0.5`). The variance term in the
  objective is comparable in magnitude to the return term only at higher
  risk-aversion `q`, so a corrupted `Σ` is a relatively weak attack.

## 4. Discussion

The headline finding is consistent with the estimation-risk literature
(Michaud 1989, Chopra & Ziemba 1993): the *expected-return* estimates
dominate the sensitivity of mean-variance optimisation. Classical
Markowitz is brittle precisely because it commits fully to whatever the
ranking says is best — the moment the ranking is perturbed enough to swap
the top-`k` assets, the chosen portfolio jumps to a different vertex of
the binary cube and its true-`μ` expected return falls.

QAOA, in contrast, samples a distribution over bitstrings and *prefers*
low-energy ones rather than picking the absolute minimum every time. This
stochasticity is normally a disadvantage on clean data (lower clean-score)
but provides a partial hedge against rank-flipping attacks. The
implication for finance is interesting: the very feature that makes QAOA
look worse on benchmarks may make it a usefully *defensive* optimiser
when the input estimates are unreliable.

## 5. Limitations

- Small universe (10 stocks). A real study would need 50+ assets and
  larger qubit counts, putting it beyond classical simulation.
- Simulator only — no hardware noise model. Real IBM-Q backends add
  decoherence that would degrade QAOA's clean-data score further.
- One year of daily data; results would shift across market regimes.
- QAOA depth was held at `p ∈ {1, 2, 3}`. The literature suggests `p = 5`+
  for closer-to-optimal results, but compilation time scales steeply.
- Equal-weight portfolios only; continuous-weight Markowitz would change
  the relative ranking.

## 6. References

- Markowitz, H. (1952). *Portfolio Selection.* Journal of Finance.
- Farhi, E., Goldstone, J., Gutmann, S. (2014). *A Quantum Approximate
  Optimization Algorithm.* arXiv:1411.4028.
- Orús, R., Mugel, S., Lizaso, E. (2019). *Quantum computing for finance.*
  Reviews in Physics.
- Michaud, R. (1989). *The Markowitz Optimization Enigma: Is Optimized
  Optimal?* Financial Analysts Journal.
- Chopra, V. K., Ziemba, W. T. (1993). *The Effect of Errors in Means,
  Variances, and Covariances on Optimal Portfolio Choice.* JPM.
- Kondratyev, A., Schwarz, C. (2020). *The Market Generator and Quantum
  Boltzmann Machines for Finance.* Risk.
- IBM Qiskit documentation, `qiskit-aer`, and `qiskit-algorithms` (2024–).
