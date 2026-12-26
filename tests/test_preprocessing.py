import numpy as np
import pandas as pd
import pytest

from app.analysis import preprocessing as pp


def survey(**overrides) -> dict:
    row = {
        "日期": "20160601", "里別": "甲里", "調查種類": "住宅", "調查戶數": "100",
        "陽性戶數": "1", "調查容器戶內": "4", "調查容器戶外": "6", "調查容器合計": "10",
        "陽性容器戶內": "1", "陽性容器戶外": "1", "陽性容器合計": "2",
        "經度": "120.2", "緯度": "22.9",
    }
    return row | overrides


def test_union_aligns_by_name_despite_order_and_2015_naming():
    y2015 = pd.DataFrame([{
        "日期": "20150601", "里別": "乙里", "調查種類": "住宅", "調查戶數": "50", "陽性戶數": "2",
        "調查容器數戶內": "3", "調查容器數戶外": "5", "陽性容器數戶內": "1", "陽性容器數戶外": "2",
    }])
    shuffled = pd.DataFrame([survey()])[list(reversed(survey()))]
    bronze = pp.union_by_name([pp.normalize_columns(y2015), pp.normalize_columns(shuffled)])
    silver, _ = pp.build_silver(bronze.assign(source_file="x"))
    assert silver["containers_total"].tolist() == [8, 10]
    assert silver["positive_total"].tolist() == [3, 2]
    assert silver["village"].tolist() == ["乙里", "甲里"]
    assert silver["longitude"].isna().tolist() == [True, False]


def test_unknown_column_is_rejected():
    with pytest.raises(ValueError, match="未知欄位"):
        pp.normalize_columns(pd.DataFrame([survey(新欄位="1")]))


def test_silver_keeps_only_residential():
    frame = pp.normalize_columns(pd.DataFrame([survey(), survey(調查種類="學校")]))
    silver, _ = pp.build_silver(frame.assign(source_file="x"))
    assert len(silver) == 1


def test_indices_are_pooled_not_averaged():
    silver = pd.DataFrame({
        "survey_date": pd.to_datetime(["2016-06-01", "2016-06-20"]),
        "households_surveyed": [10, 990], "households_positive": [5, 0],
        "containers_total": [10, 90], "positive_total": [10, 0],
    })
    row = pp.aggregate_surveys(silver).iloc[0]
    assert row["BI"] == pytest.approx(1.0)  # 各筆平均會得到 50
    assert row["HI"] == pytest.approx(0.5)
    assert row["CI"] == pytest.approx(10.0)


def test_gold_keeps_unsurveyed_month_as_null_row():
    silver = pd.DataFrame({
        "survey_date": pd.to_datetime(["2015-02-01"]), "households_surveyed": [100],
        "households_positive": [1], "containers_total": [10], "positive_total": [1],
    })
    months = pd.period_range("2015-01", "2025-12", freq="M").astype(str)
    weather = pd.DataFrame({"month": months, "temp_mean": 1.0, "rh_mean": 1.0, "precip_sum": 1.0})
    gold = pp.build_gold(silver, weather)
    assert len(gold) == 130
    assert np.isnan(gold["BI"].iloc[1]) and gold["households_surveyed"].iloc[1] == 0
