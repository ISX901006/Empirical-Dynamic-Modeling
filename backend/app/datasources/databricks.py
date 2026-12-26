"""Databricks 資料來源（stub）。

目前不會建立任何連線。未來只需完成本檔標示 TODO 的方法，並設定環境變數。
"""
from __future__ import annotations

from dataclasses import dataclass, field, fields
from typing import Any, Mapping

import pandas as pd

from .base import DataSource, DataSourceUnavailable

# 邏輯名稱 -> Unity Catalog 表名（欄位見 databricks/schema_contract.md）
TABLES = {
    "bronze": "bronze_surveys",
    "silver": "silver_surveys",
    "gold": "gold_monthly",
    "ccm": "ccm_results",
    "baseline": "baseline_scores",
}


@dataclass(frozen=True)
class DatabricksConfig:
    host: str = ""
    http_path: str = ""
    token: str = field(default="", repr=False)
    catalog: str = ""
    schema: str = ""

    @classmethod
    def from_env(cls, env: Mapping[str, str]) -> "DatabricksConfig":
        return cls(**{f.name: env.get(f"DATABRICKS_{f.name.upper()}", "") for f in fields(cls)})

    def missing(self) -> list[str]:
        return [f"DATABRICKS_{f.name.upper()}" for f in fields(self) if not getattr(self, f.name)]


class DatabricksSource(DataSource):
    name = "databricks"

    def __init__(self, config: DatabricksConfig) -> None:
        self.config = config

    def _table(self, key: str) -> str:
        return f"`{self.config.catalog}`.`{self.config.schema}`.`{TABLES[key]}`"

    def _not_enabled(self) -> DataSourceUnavailable:
        return DataSourceUnavailable(self.get_status()["message"])

    def get_monthly_series(self) -> pd.DataFrame:
        # TODO(databricks)：pip install databricks-sql-connector，然後
        #   with sql.connect(server_hostname=host, http_path=http_path,
        #                    access_token=token) as connection:
        #       cursor.execute(f"SELECT * FROM {self._table('gold')} ORDER BY month")
        #       frame = cursor.fetchall_arrow().to_pandas()
        #   return validate_monthly(frame)
        raise self._not_enabled()

    def get_pipeline_stats(self) -> dict[str, Any]:
        # TODO(databricks)：對 bronze／silver／gold 三張表 COUNT(*)，品質摘要由 silver 聚合，
        #   回傳與 LocalCSVSource.get_pipeline_stats 相同的結構。
        raise self._not_enabled()

    def get_previews(self) -> dict[str, Any]:
        # TODO(databricks)：各層 SELECT * LIMIT 5，並回傳與 LocalCSVSource.get_previews 相同的結構。
        raise self._not_enabled()

    def get_metadata(self) -> dict[str, Any]:
        # TODO(databricks)：以 DESCRIBE HISTORY 取得 Delta 版本與更新時間，
        #   data_version 使用 Delta version，讓分析快取自動失效。
        raise self._not_enabled()

    def get_status(self) -> dict[str, Any]:
        missing = self.config.missing()
        detail = f"未設定 {', '.join(missing)}" if missing else "設定已填，但讀取功能尚未實作"
        return {
            "name": self.name,
            "label": "Databricks",
            "connected": False,
            "message": f"Databricks 尚未啟用：{detail}",
        }
