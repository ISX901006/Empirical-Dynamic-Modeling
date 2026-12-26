import numpy as np
import pandas as pd
import pyEDM
import pytest

from app.analysis import baseline, evaluation, nonlinear


def logistic_map(n: int = 120) -> np.ndarray:
    x = np.empty(n)
    x[0] = 0.4
    for t in range(n - 1):
        x[t + 1] = 3.8 * x[t] * (1 - x[t])
    return x


def linear_ar(n: int = 120) -> np.ndarray:
    rng = np.random.default_rng(3)
    x = np.zeros(n)
    for t in range(1, n):
        x[t] = 0.7 * x[t - 1] + rng.normal()
    return x


@pytest.mark.parametrize("theta", [0.0, 1.0, 3.0])
def test_smap_matches_pyedm(theta):
    values, E = linear_ar(), 3
    frame = pd.DataFrame({"time": np.arange(1, len(values) + 1), "x": values})
    span = f"1 {len(values)}"
    theirs = pyEDM.SMap(
        dataFrame=frame, columns="x", target="x", lib=span, pred=span, E=E, Tp=1, theta=theta
    )["predictions"].dropna(subset=["Observations", "Predictions"])["Predictions"]
    states, target = nonlinear.embed(values, E)[E - 1 : -1], values[E:]
    distance = nonlinear.exclude_neighbors(nonlinear.distances(states, states), 0)
    ours = nonlinear.smap_predict(states, target, states, distance, theta)
    assert np.allclose(ours, theirs.to_numpy(), atol=1e-7)


def test_nonlinearity_test_separates_chaos_from_linear_noise(monkeypatch):
    monkeypatch.setattr(nonlinear, "NONLINEARITY_SURROGATES", 99)
    assert nonlinear.nonlinearity_test(logistic_map(), 2)["p_value"] <= 0.05
    assert nonlinear.nonlinearity_test(linear_ar(), 2)["p_value"] > 0.05


def test_training_pairs_never_bridge_a_missing_month():
    values = np.array([1.0, 2.0, np.nan, 4.0, 5.0, 6.0])
    states, target = nonlinear.training_pairs(nonlinear.embed(values, 2), values)
    assert states.tolist() == [[5.0, 4.0]]
    assert target.tolist() == [6.0]


def test_nonlinear_forecasts_never_use_future_data(monthly):
    before = nonlinear.rolling_predictions(monthly)
    changed = monthly.copy()
    changed.loc[100:, ["BI", "temp_mean", "rh_mean", "precip_sum"]] = 999.0
    after = nonlinear.rolling_predictions(changed)
    rows = before["month"] <= monthly["month"].iloc[100]
    pd.testing.assert_frame_equal(before[rows], after[rows])


def test_score_uses_seasonal_naive_as_reference():
    actual = np.random.default_rng(0).normal(1, 0.2, 40)
    predictions = pd.DataFrame(
        {"actual": actual, "seasonal_naive": actual + 0.2, "persistence": actual + 0.1}
    )
    best, reference = evaluation.score(
        predictions, {name: baseline.MODELS[name] for name in ("seasonal_naive", "persistence")}
    )
    assert best["model"] == "persistence"
    assert best["skill"] == pytest.approx(0.5)
    assert best["difference_ci"] == pytest.approx((-0.1, -0.1))
    assert reference["difference_ci"] is None
