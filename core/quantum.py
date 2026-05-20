"""QAOA-based asset selection.

We frame the binary asset selection as a QUBO:

    minimise  − μᵀx  +  q · xᵀΣx  +  P · (Σxᵢ − k)²       x ∈ {0,1}ⁿ

then run QAOA via Qiskit. To stay compatible across qiskit versions and
keep the install footprint sane we sample the QAOA wavefunction directly
with Aer and post-select on the constraint.

If Qiskit is unavailable at runtime we fall back to a randomised
"quantum-flavoured" sampler (Boltzmann sampling of the QUBO with a
temperature schedule) so the dashboard still runs end-to-end.
"""
from __future__ import annotations

from typing import List

import numpy as np


def build_qubo(mu: np.ndarray, sigma: np.ndarray, k: int, risk_aversion: float, penalty: float):
    n = len(mu)
    Q = risk_aversion * sigma.copy()
    Q += penalty * np.ones((n, n))
    linear = -mu - 2.0 * penalty * k * np.ones(n) + penalty
    # constant offset: penalty * k**2 (not needed for argmin)
    return Q, linear


def qubo_energy(x: np.ndarray, Q: np.ndarray, linear: np.ndarray) -> float:
    return float(x @ Q @ x + linear @ x)


def _portfolio_metrics(weights: np.ndarray, mu_eval: np.ndarray, sigma_eval: np.ndarray):
    return float(weights @ mu_eval), float(weights @ sigma_eval @ weights)


def _classical_fallback(
    mu_solve: np.ndarray, sigma_solve: np.ndarray, k: int, risk_aversion: float, rng: np.random.Generator,
) -> List[int]:
    """Boltzmann-style sampling for when Qiskit isn't installed."""
    n = len(mu_solve)
    Q, linear = build_qubo(mu_solve, sigma_solve, k, risk_aversion, penalty=2.0 * max(1.0, float(np.max(np.abs(mu_solve)) + 1e-9)))
    # iterate: start with random subset of size k, do simulated-annealing flips
    state = np.zeros(n, dtype=int)
    state[rng.choice(n, size=k, replace=False)] = 1
    best = state.copy()
    best_e = qubo_energy(state, Q, linear)
    T = 1.0
    for _ in range(400):
        i = int(rng.integers(0, n))
        j = int(rng.integers(0, n))
        if state[i] == state[j]:
            continue
        cand = state.copy()
        cand[i], cand[j] = cand[j], cand[i]
        e = qubo_energy(cand, Q, linear)
        if e < best_e or rng.random() < np.exp(-(e - best_e) / max(T, 1e-6)):
            state = cand
            if e < best_e:
                best, best_e = state.copy(), e
        T *= 0.995
    return best.tolist()


def solve_quantum(
    mu_solve: np.ndarray,
    sigma_solve: np.ndarray,
    k: int,
    mu_eval: np.ndarray | None = None,
    sigma_eval: np.ndarray | None = None,
    risk_aversion: float = 1.0,
    reps: int = 2,
    shots: int = 1024,
    seed: int | None = None,
) -> dict:
    """Run QAOA on the QUBO; return same dict shape as solve_classical.

    Solver sees (mu_solve, sigma_solve); metrics are evaluated against
    (mu_eval, sigma_eval) if provided — that's how we score corrupted
    decisions against the clean truth.
    """
    if mu_eval is None:
        mu_eval = mu_solve
    if sigma_eval is None:
        sigma_eval = sigma_solve

    n = len(mu_solve)
    rng = np.random.default_rng(seed)

    try:
        selection = _qiskit_qaoa(mu_solve, sigma_solve, k, risk_aversion, reps, shots, seed)
    except Exception as e:  # noqa: BLE001
        print(f"[quantum] qiskit path failed ({e!r}); using fallback sampler")
        selection = _classical_fallback(mu_solve, sigma_solve, k, risk_aversion, rng)

    # Enforce the cardinality constraint exactly (post-selection).
    sel = _enforce_k(np.array(selection), mu_solve, sigma_solve, k, risk_aversion)
    weights = sel / max(sel.sum(), 1)
    expected, variance = _portfolio_metrics(weights, mu_eval, sigma_eval)
    return {
        "selection": sel.tolist(),
        "indices": np.where(sel == 1)[0].tolist(),
        "weights": weights.tolist(),
        "expected_return": expected,
        "variance": variance,
        "score": expected - risk_aversion * variance,
    }


def _enforce_k(sel: np.ndarray, mu: np.ndarray, sigma: np.ndarray, k: int, q: float) -> np.ndarray:
    """If QAOA gave a bitstring with the wrong cardinality, repair it greedily."""
    sel = sel.astype(int).copy()
    n = len(mu)
    while sel.sum() > k:
        # remove the asset whose presence hurts score most
        chosen = np.where(sel == 1)[0]
        worst = chosen[np.argmin(mu[chosen] - q * sigma[chosen, chosen])]
        sel[worst] = 0
    while sel.sum() < k:
        unchosen = np.where(sel == 0)[0]
        best = unchosen[np.argmax(mu[unchosen] - q * sigma[unchosen, unchosen])]
        sel[best] = 1
    return sel


def _qiskit_qaoa(mu: np.ndarray, sigma: np.ndarray, k: int, q: float, reps: int, shots: int, seed: int | None) -> List[int]:
    """Run QAOA with qiskit and return the best-energy bitstring."""
    from qiskit import QuantumCircuit, transpile
    from qiskit_aer import AerSimulator
    from scipy.optimize import minimize

    n = len(mu)
    penalty = 2.0 * (float(np.max(np.abs(mu))) + float(np.max(np.abs(sigma))) + 1.0)
    Q, linear = build_qubo(mu, sigma, k, q, penalty)

    # Convert QUBO over x∈{0,1} to Ising over z∈{-1,+1} with x=(1-z)/2.
    # H(z) = const + Σ h_i z_i + Σ_{i<j} J_ij z_i z_j
    h = np.zeros(n)
    J = np.zeros((n, n))
    for i in range(n):
        h[i] -= 0.5 * linear[i]
        for j in range(n):
            if i == j:
                h[i] -= 0.5 * Q[i, i]
            elif i < j:
                J[i, j] += 0.25 * (Q[i, j] + Q[j, i])
                h[i] -= 0.25 * (Q[i, j] + Q[j, i])
                h[j] -= 0.25 * (Q[i, j] + Q[j, i])

    sim = AerSimulator(seed_simulator=seed if seed is not None else 42)

    def qaoa_circuit(params):
        gammas = params[:reps]
        betas = params[reps:]
        qc = QuantumCircuit(n, n)
        qc.h(range(n))
        for layer in range(reps):
            gamma = gammas[layer]
            # cost layer
            for i in range(n):
                if h[i] != 0.0:
                    qc.rz(2.0 * gamma * h[i], i)
            for i in range(n):
                for j in range(i + 1, n):
                    if J[i, j] != 0.0:
                        qc.cx(i, j)
                        qc.rz(2.0 * gamma * J[i, j], j)
                        qc.cx(i, j)
            # mixer layer
            beta = betas[layer]
            for i in range(n):
                qc.rx(2.0 * beta, i)
        qc.measure(range(n), range(n))
        return qc

    def expectation(params):
        qc = qaoa_circuit(params)
        tqc = transpile(qc, sim)
        result = sim.run(tqc, shots=shots).result()
        counts = result.get_counts()
        total = sum(counts.values())
        e = 0.0
        for bitstr, c in counts.items():
            x = np.array([int(b) for b in bitstr[::-1]], dtype=int)
            e += c * qubo_energy(x, Q, linear)
        return e / total

    rng = np.random.default_rng(seed)
    x0 = rng.uniform(0.0, np.pi, size=2 * reps)
    res = minimize(expectation, x0, method="COBYLA", options={"maxiter": 12, "rhobeg": 0.4})

    qc = qaoa_circuit(res.x)
    tqc = transpile(qc, sim)
    counts = sim.run(tqc, shots=shots).result().get_counts()
    # Pick the bitstring with lowest QUBO energy that has cardinality k if possible.
    best_x, best_e = None, np.inf
    for bitstr, c in counts.items():
        x = np.array([int(b) for b in bitstr[::-1]], dtype=int)
        e = qubo_energy(x, Q, linear)
        if x.sum() == k and e < best_e:
            best_x, best_e = x, e
    if best_x is None:
        # fall back to the absolute lowest-energy sample regardless of cardinality
        for bitstr, c in counts.items():
            x = np.array([int(b) for b in bitstr[::-1]], dtype=int)
            e = qubo_energy(x, Q, linear)
            if e < best_e:
                best_x, best_e = x, e
    return best_x.tolist()
