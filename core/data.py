"""Load historical daily returns for a small stock universe.

Caches to CSV on disk so the app works offline after the first fetch.
"""
from __future__ import annotations

import os
from pathlib import Path
from typing import List, Tuple

import numpy as np
import pandas as pd

DEFAULT_TICKERS: List[str] = [
    "AAPL", "MSFT", "GOOGL", "AMZN", "JPM",
    "JNJ", "XOM", "PG", "KO", "NVDA",
]

CACHE_DIR = Path(__file__).resolve().parent.parent / "data_cache"
CACHE_DIR.mkdir(exist_ok=True)

# Set to True whenever we fall back to synthetic data so the UI can flag it.
_SYNTHETIC_USED = False


def _cache_path(tickers: List[str], period: str) -> Path:
    key = "_".join(sorted(tickers)) + f"__{period}"
    return CACHE_DIR / f"{key}.csv"


def fetch_returns(
    tickers: List[str] | None = None,
    period: str = "1y",
) -> pd.DataFrame:
    """Return a DataFrame of daily simple returns, columns = tickers."""
    tickers = list(tickers) if tickers else list(DEFAULT_TICKERS)
    cache = _cache_path(tickers, period)
    if cache.exists():
        df = pd.read_csv(cache, index_col=0, parse_dates=True)
        return df[tickers].dropna()

    import yfinance as yf  # lazy import

    raw = yf.download(
        tickers=tickers,
        period=period,
        interval="1d",
        auto_adjust=True,
        progress=False,
        group_by="ticker",
        threads=False,
    )

    closes = pd.DataFrame()
    for t in tickers:
        try:
            closes[t] = raw[t]["Close"] if isinstance(raw.columns, pd.MultiIndex) else raw["Close"]
        except (KeyError, TypeError):
            # single ticker case
            closes[t] = raw["Close"]

    closes = closes.dropna(how="any")
    returns = closes.pct_change().dropna()
    returns.to_csv(cache)
    return returns[tickers]


def mu_sigma(returns: pd.DataFrame) -> Tuple[np.ndarray, np.ndarray]:
    """Return (mean-return vector, covariance matrix) — annualised (252 days)."""
    mu = returns.mean().values * 252.0
    sigma = returns.cov().values * 252.0
    return mu, sigma


def synthetic_returns(tickers: List[str] | None = None, n_days: int = 252, seed: int = 0) -> pd.DataFrame:
    """Fallback when yfinance is unreachable. Generates plausible daily returns."""
    tickers = list(tickers) if tickers else list(DEFAULT_TICKERS)
    rng = np.random.default_rng(seed)
    n = len(tickers)
    # plausible annualised drifts 4%-18%, vols 15%-40%
    drifts = rng.uniform(0.04, 0.18, n) / 252.0
    vols = rng.uniform(0.15, 0.40, n) / np.sqrt(252.0)
    # mild correlation
    L = np.eye(n) * 0.7 + 0.3
    L = np.linalg.cholesky(L)
    z = rng.standard_normal((n_days, n)) @ L.T
    rets = drifts + vols * z
    dates = pd.bdate_range(end=pd.Timestamp.today(), periods=n_days)
    return pd.DataFrame(rets, index=dates, columns=tickers)


def get_returns(tickers: List[str] | None = None, period: str = "1y") -> pd.DataFrame:
    """Try yfinance, fall back to synthetic data on any failure."""
    global _SYNTHETIC_USED
    try:
        df = fetch_returns(tickers, period)
        if len(df) < 30:
            raise ValueError("too few rows from yfinance")
        _SYNTHETIC_USED = False
        return df
    except Exception as e:  # noqa: BLE001
        print(f"[data] yfinance failed ({e!r}); using synthetic returns")
        _SYNTHETIC_USED = True
        return synthetic_returns(tickers)
