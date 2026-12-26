"""讀取 data/processed/ 的本機資料來源。"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pandas as pd

from .base import DataSource, DataSourceUnavailable, validate_monthly

SOURCES = [
    {
        "name": "臺南市登革熱病媒蚊監測密度調查",
        "provider": "台南市政府資料開放平台",
        "url": "https://data.tainan.gov.tw/DataSet/Detail/3facc954-e442-4b46-af84-196f81657a7e",
    },
    {
        "name": "Open-Meteo Historical Weather API（ERA5 再分析）",
        "provider": "Open-Meteo／ECMWF",
        "url": "https://open-meteo.com/en/docs/historical-weather-api",
    },
]
LIMITATIONS = [
    "ERA5 是格點再分析資料，不是氣象站實測。",
    "BI 是幼蟲（積水容器）指數，不是成蚊數量。",
    "調查戶數逐月變動，且調查地點並非隨機抽樣。",
    "資料沒有施藥紀錄，無法排除防治介入造成的內生性。",
]


class LocalCSVSource(DataSource):
    name = "local"

    def __init__(self, directory: Path) -> None:
        self.directory = directory

    def _require(self, filename: str) -> Path:
        path = self.directory / filename
        if not path.exists():
            raise DataSourceUnavailable(f"找不到 {filename}，請先執行 make data")
        return path

    def get_monthly_series(self) -> pd.DataFrame:
        return validate_monthly(pd.read_csv(self._require("gold_monthly.csv")))

    def get_pipeline_stats(self) -> dict[str, Any]:
        return json.loads(self._require("pipeline_stats.json").read_text("utf-8"))

    def get_previews(self) -> dict[str, Any]:
        return json.loads(self._require("previews.json").read_text("utf-8"))

    def get_metadata(self) -> dict[str, Any]:
        stats = self.get_pipeline_stats()
        return {
            "sources": SOURCES,
            "date_min": stats["date_min"],
            "date_max": stats["date_max"],
            "updated_at": stats["built_at"],
            "data_version": stats["data_version"],
            "limitations": LIMITATIONS,
        }

    def get_status(self) -> dict[str, Any]:
        ready = (self.directory / "gold_monthly.csv").exists()
        return {
            "name": self.name,
            "label": "本機 CSV",
            "connected": ready,
            "message": "已載入 data/processed" if ready else "尚未建立資料，請執行 make data",
        }
