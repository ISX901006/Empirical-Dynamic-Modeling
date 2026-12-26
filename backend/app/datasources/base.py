"""資料來源介面：分析、API 與前端只依賴這裡，不知道資料放在哪。"""
from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any

import pandas as pd

MONTHLY_COLUMNS = [
    "month",
    "BI",
    "HI",
    "CI",
    "households_surveyed",
    "temp_mean",
    "rh_mean",
    "precip_sum",
]


class DataSourceUnavailable(RuntimeError):
    """資料來源尚未啟用，或必要的資料不存在。"""


class DataSource(ABC):
    name: str

    @abstractmethod
    def get_monthly_series(self) -> pd.DataFrame:
        """gold 月聚合表，至少含 MONTHLY_COLUMNS，一月一列且月份連續。"""

    @abstractmethod
    def get_pipeline_stats(self) -> dict[str, Any]:
        """bronze／silver／gold 筆數與資料品質摘要。"""

    @abstractmethod
    def get_previews(self) -> dict[str, Any]:
        """各階段前幾列、欄名對照與欄位完整度。"""

    @abstractmethod
    def get_metadata(self) -> dict[str, Any]:
        """來源、期間、更新時間、資料版本與限制說明。"""

    @abstractmethod
    def get_status(self) -> dict[str, Any]:
        """連線狀態；不得在未連線時回報 connected=True。"""


def validate_monthly(frame: pd.DataFrame) -> pd.DataFrame:
    """執行 databricks/schema_contract.md 中 gold_monthly 的契約。"""
    missing = [column for column in MONTHLY_COLUMNS if column not in frame.columns]
    if missing:
        raise ValueError(f"gold_monthly 缺少欄位：{missing}")
    ordered = frame.sort_values("month").reset_index(drop=True)
    expected = pd.period_range(ordered["month"].iloc[0], ordered["month"].iloc[-1], freq="M")
    if ordered["month"].tolist() != expected.astype(str).tolist():
        raise ValueError("gold_monthly 月份必須唯一且連續；無調查月份請保留為 NULL 列")
    return ordered
