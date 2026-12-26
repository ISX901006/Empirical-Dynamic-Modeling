from __future__ import annotations

from pathlib import Path
from typing import Mapping

from .base import DataSource
from .databricks import DatabricksConfig, DatabricksSource
from .local_csv import LocalCSVSource


def create_data_source(env: Mapping[str, str], processed_dir: Path) -> DataSource:
    choice = (env.get("DATA_SOURCE") or "local").strip().lower()
    if choice == "local":
        return LocalCSVSource(processed_dir)
    if choice == "databricks":
        return DatabricksSource(DatabricksConfig.from_env(env))
    raise ValueError(f"DATA_SOURCE 必須是 local 或 databricks，收到：{choice}")
