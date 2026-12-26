"""調查層級的資料剖析與各階段預覽，於 build_datasets 時產生。"""
from __future__ import annotations

from typing import Any

import pandas as pd

from .preprocessing import COLUMN_ALIASES, SOURCE_FILE

PREVIEW_ROWS = 5


def preview(frame: pd.DataFrame, title: str, note: str, total: int) -> dict[str, Any]:
    head = frame.head(PREVIEW_ROWS)
    if "survey_date" in head and pd.api.types.is_datetime64_any_dtype(head["survey_date"]):
        head = head.assign(survey_date=head["survey_date"].dt.strftime("%Y-%m-%d"))
    return {
        "title": title,
        "note": note,
        "columns": [str(column) for column in head.columns],
        "rows": head.astype(object).where(head.notna(), None).to_numpy().tolist(),
        "total_rows": total,
    }


def schema_mapping(raw_columns: dict[str, list[str]]) -> list[dict[str, Any]]:
    """統一欄名，以及它在各代表年度的原始欄名。"""
    targets = dict.fromkeys(COLUMN_ALIASES.values())
    return [
        {
            "column": target,
            "sources": {
                name: next((c for c in columns if COLUMN_ALIASES[c] == target), None)
                for name, columns in raw_columns.items()
            },
        }
        for target in targets
    ]


def completeness(bronze: pd.DataFrame) -> dict[str, Any]:
    """各來源年度、各欄位的非空比例。"""
    columns = [column for column in bronze.columns if column != SOURCE_FILE]
    share = bronze[columns].notna().groupby(bronze[SOURCE_FILE].str.extract(r"(\d{4})")[0]).mean()
    return {"years": share.index.tolist(), "columns": columns, "share": share.to_numpy().tolist()}


def annual_bi(frame: pd.DataFrame) -> pd.Series:
    sums = frame.groupby(frame["survey_date"].dt.year)[["positive_total", "households_surveyed"]].sum()
    return sums["positive_total"] / sums["households_surveyed"] * 100


def survey_profile(silver: pd.DataFrame) -> dict[str, Any]:
    """零值、過度離散，以及固定里別的敏感度分析（檢查抽樣組成改變）。"""
    dated = silver.dropna(subset=["survey_date"])
    village = dated["district_code"].str.strip() + dated["village"].str.strip()
    years = dated["survey_date"].dt.year
    coverage = years.groupby(village).nunique()
    panel = coverage.index[coverage == years.nunique()]
    overall, fixed = annual_bi(dated), annual_bi(dated[village.isin(panel)])
    counts = silver["positive_total"].dropna()
    return {
        "zero_share": float((counts == 0).mean()),
        "mean_positive": float(counts.mean()),
        "variance_positive": float(counts.var()),
        "max_positive": int(counts.max()),
        "villages": len(coverage),
        "panel_villages": len(panel),
        "panel_share": float(village.isin(panel).mean()),
        "annual_bi": [
            {
                "year": int(year),
                "overall": float(overall[year]),
                "panel": float(fixed[year]),
                "villages": int(village[years == year].nunique()),
            }
            for year in overall.index
        ],
    }
