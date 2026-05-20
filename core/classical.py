"""Classical Markowitz selection.

We solve the *binary* selection problem (pick exactly k of n assets) so the
output is directly comparable to QAOA's bitstring. For n ≤ 16 we just
enumerate every subset of size k — exact and fast.
"""
from __future__ import annotations

from itertools import combinations
from typing import List

import numpy as np


def portfolio_metrics(weights: np.ndarray, mu: np.ndarray, sigma: np.ndarray):
    expected = float(weights @ mu)
    variance = float(weights @ sigma @ weights)
    return expected, variance


def solve_classical(
    mu: np.ndarray,
    sigma: np.ndarray,
    k: int,
    risk_aversion: float = 1.0,
) -> dict:
    """Pick k assets maximising μᵀw − q·wᵀΣw with equal weight 1/k on selected.

    Returns a dict with selection (bitstring), tickers indices, weights, metrics.
    """
    n = len(mu)
    best_score = -np.inf
    best_subset: tuple[int, ...] | None = None

    for subset in combinations(range(n), k):
        w = np.zeros(n)
        w[list(subset)] = 1.0 / k
        ret, var = portfolio_metrics(w, mu, sigma)
        score = ret - risk_aversion * var
        if score > best_score:
            best_score = score
            best_subset = subset

    assert best_subset is not None
    weights = np.zeros(n)
    weights[list(best_subset)] = 1.0 / k
    expected, variance = portfolio_metrics(weights, mu, sigma)
    selection = [1 if i in best_subset else 0 for i in range(n)]
    return {
        "selection": selection,
        "indices": list(best_subset),
        "weights": weights.tolist(),
        "expected_return": expected,
        "variance": variance,
        "score": best_score,
    }
