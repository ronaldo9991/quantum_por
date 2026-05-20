"""Four corruption operators applied to (returns_df, mu, sigma)."""
from __future__ import annotations

from typing import Tuple

import numpy as np
import pandas as pd


def _recompute(returns: pd.DataFrame) -> Tuple[np.ndarray, np.ndarray]:
    mu = returns.mean().values * 252.0
    sigma = returns.cov().values * 252.0
    return mu, sigma


def add_return_noise(
    returns: pd.DataFrame,
    mu: np.ndarray,
    sigma: np.ndarray,
    intensity: float,
    rng: np.random.Generator,
) -> Tuple[pd.DataFrame, np.ndarray, np.ndarray]:
    """Add Gaussian noise (std = intensity, annualised) directly to μ."""
    mu_c = mu + rng.normal(0.0, intensity, size=mu.shape)
    return returns, mu_c, sigma


def drop_observations(
    returns: pd.DataFrame,
    mu: np.ndarray,
    sigma: np.ndarray,
    intensity: float,
    rng: np.random.Generator,
) -> Tuple[pd.DataFrame, np.ndarray, np.ndarray]:
    """Randomly NaN-out `intensity` fraction of cells, then recompute μ, Σ."""
    intensity = float(np.clip(intensity, 0.0, 0.95))
    if intensity <= 0.0:
        return returns, mu, sigma
    mask = rng.random(returns.shape) < intensity
    df = returns.copy()
    df[mask] = np.nan
    df = df.dropna(how="all")
    mu_c, sigma_c = _recompute(df.fillna(df.mean()))
    return df, mu_c, sigma_c


def inject_outliers(
    returns: pd.DataFrame,
    mu: np.ndarray,
    sigma: np.ndarray,
    intensity: float,
    rng: np.random.Generator,
) -> Tuple[pd.DataFrame, np.ndarray, np.ndarray]:
    """Inject fat-tail shocks (size ≈ intensity) on a few random rows/cols."""
    df = returns.copy()
    if intensity <= 0.0:
        return df, mu, sigma
    n_rows, n_cols = df.shape
    n_shocks = max(1, int(0.02 * n_rows * n_cols))
    for _ in range(n_shocks):
        r = rng.integers(0, n_rows)
        c = rng.integers(0, n_cols)
        sign = rng.choice([-1.0, 1.0])
        df.iat[r, c] = sign * intensity
    mu_c, sigma_c = _recompute(df)
    return df, mu_c, sigma_c


def corrupt_covariance(
    returns: pd.DataFrame,
    mu: np.ndarray,
    sigma: np.ndarray,
    intensity: float,
    rng: np.random.Generator,
) -> Tuple[pd.DataFrame, np.ndarray, np.ndarray]:
    """Blend Σ with a scaled identity: Σ_c = (1-α)Σ + α·diag·I.

    α = intensity (clipped to [0, 1]). At α=1 Σ becomes uncorrelated.
    """
    alpha = float(np.clip(intensity, 0.0, 1.0))
    diag = np.eye(len(mu)) * float(np.mean(np.diag(sigma)))
    sigma_c = (1.0 - alpha) * sigma + alpha * diag
    return returns, mu, sigma_c


CORRUPTERS = {
    "return_noise": add_return_noise,
    "missing_data": drop_observations,
    "outliers": inject_outliers,
    "covariance_error": corrupt_covariance,
}

# Sensible default intensity sweeps per corruption type.
DEFAULT_LEVELS = {
    "return_noise": [0.0, 0.01, 0.02, 0.05, 0.10, 0.20],
    "missing_data": [0.0, 0.05, 0.10, 0.25, 0.50, 0.75],
    "outliers": [0.0, 0.05, 0.10, 0.20, 0.40, 0.80],
    "covariance_error": [0.0, 0.1, 0.25, 0.5, 0.75, 1.0],
}
