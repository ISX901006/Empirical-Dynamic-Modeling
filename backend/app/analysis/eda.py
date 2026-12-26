"""探索性資料分析：每項檢查都對應一個建模決定。

scope="development" 只使用樣本外評估開始之前的月份，避免看著測試期做決定。
"""
from __future__ import annotations

import warnings
from typing import Any, Literal

import numpy as np
import pandas as pd
from scipy.signal import detrend
from statsmodels.stats.outliers_influence import variance_inflation_factor
from statsmodels.tsa.seasonal import STL
from statsmodels.tsa.stattools import acf, adfuller, kpss, pacf

from .baseline import MIN_TRAIN_MONTHS
from .edm import TARGET, WEATHER, calendar_month, prepare_frame

Scope = Literal["development", "full"]
MAX_LAG = 6
ACF_LAGS = 18
HISTOGRAM_BINS = 12
OUTLIER_Z = 3.5
COLUMNS = ["BI", *WEATHER.values(), "households_surveyed"]


def variable_profile(data: pd.DataFrame) -> list[dict[str, Any]]:
    rows = []
    for column in COLUMNS:
        values = data[column].dropna()
        low, middle, high = values.quantile([0.25, 0.5, 0.75])
        rows.append(
            {
                "variable": column,
                "n": len(values),
                "missing": int(data[column].isna().sum()),
                "mean": values.mean(),
                "sd": values.std(),
                "min": values.min(),
                "q1": low,
                "median": middle,
                "q3": high,
                "max": values.max(),
                "skew": values.skew(),
            }
        )
    return [
        {k: v if isinstance(v, str) else (float(v) if np.isfinite(v) else None) for k, v in row.items()}
        for row in rows
    ]


def histogram(values: pd.Series) -> dict[str, Any]:
    counts, edges = np.histogram(values.dropna(), bins=HISTOGRAM_BINS)
    return {"counts": counts.tolist(), "edges": edges.tolist(), "skew": float(values.skew())}


def monthly_quantiles(data: pd.DataFrame, column: str) -> list[list[float]]:
    """1 至 12 月的最小值、四分位數與最大值，供盒鬚圖使用。"""
    grouped = data[column].groupby(calendar_month(data["month"]))
    return grouped.quantile([0, 0.25, 0.5, 0.75, 1]).unstack().reindex(range(1, 13)).to_numpy().tolist()


def contiguous(data: pd.DataFrame) -> pd.DataFrame:
    """缺月之後的連續區段；STL、ADF 與 ACF 不接受缺值，這裡不插補。"""
    gaps = np.flatnonzero(data["BI"].isna())
    return data.iloc[gaps[-1] + 1 :] if len(gaps) else data


def decomposition(data: pd.DataFrame) -> dict[str, Any]:
    """STL 分解與 Hyndman 的趨勢／季節強度（0 至 1）。"""
    y = np.log1p(data["BI"].to_numpy())
    fit = STL(y, period=12).fit()
    spread = fit.resid.var()
    center = np.median(fit.resid)
    mad = np.median(np.abs(fit.resid - center)) * 1.4826
    outliers = np.abs(fit.resid - center) / mad > OUTLIER_Z
    return {
        "months": data["month"].tolist(),
        "observed": y.tolist(),
        "trend": fit.trend.tolist(),
        "seasonal": fit.seasonal.tolist(),
        "residual": fit.resid.tolist(),
        "trend_strength": float(max(0, 1 - spread / (fit.trend + fit.resid).var())),
        "seasonal_strength": float(max(0, 1 - spread / (fit.seasonal + fit.resid).var())),
        "outlier_months": data["month"][outliers].tolist(),
    }


def stationarity(values: np.ndarray, label: str) -> dict[str, Any]:
    """ADF 虛無假設為有單根，KPSS 為平穩；兩者方向相反，合併判讀。"""
    adf_p = float(adfuller(values, autolag="AIC", result_object=False)[1])
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")  # KPSS p 值超出查表範圍時只會回報邊界值
        kpss_p = float(kpss(values, regression="c", nlags="auto")[1])
    if adf_p < 0.05 and kpss_p >= 0.05:
        verdict = "兩項檢定都支持平穩"
    elif adf_p >= 0.05 and kpss_p < 0.05:
        verdict = "兩項檢定都指向非平穩"
    else:
        verdict = "兩項檢定不一致，無法下定論"
    return {"series": label, "adf_p": adf_p, "kpss_p": kpss_p, "n": len(values), "verdict": verdict}


def autocorrelation(values: np.ndarray) -> dict[str, Any]:
    lags = min(ACF_LAGS, len(values) // 2 - 1)
    return {
        "acf": acf(values, nlags=lags)[1:].tolist(),
        "pacf": pacf(values, nlags=lags, method="ywm")[1:].tolist(),
        "band": 1.96 / np.sqrt(len(values)),
    }


def lagged_correlation(driver: np.ndarray, target: np.ndarray, lag: int) -> dict[str, float]:
    """driver 領先 lag 個月的相關；顯著界線以自相關修正有效樣本數（Bartlett）。"""
    x, y = driver[: len(driver) - lag], target[lag:]
    span = len(x) // 4
    product = acf(x, nlags=span)[1:] * acf(y, nlags=span)[1:]
    inflation = max(1.0, 1 + 2 * float((product * (1 - np.arange(1, span + 1) / len(x))).sum()))
    effective = len(x) / inflation
    return {
        "lag": lag,
        "r": float(np.corrcoef(x, y)[0, 1]),
        "band": float(1.96 / np.sqrt(effective)),
        "n_effective": float(effective),
    }


def collinearity(frame: pd.DataFrame) -> dict[str, Any]:
    columns = list(WEATHER.values())
    values = frame[columns]
    design = np.column_stack([np.ones(len(values)), values])
    return {
        "variables": columns,
        "correlation": values.corr(method="spearman").to_numpy().tolist(),
        "vif": [float(variance_inflation_factor(design, i + 1)) for i in range(len(columns))],
    }


def effort_correlation(data: pd.DataFrame) -> float | None:
    """努力量固定時相關係數沒有定義。"""
    if data["households_surveyed"].nunique() < 2:
        return None
    return float(data["BI"].corr(data["households_surveyed"], method="spearman"))


def report(monthly: pd.DataFrame, scope: Scope) -> dict[str, Any]:
    data = monthly.iloc[:MIN_TRAIN_MONTHS] if scope == "development" else monthly
    segment = contiguous(data)
    anomaly = prepare_frame(data, True)
    clean = anomaly.iloc[len(data) - len(segment) :]
    target = clean[TARGET].to_numpy()
    y = np.log1p(segment["BI"].to_numpy())
    detrended = {name: detrend(clean[name].to_numpy()) for name in (TARGET, *WEATHER.values())}
    return {
        "scope": scope,
        "period": [data["month"].iloc[0], data["month"].iloc[-1]],
        "segment": [segment["month"].iloc[0], segment["month"].iloc[-1]],
        "n": len(data),
        "n_segment": len(segment),
        "profile": variable_profile(data),
        "histograms": {"raw": histogram(data["BI"]), "log1p": histogram(np.log1p(data["BI"]))},
        "seasonality": {c: monthly_quantiles(data, c) for c in ("BI", *WEATHER.values())},
        "decomposition": decomposition(segment),
        "stationarity": [
            stationarity(y, "log1p(BI)"),
            stationarity(target, "去季節化 anomaly"),
            stationarity(y[12:] - y[:-12], "12 個月季節差分"),
        ],
        "autocorrelation": autocorrelation(target),
        "lags": {
            column: [
                lagged_correlation(detrended[column], detrended[TARGET], lag)
                for lag in range(MAX_LAG + 1)
            ]
            for column in WEATHER.values()
        },
        "collinearity": collinearity(anomaly),
        "effort_correlation": effort_correlation(data),
    }
