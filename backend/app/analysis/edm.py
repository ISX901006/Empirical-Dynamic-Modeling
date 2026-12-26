"""Empirical Dynamic Modeling：去季節化、Simplex 與 CCM。

方向約定：pyEDM 欄名 "A:B" 是「用 A 的流形預測 B」。
若天氣影響蚊群，蚊群流形會留有天氣訊息，所以正確方向是 log_bi -> 天氣。
"""
from __future__ import annotations

import threading
from dataclasses import dataclass

import numpy as np
import pandas as pd
import pyEDM
from scipy.spatial import KDTree

SEED = 42
DEFAULT_E = 3
E_RANGE = (2, 5)
LIB_SIZES = [20, 40, 60, 80, 100, 120]
CCM_SAMPLES = 100
MAX_SIMPLEX_E = 8
SURROGATES = 5000
TARGET = "log_bi"
WEATHER = {"precip": "precip_sum", "temp": "temp_mean", "rh": "rh_mean"}

# pyEDM.CCM 以模組層級的全域變數傳遞資料，並行呼叫會互相覆寫。
_PYEDM_LOCK = threading.Lock()


@dataclass(frozen=True)
class SurrogateTest:
    observed: float
    p_value: float
    null_95: float
    surrogates: int


def calendar_month(month: pd.Series) -> pd.Series:
    return month.str.slice(5, 7).astype(int)


def deseasonalize(values: pd.Series, month: pd.Series) -> pd.Series:
    """減去各曆月平均；缺值維持缺值。"""
    return values - values.groupby(calendar_month(month)).transform("mean")


def prepare_frame(monthly: pd.DataFrame, deseasonalized: bool) -> pd.DataFrame:
    """建立 pyEDM 輸入：第一欄為等距時間索引。"""
    monthly = monthly.reset_index(drop=True)
    series = {TARGET: np.log1p(monthly["BI"])}
    series |= {column: monthly[column] for column in WEATHER.values()}
    if deseasonalized:
        series = {name: deseasonalize(v, monthly["month"]) for name, v in series.items()}
    return pd.DataFrame({"time": np.arange(1, len(monthly) + 1), **series})


def cross_map(
    frame: pd.DataFrame, effect: str, driver: str, E: int, lib_sizes: list[int], samples: int
) -> pd.DataFrame:
    """回傳 lib_size、correct（effect 流形預測 driver）、reverse 三欄。"""
    with _PYEDM_LOCK:
        result = pyEDM.CCM(
            dataFrame=frame[["time", effect, driver]],
            columns=effect,
            target=driver,
            libSizes=list(lib_sizes),
            sample=samples,
            E=E,
            Tp=0,
            tau=-1,
            seed=SEED,
            parallel=False,
        )
    return pd.DataFrame(
        {
            "lib_size": result["LibSize"].astype(int),
            "correct": result[f"{effect}:{driver}"],
            "reverse": result[f"{driver}:{effect}"],
        }
    )


def phase_surrogates(values: np.ndarray, count: int, rng: np.random.Generator) -> np.ndarray:
    """保留功率頻譜、隨機化相位（Ebisuzaki 1997）；回傳 (時間, count)。"""
    n = len(values)
    spectrum = np.fft.rfft(values - values.mean())[:, None]
    phases = rng.uniform(0, 2 * np.pi, (len(spectrum), count))
    randomized = np.abs(spectrum) * np.exp(1j * phases)
    randomized[0] = 0
    if n % 2 == 0:
        randomized[-1] = np.sqrt(2) * np.abs(spectrum[-1]) * np.cos(phases[-1])
    return np.fft.irfft(randomized, n, axis=0)


def cross_map_weights(effect: np.ndarray, E: int) -> tuple[np.ndarray, np.ndarray]:
    """全 library 的 simplex 權重矩陣（排除自身）與有效時間索引。

    鄰居只由 effect 的流形決定，因此對任何 driver 的預測都是同一個線性運算，
    可一次算完所有替代序列。與 pyEDM 的一致性見 tests/test_edm.py。
    """
    lagged = np.column_stack([np.roll(effect, lag) for lag in range(E)])
    lagged[: E - 1] = np.nan
    times = np.flatnonzero(~np.isnan(lagged).any(axis=1))
    points = lagged[times]
    distance, neighbor = KDTree(points).query(points, k=E + 2)
    weights = np.zeros((len(points), len(points)))
    for row in range(len(points)):
        keep = np.flatnonzero(neighbor[row] != row)[: E + 1]
        d = distance[row, keep]
        w = np.exp(-d / d[0]) if d[0] > 0 else (d == 0).astype(float)
        weights[row, neighbor[row, keep]] = w / w.sum()
    return weights, times


def column_correlation(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    a, b = a - a.mean(axis=0), b - b.mean(axis=0)
    return (a * b).sum(axis=0) / np.sqrt((a**2).sum(axis=0) * (b**2).sum(axis=0))


def surrogate_test(frame: pd.DataFrame, driver: str, E: int) -> SurrogateTest:
    """正確方向在全 library 的 ρ，與相位隨機化天氣序列比較（單尾）。"""
    weights, times = cross_map_weights(frame[TARGET].to_numpy(), E)
    values = frame[driver].to_numpy()
    surrogates = phase_surrogates(values, SURROGATES, np.random.default_rng(SEED))
    candidates = np.column_stack([values, surrogates])[times]
    rho = column_correlation(weights @ candidates, candidates)
    observed, null = float(rho[0]), rho[1:]
    p_value = (1 + int((null >= observed).sum())) / (SURROGATES + 1)
    return SurrogateTest(observed, p_value, float(np.quantile(null, 0.95)), SURROGATES)


def simplex_scan(frame: pd.DataFrame, column: str = TARGET) -> list[dict[str, float]]:
    """E=1..8 的一步預測技巧；pyEDM 在 lib=pred 時採 leave-one-out。"""
    span = f"1 {len(frame)}"
    scan = []
    for E in range(1, MAX_SIMPLEX_E + 1):
        with _PYEDM_LOCK:
            forecast = pyEDM.Simplex(
                dataFrame=frame[["time", column]],
                columns=column,
                target=column,
                lib=span,
                pred=span,
                E=E,
                Tp=1,
            )
        pairs = forecast[["Observations", "Predictions"]].dropna()
        scan.append({"E": E, "rho": float(pairs.corr().iloc[0, 1]), "n": len(pairs)})
    return scan
