"""樣本外評估：所有模型共用同一組測試月、指標與不確定性估計。"""
from __future__ import annotations

import numpy as np
import pandas as pd
from statsmodels.stats.diagnostic import acorr_ljungbox

REFERENCE = "seasonal_naive"
BLOCK_MONTHS = 6
BOOTSTRAPS = 5000
SEED = 42


def bootstrap_mean_interval(values: np.ndarray) -> tuple[float, float]:
    """移動區塊 bootstrap 的 95% 區間；區塊保留誤差的短期自相關。"""
    n = len(values)
    rng = np.random.default_rng(SEED)
    blocks = int(np.ceil(n / BLOCK_MONTHS))
    starts = rng.integers(0, n - BLOCK_MONTHS + 1, (BOOTSTRAPS, blocks))
    index = (starts[:, :, None] + np.arange(BLOCK_MONTHS)).reshape(BOOTSTRAPS, -1)[:, :n]
    low, high = np.quantile(values[index].mean(axis=1), [0.025, 0.975])
    return float(low), float(high)


def score(predictions: pd.DataFrame, models: dict[str, str]) -> list[dict]:
    """依 MAE 排序。difference 為與季節 naive 的逐月絕對誤差差，負值代表較準。"""
    actual = predictions["actual"]
    reference = (predictions[REFERENCE] - actual).abs()
    scores = []
    for model, label in models.items():
        error = predictions[model] - actual
        absolute = error.abs()
        difference = (absolute - reference).to_numpy()
        interval = None if model == REFERENCE else bootstrap_mean_interval(difference)
        scores.append(
            {
                "model": model,
                "label": label,
                "mae_log": float(absolute.mean()),
                "rmse_log": float(np.sqrt((error**2).mean())),
                "bias_log": float(error.mean()),
                "mae_bi": float((np.expm1(predictions[model]) - np.expm1(actual)).abs().mean()),
                "skill": float(1 - absolute.mean() / reference.mean()),
                "difference": float(difference.mean()),
                "difference_ci": interval,
                "residual_acf1": float(error.autocorr(1)),
                "ljung_box_p": float(acorr_ljungbox(error, lags=[12])["lb_pvalue"].iloc[0]),
            }
        )
    return sorted(scores, key=lambda item: item["mae_log"])
