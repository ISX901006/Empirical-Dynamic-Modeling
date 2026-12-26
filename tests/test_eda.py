import json

import numpy as np
import pandas as pd
import pytest

from app.analysis import eda, profiling
from app.analysis.baseline import MIN_TRAIN_MONTHS


def test_development_scope_ignores_the_test_period(monthly):
    changed = monthly.copy()
    changed.loc[MIN_TRAIN_MONTHS:, "BI"] = 999.0
    assert eda.report(monthly, "development") == eda.report(changed, "development")


@pytest.mark.parametrize("scope", ["development", "full"])
def test_report_is_valid_json_and_starts_after_the_gap(monthly, scope):
    report = eda.report(monthly, scope)
    json.dumps(report, allow_nan=False)
    assert report["segment"][0] == "2015-12"


def test_lagged_correlation_finds_the_true_lag():
    driver = np.random.default_rng(0).normal(size=120)
    target = np.roll(driver, 2)
    result = [eda.lagged_correlation(driver, target, lag) for lag in range(4)]
    assert max(result, key=lambda item: item["r"])["lag"] == 2


def test_autocorrelation_widens_the_significance_band():
    walk = np.cumsum(np.random.default_rng(0).normal(size=(120, 2)), axis=0)
    result = eda.lagged_correlation(walk[:, 0], walk[:, 1], 0)
    assert result["n_effective"] < 120
    assert result["band"] > 1.96 / np.sqrt(120)


def test_survey_profile_panel_keeps_only_villages_seen_every_year():
    silver = pd.DataFrame(
        {
            "survey_date": pd.to_datetime(["2020-01-01", "2021-01-01", "2021-02-01"]),
            "district_code": "1",
            "village": ["甲里", "甲里", "乙里"],
            "households_surveyed": 50,
            "positive_total": [5, 0, 10],
        }
    )
    profile = profiling.survey_profile(silver)
    assert (profile["villages"], profile["panel_villages"]) == (2, 1)
    assert [row["panel"] for row in profile["annual_bi"]] == [10, 0]
    assert [row["overall"] for row in profile["annual_bi"]] == [10, 10]


def test_preview_keeps_missing_values_as_null():
    frame = pd.DataFrame({"a": ["1", None], "b": ["x", "y"]})
    assert profiling.preview(frame, "t", "", 2)["rows"] == [["1", "x"], [None, "y"]]
