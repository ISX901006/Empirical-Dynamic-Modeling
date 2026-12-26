"""原始調查與氣象資料的清理、欄位對齊與月聚合。"""
from __future__ import annotations

import hashlib
from pathlib import Path

import pandas as pd

RESIDENTIAL = "住宅"
ANALYSIS_START = "2015-02"
ANALYSIS_END = "2025-11"
SOURCE_FILE = "source_file"
LOW_EFFORT_SURVEYS = 50  # 月調查筆數不超過此值時標示為低努力量

# 各年度欄名 -> 統一欄名。只依名稱對應，從不依位置。
COLUMN_ALIASES = {
    "日期": "survey_date",
    "里別": "village",
    "調查種類": "survey_type",
    "調查戶數": "households_surveyed",
    "陽性戶數": "households_positive",
    "調查容器戶內": "containers_indoor",
    "調查容器數戶內": "containers_indoor",
    "調查容器戶外": "containers_outdoor",
    "調查容器數戶外": "containers_outdoor",
    "調查容器合計": "containers_total",
    "陽性容器戶內": "positive_indoor",
    "陽性容器數戶內": "positive_indoor",
    "陽性容器戶外": "positive_outdoor",
    "陽性容器數戶外": "positive_outdoor",
    "陽性容器合計": "positive_total",
    "縣市別代碼": "county_code",
    "臺南市": "county_code",
    "行政區域代碼": "district_code",
    "區別": "district_code",
    "經度": "longitude",
    "緯度": "latitude",
    "布氏指數": "reported_bi",
    "布氏級數": "reported_bi_level",
    "容器指數": "reported_ci",
    "容器級數": "reported_ci_level",
    "Seq": "seq",
}
COUNT_COLUMNS = [
    "households_surveyed",
    "households_positive",
    "containers_indoor",
    "containers_outdoor",
    "containers_total",
    "positive_indoor",
    "positive_outdoor",
    "positive_total",
]
REQUIRED = ["survey_date", "survey_type", "households_surveyed", "households_positive"]


def normalize_columns(frame: pd.DataFrame) -> pd.DataFrame:
    """以欄名對齊；遇到沒見過的欄位就報錯，避免默默遺失資料。"""
    names = [str(column).replace("\ufeff", "").strip() for column in frame.columns]
    unknown = [name for name in names if name not in COLUMN_ALIASES]
    if unknown:
        raise ValueError(f"未知欄位：{unknown}，請更新 COLUMN_ALIASES")
    result = frame.set_axis([COLUMN_ALIASES[name] for name in names], axis=1)
    missing = [name for name in REQUIRED if name not in result.columns]
    if missing:
        raise ValueError(f"缺少必要欄位：{missing}")
    return result


def read_survey_csv(path: Path) -> pd.DataFrame:
    frame = normalize_columns(pd.read_csv(path, dtype=str, encoding="utf-8-sig"))
    return frame.assign(**{SOURCE_FILE: path.name})


def union_by_name(frames: list[pd.DataFrame]) -> pd.DataFrame:
    """等同 Spark 的 unionByName(allowMissingColumns=True)。"""
    return pd.concat(frames, ignore_index=True, sort=False)


def fill_container_totals(frame: pd.DataFrame) -> pd.DataFrame:
    """2015 年沒有合計欄，以戶內加戶外補上；其他年度保留原合計。"""
    result = frame.copy()
    for total, parts in {
        "containers_total": ["containers_indoor", "containers_outdoor"],
        "positive_total": ["positive_indoor", "positive_outdoor"],
    }.items():
        result[total] = result[total].fillna(result[parts].sum(axis=1, min_count=2))
    return result


def build_silver(bronze: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, int]]:
    """住宅調查、型別轉換；問題只計數揭露，不默默刪列。"""
    silver = bronze.loc[bronze["survey_type"].str.strip() == RESIDENTIAL].copy()
    silver["survey_date"] = pd.to_datetime(silver["survey_date"], format="%Y%m%d", errors="coerce")
    for column in COUNT_COLUMNS:
        silver[column] = pd.to_numeric(silver[column], errors="coerce")
    no_total = int(silver["containers_total"].isna().sum())
    silver = fill_container_totals(silver)
    content = [column for column in silver.columns if column not in (SOURCE_FILE, "seq")]
    quality = {
        "invalid_dates": int(silver["survey_date"].isna().sum()),
        "missing_counts": int(silver[COUNT_COLUMNS].isna().any(axis=1).sum()),
        "container_totals_derived": no_total,
        "zero_households": int((silver["households_surveyed"] == 0).sum()),
        "positive_exceeds_surveyed": int(
            (silver["households_positive"] > silver["households_surveyed"]).sum()
        ),
        "positive_exceeds_containers": int(
            (silver["positive_total"] > silver["containers_total"]).sum()
        ),
        "container_sum_mismatch": int(
            (
                silver["containers_indoor"] + silver["containers_outdoor"]
                != silver["containers_total"]
            ).sum()
        ),
        "possible_duplicates": int(silver.duplicated(subset=content).sum()),
        "missing_coordinates": int(silver[["longitude", "latitude"]].isna().any(axis=1).sum()),
    }
    return silver.reset_index(drop=True), quality


def pooled_indices(sums: pd.DataFrame) -> pd.DataFrame:
    """由加總後的分子與分母計算 BI／HI／CI（不是各里指數的平均）。"""
    result = sums.copy()
    result["BI"] = sums["positive_total"] / sums["households_surveyed"] * 100
    result["HI"] = sums["households_positive"] / sums["households_surveyed"] * 100
    result["CI"] = sums["positive_total"] / sums["containers_total"] * 100
    return result


def aggregate_surveys(silver: pd.DataFrame) -> pd.DataFrame:
    month = silver["survey_date"].dt.strftime("%Y-%m").rename("month")
    columns = ["households_surveyed", "households_positive", "containers_total", "positive_total"]
    sums = silver.groupby(month)[columns].sum()
    sums["survey_count"] = silver.groupby(month).size()
    return pooled_indices(sums).reset_index()


def monthly_weather(payload: dict) -> pd.DataFrame:
    hourly = pd.DataFrame(payload["hourly"])
    values = ["temperature_2m", "relative_humidity_2m", "precipitation"]
    if hourly[values].isna().any().any():
        raise ValueError("ERA5 逐時資料有缺值，月總雨量會被低估")
    month = hourly["time"].str.slice(0, 7).rename("month")
    return (
        hourly.groupby(month)
        .agg(
            temp_mean=("temperature_2m", "mean"),
            rh_mean=("relative_humidity_2m", "mean"),
            precip_sum=("precipitation", "sum"),
        )
        .reset_index()
    )


def build_gold(silver: pd.DataFrame, weather: pd.DataFrame) -> pd.DataFrame:
    """連續月曆表。沒有調查的月份保留為缺值列（努力量 0），

    不刪列也不插補，否則延遲嵌入會把不相鄰的月份當成相鄰。
    """
    calendar = pd.DataFrame(
        {"month": pd.period_range(ANALYSIS_START, ANALYSIS_END, freq="M").astype(str)}
    )
    gold = calendar.merge(aggregate_surveys(silver), on="month", how="left").merge(
        weather, on="month", how="left"
    )
    effort = ["households_surveyed", "survey_count"]
    gold[effort] = gold[effort].fillna(0).astype(int)
    columns = ["month", "BI", "HI", "CI", *effort, "temp_mean", "rh_mean", "precip_sum"]
    return gold[columns]


def pipeline_stats(
    bronze: pd.DataFrame, silver: pd.DataFrame, gold: pd.DataFrame, quality: dict[str, int]
) -> dict:
    dates = pd.to_datetime(bronze["survey_date"], format="%Y%m%d", errors="coerce")
    effort = silver.groupby(silver["survey_date"].dt.year)["households_surveyed"]
    by_year = [
        {"year": int(year), "households": int(total), "surveys": int(count)}
        for year, total, count in zip(effort.sum().index, effort.sum(), effort.size())
    ]
    return {
        "layers": {
            "bronze": {"rows": len(bronze), "files": int(bronze[SOURCE_FILE].nunique())},
            "silver": {"rows": len(silver), "dropped_non_residential": len(bronze) - len(silver)},
            "gold": {
                "rows": len(gold),
                "month_start": gold["month"].iloc[0],
                "month_end": gold["month"].iloc[-1],
                "observed_months": int(gold["BI"].notna().sum()),
                "missing_months": gold.loc[gold["BI"].isna(), "month"].tolist(),
                "low_effort_months": gold.loc[
                    gold["survey_count"].between(1, LOW_EFFORT_SURVEYS), "month"
                ].tolist(),
            },
        },
        "date_min": dates.min().strftime("%Y-%m-%d"),
        "date_max": dates.max().strftime("%Y-%m-%d"),
        "quality": quality,
        "effort_by_year": by_year,
    }


def data_version(manifest: dict) -> str:
    digests = "".join(item["sha256"] for _, item in sorted(manifest["files"].items()))
    return hashlib.sha256(digests.encode()).hexdigest()[:12]
