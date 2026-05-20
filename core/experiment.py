"""Run a corruption sweep: at each level, run both solvers N times.

For each level we record mean ± std of expected return and variance
*evaluated against the clean (true) μ and Σ* — that's the rigorous way
to score decisions made on corrupted data.
"""
from __future__ import annotations

from typing import Dict, List

import numpy as np
import pandas as pd

from . import classical, corruption, quantum


def _eval_selection(selection: List[int], k: int, mu_eval: np.ndarray, sigma_eval: np.ndarray):
    sel = np.array(selection, dtype=int)
    if sel.sum() == 0:
        return 0.0, 0.0
    weights = sel / sel.sum()
    return float(weights @ mu_eval), float(weights @ sigma_eval @ weights)


def run_sweep(
    returns: pd.DataFrame,
    mu_clean: np.ndarray,
    sigma_clean: np.ndarray,
    k: int,
    corruption_type: str,
    levels: List[float],
    n_trials: int = 20,
    risk_aversion: float = 1.0,
    qaoa_reps: int = 1,
    qaoa_shots: int = 512,
    seed: int = 7,
) -> Dict:
    """Sweep one corruption type across levels; return JSON-friendly dict."""
    if corruption_type not in corruption.CORRUPTERS:
        raise ValueError(f"unknown corruption type {corruption_type!r}")
    corrupter = corruption.CORRUPTERS[corruption_type]
    rng = np.random.default_rng(seed)

    # Clean baselines for both solvers.
    base_classical = classical.solve_classical(mu_clean, sigma_clean, k, risk_aversion)
    base_quantum = quantum.solve_quantum(
        mu_clean, sigma_clean, k,
        mu_eval=mu_clean, sigma_eval=sigma_clean,
        risk_aversion=risk_aversion, reps=qaoa_reps, shots=qaoa_shots, seed=int(rng.integers(0, 1 << 30)),
    )

    classical_levels = []
    quantum_levels = []

    for level in levels:
        c_rets, c_vars, c_match = [], [], 0
        q_rets, q_vars, q_match = [], [], 0
        for t in range(n_trials):
            sub_seed = int(rng.integers(0, 1 << 30))
            local_rng = np.random.default_rng(sub_seed)
            _, mu_c, sigma_c = corrupter(returns, mu_clean, sigma_clean, level, local_rng)

            c_res = classical.solve_classical(mu_c, sigma_c, k, risk_aversion)
            c_ret, c_var = _eval_selection(c_res["selection"], k, mu_clean, sigma_clean)
            c_rets.append(c_ret)
            c_vars.append(c_var)
            if c_res["selection"] == base_classical["selection"]:
                c_match += 1

            q_res = quantum.solve_quantum(
                mu_c, sigma_c, k,
                mu_eval=mu_clean, sigma_eval=sigma_clean,
                risk_aversion=risk_aversion, reps=qaoa_reps, shots=qaoa_shots, seed=sub_seed,
            )
            q_ret, q_var = _eval_selection(q_res["selection"], k, mu_clean, sigma_clean)
            q_rets.append(q_ret)
            q_vars.append(q_var)
            if q_res["selection"] == base_quantum["selection"]:
                q_match += 1

        classical_levels.append({
            "level": float(level),
            "ret_mean": float(np.mean(c_rets)),
            "ret_std": float(np.std(c_rets)),
            "var_mean": float(np.mean(c_vars)),
            "var_std": float(np.std(c_vars)),
            "stability": c_match / n_trials,
        })
        quantum_levels.append({
            "level": float(level),
            "ret_mean": float(np.mean(q_rets)),
            "ret_std": float(np.std(q_rets)),
            "var_mean": float(np.mean(q_vars)),
            "var_std": float(np.std(q_vars)),
            "stability": q_match / n_trials,
        })

    return {
        "corruption_type": corruption_type,
        "levels": [float(x) for x in levels],
        "classical": classical_levels,
        "quantum": quantum_levels,
        "baseline": {
            "classical": base_classical,
            "quantum": base_quantum,
        },
    }
