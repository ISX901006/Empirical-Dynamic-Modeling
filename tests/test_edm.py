import numpy as np
import pandas as pd
import pyEDM
import pytest

from app.analysis import baseline, edm
from app.analysis.interpretation import interpret


def coupled_logistic(n: int = 130) -> pd.DataFrame:
    """driver 單向影響 effect（Sugihara et al. 2012 的耦合 logistic map）。"""
    x, y = np.empty(n + 100), np.empty(n + 100)
    x[0], y[0] = 0.4, 0.2
    for t in range(n + 99):
        x[t + 1] = x[t] * (3.8 - 3.8 * x[t])
        y[t + 1] = y[t] * (3.5 - 3.5 * y[t] - 0.1 * x[t])
    return pd.DataFrame({"time": np.arange(1, n + 1), "driver": x[100:], "effect": y[100:]})


def test_ccm_correct_direction_is_effect_manifold_predicting_driver():
    curve = edm.cross_map(coupled_logistic(), "effect", "driver", 2, [20, 60, 120], 30)
    last = curve.iloc[-1]
    assert last["correct"] > last["reverse"] + 0.2
    assert last["correct"] > curve["correct"].iloc[0]


def test_ccm_is_reproducible(monthly):
    frame = edm.prepare_frame(monthly, True)
    first, second = (edm.cross_map(frame, edm.TARGET, "rh_mean", 3, [20, 120], 20) for _ in "ab")
    pd.testing.assert_frame_equal(first, second)


def test_deseasonalized_calendar_means_are_zero_and_gap_is_kept(monthly):
    values = np.log1p(monthly["BI"])
    anomaly = edm.deseasonalize(values, monthly["month"])
    means = anomaly.groupby(edm.calendar_month(monthly["month"])).mean()
    assert np.allclose(means, 0)
    assert anomaly.isna().tolist() == values.isna().tolist()


@pytest.mark.parametrize("E", [2, 3, 5])
def test_vectorized_cross_map_matches_pyedm(monthly, E):
    frame = edm.prepare_frame(monthly, True)
    weights, times = edm.cross_map_weights(frame[edm.TARGET].to_numpy(), E)
    driver = frame["rh_mean"].to_numpy()[times][:, None]
    ours = edm.column_correlation(weights @ driver, driver)[0]
    theirs = edm.cross_map(frame, edm.TARGET, "rh_mean", E, [len(times)], 1)["correct"].iloc[0]
    assert ours == pytest.approx(theirs, abs=1e-10)


def test_surrogates_preserve_spectrum():
    values = np.random.default_rng(1).normal(size=131)
    surrogate = edm.phase_surrogates(values, 1, np.random.default_rng(2))[:, 0]
    assert np.allclose(np.abs(np.fft.rfft(surrogate))[1:], np.abs(np.fft.rfft(values))[1:])


def curve(correct, reverse):
    return pd.DataFrame({"lib_size": [20, 120], "correct": correct, "reverse": reverse})


@pytest.mark.parametrize(
    "deseasonalized, table, p, level",
    [
        (False, curve([0.2, 0.2], [0.3, 0.4]), None, "warning"),
        (False, curve([0.2, 0.7], [0.3, 0.4]), None, "warning"),
        (True, curve([0.1, 0.3], [0.0, 0.0]), 0.01, "supportive"),
        (True, curve([0.1, 0.3], [0.0, 0.0]), 0.20, "neutral"),
        (True, curve([0.3, 0.2], [0.0, 0.0]), 0.01, "neutral"),
        (True, curve([0.0, 0.1], [0.1, 0.2]), 0.01, "neutral"),
    ],
)
def test_interpretation_is_conservative(deseasonalized, table, p, level):
    result = interpret("rh", table, deseasonalized, p)
    assert result["level"] == level
    assert "證明因果" not in result["title"] + result["text"]


def test_baseline_never_uses_future_data(monthly):
    before = baseline.rolling_predictions(monthly)
    changed = monthly.copy()
    changed.loc[100:, "BI"] = 999.0
    changed.loc[101:, ["temp_mean", "rh_mean", "precip_sum"]] = 999.0
    after = baseline.rolling_predictions(changed)
    models = list(baseline.MODELS)
    rows = before["month"] < monthly["month"].iloc[100]
    pd.testing.assert_frame_equal(before.loc[rows, models], after.loc[rows, models])


def test_pyedm_version_is_pinned():
    assert pyEDM.__version__ == "2.6.0"
