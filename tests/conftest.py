import numpy as np
import pandas as pd
import pytest


@pytest.fixture
def monthly() -> pd.DataFrame:
    """合成月資料，只供單元測試使用；含一個無調查月份。"""
    rng = np.random.default_rng(0)
    months = pd.period_range("2015-02", "2025-11", freq="M").astype(str)
    n = len(months)
    season = np.sin(2 * np.pi * np.arange(n) / 12)
    frame = pd.DataFrame(
        {
            "month": months,
            "BI": np.exp(season + rng.normal(0, 0.3, n)),
            "HI": np.exp(season + rng.normal(0, 0.3, n)),
            "CI": np.exp(season + rng.normal(0, 0.3, n)),
            "households_surveyed": 1000,
            "temp_mean": 25 + 5 * season + rng.normal(0, 1, n),
            "rh_mean": 75 + 5 * season + rng.normal(0, 2, n),
            "precip_sum": 100 + 80 * season + rng.normal(0, 20, n),
        }
    )
    frame.loc[9, ["BI", "HI", "CI"]] = np.nan
    return frame
