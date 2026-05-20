"""FastAPI backend for the Quantum Portfolio Lab dashboard."""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from core import corruption, data
from core.experiment import run_sweep

ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "static"

app = FastAPI(title="Quantum Portfolio Lab")
app.mount("/static", StaticFiles(directory=STATIC), name="static")


@app.get("/")
def root():
    return FileResponse(STATIC / "index.html")


@app.get("/api/tickers")
def tickers():
    return {"tickers": data.DEFAULT_TICKERS, "corruption_types": list(corruption.CORRUPTERS.keys())}


class ExperimentRequest(BaseModel):
    tickers: Optional[List[str]] = None
    k: int = Field(4, ge=2, le=8)
    corruption_type: str = "return_noise"
    levels: Optional[List[float]] = None
    n_trials: int = Field(5, ge=1, le=40)
    risk_aversion: float = 1.0
    qaoa_reps: int = Field(1, ge=1, le=3)
    qaoa_shots: int = Field(256, ge=64, le=2048)


@lru_cache(maxsize=4)
def _returns_cached(tickers_key: str):
    tickers = tickers_key.split(",") if tickers_key else None
    df = data.get_returns(tickers)
    mu, sigma = data.mu_sigma(df)
    return df, mu, sigma


@app.get("/api/data-info")
def data_info():
    tickers = data.DEFAULT_TICKERS
    df, mu, sigma = _returns_cached(",".join(tickers))
    return {
        "tickers": tickers,
        "rows": int(df.shape[0]),
        "start": str(df.index[0].date()),
        "end": str(df.index[-1].date()),
        "source": "Yahoo Finance (yfinance)" if not data._SYNTHETIC_USED else "Synthetic fallback",
        "mu_annual": {t: float(m) for t, m in zip(tickers, mu.tolist())},
    }


@app.post("/api/run-experiment")
def run_experiment(req: ExperimentRequest):
    if req.corruption_type not in corruption.CORRUPTERS:
        raise HTTPException(400, f"unknown corruption_type {req.corruption_type!r}")
    tickers = req.tickers or data.DEFAULT_TICKERS
    if not (2 <= len(tickers) <= 12):
        raise HTTPException(400, "pick between 2 and 12 tickers")
    if req.k >= len(tickers):
        raise HTTPException(400, "k must be smaller than the ticker count")

    levels = req.levels or corruption.DEFAULT_LEVELS[req.corruption_type]
    df, mu, sigma = _returns_cached(",".join(tickers))

    result = run_sweep(
        returns=df,
        mu_clean=mu,
        sigma_clean=sigma,
        k=req.k,
        corruption_type=req.corruption_type,
        levels=list(levels),
        n_trials=req.n_trials,
        risk_aversion=req.risk_aversion,
        qaoa_reps=req.qaoa_reps,
        qaoa_shots=req.qaoa_shots,
    )
    result["tickers"] = tickers
    result["clean_mu"] = mu.tolist()
    return result
