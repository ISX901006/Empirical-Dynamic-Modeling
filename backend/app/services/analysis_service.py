"""把資料來源與分析模組組成 API 需要的結果，並以參數為 key 快取。"""
from __future__ import annotations

import threading
import time
from collections import defaultdict
from collections.abc import Callable
from datetime import datetime, timezone
from importlib.metadata import version
from typing import Any

import pandas as pd

from ..analysis import baseline, eda, edm, evaluation, nonlinear
from ..analysis.interpretation import LABELS, interpret
from ..datasources.base import DataSource

SERIES_METRICS = ("BI", "HI", "CI")


def to_records(frame: pd.DataFrame) -> list[dict[str, Any]]:
    """NaN 轉成 None，才能成為合法 JSON。"""
    return frame.astype(object).where(frame.notna(), None).to_dict("records")


class AnalysisService:
    def __init__(self, source: DataSource) -> None:
        self.source = source
        self._cache: dict[tuple, dict[str, Any]] = {}
        self._locks: dict[tuple, threading.Lock] = defaultdict(threading.Lock)
        self._registry = threading.Lock()

    def _cached(self, key: tuple, compute: Callable[[], dict[str, Any]]) -> dict[str, Any]:
        """資料版本納入 key；每個 key 一把鎖，慢的計算不會擋住其他請求。"""
        full_key = (self.source.get_metadata()["data_version"], *key)
        with self._registry:
            lock = self._locks[full_key]
        with lock:
            if full_key in self._cache:
                return self._cache[full_key] | {"cached": True}
            started = time.perf_counter()
            result = compute()
            result["elapsed_seconds"] = round(time.perf_counter() - started, 3)
            result["computed_at"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
            self._cache[full_key] = result
            return result | {"cached": False}

    def _parameters(self, monthly: pd.DataFrame, **extra: Any) -> dict[str, Any]:
        return {
            "seed": edm.SEED,
            "period": [monthly["month"].iloc[0], monthly["month"].iloc[-1]],
            "n_months": len(monthly),
            "n_observed": int(monthly["BI"].notna().sum()),
            "data_version": self.source.get_metadata()["data_version"],
            "pyedm_version": version("pyEDM"),
            **extra,
        }

    def ccm(self, variable: str, E: int, deseasonalized: bool) -> dict[str, Any]:
        return self._cached(
            ("ccm", variable, E, deseasonalized),
            lambda: self._compute_ccm(variable, E, deseasonalized),
        )

    def _compute_ccm(self, variable: str, E: int, deseasonalized: bool) -> dict[str, Any]:
        monthly = self.source.get_monthly_series()
        frame = edm.prepare_frame(monthly, deseasonalized)
        driver = edm.WEATHER[variable]
        curve = edm.cross_map(frame, edm.TARGET, driver, E, edm.LIB_SIZES, edm.CCM_SAMPLES)
        # 相位隨機化會破壞年週期，只有去季節化後的虛無假設才有意義。
        test = edm.surrogate_test(frame, driver, E) if deseasonalized else None
        return {
            "variable": variable,
            "variable_label": LABELS[variable],
            "deseasonalized": deseasonalized,
            "curve": to_records(curve),
            "surrogate": None if test is None else vars(test),
            "interpretation": interpret(
                variable, curve, deseasonalized, None if test is None else test.p_value
            ),
            "parameters": self._parameters(
                monthly, E=E, tau=-1, Tp=0, samples=edm.CCM_SAMPLES
            ),
        }

    def simplex(self, deseasonalized: bool) -> dict[str, Any]:
        def compute() -> dict[str, Any]:
            monthly = self.source.get_monthly_series()
            scan = edm.simplex_scan(edm.prepare_frame(monthly, deseasonalized))
            return {
                "deseasonalized": deseasonalized,
                "scan": scan,
                "best_E": max(scan, key=lambda item: item["rho"])["E"],
                "parameters": self._parameters(monthly, tau=-1, Tp=1),
            }

        return self._cached(("simplex", deseasonalized), compute)

    def baseline(self) -> dict[str, Any]:
        def compute() -> dict[str, Any]:
            monthly = self.source.get_monthly_series()
            predictions = baseline.rolling_predictions(monthly)
            return {
                "scores": evaluation.score(predictions, baseline.MODELS),
                "predictions": to_records(predictions),
                "parameters": self._parameters(
                    monthly,
                    min_train_months=baseline.MIN_TRAIN_MONTHS,
                    n_test=len(predictions),
                    bootstraps=evaluation.BOOTSTRAPS,
                    block_months=evaluation.BLOCK_MONTHS,
                    test_period=[predictions["month"].iloc[0], predictions["month"].iloc[-1]],
                ),
            }

        return self._cached(("baseline",), compute)

    def eda(self, scope: eda.Scope) -> dict[str, Any]:
        def compute() -> dict[str, Any]:
            return eda.report(self.source.get_monthly_series(), scope)

        return self._cached(("eda", scope), compute)

    def nonlinear(self) -> dict[str, Any]:
        """非線性模型與基準模型在相同測試月上的比較。"""

        def compute() -> dict[str, Any]:
            monthly = self.source.get_monthly_series()
            base = pd.DataFrame(self.baseline()["predictions"])
            predictions = base.merge(nonlinear.rolling_predictions(monthly), on="month")
            models = baseline.MODELS | nonlinear.MODELS
            return {
                "scores": evaluation.score(predictions, models),
                "nonlinear_models": list(nonlinear.MODELS),
                "predictions": to_records(predictions),
                "parameters": self._parameters(monthly, n_test=len(predictions)),
            }

        return self._cached(("nonlinear",), compute)

    def nonlinearity(self) -> dict[str, Any]:
        def compute() -> dict[str, Any]:
            monthly = self.source.get_monthly_series()
            test = nonlinear.nonlinearity_report(edm.prepare_frame(monthly, True)[edm.TARGET])
            start = monthly["month"].iloc[test["start_index"]]
            return {**test, "period": [start, monthly["month"].iloc[-1]]}

        return self._cached(("nonlinearity",), compute)

    def monthly_series(self, metric: str, anomaly: bool) -> dict[str, Any]:
        monthly = self.source.get_monthly_series()
        columns = [metric, *edm.WEATHER.values()]
        values = monthly[["month", *columns, "households_surveyed"]].copy()
        if anomaly:
            for column in columns:
                values[column] = edm.deseasonalize(values[column], values["month"])
        points = values.rename(columns={metric: "value"})
        return {"metric": metric, "anomaly": anomaly, "points": to_records(points)}

    def overview(self) -> dict[str, Any]:
        stats = self.source.get_pipeline_stats()
        findings = []
        for variable in edm.WEATHER:
            entry: dict[str, Any] = {"variable": variable, "label": LABELS[variable]}
            for mode, deseasonalized in (("raw", False), ("deseasonalized", True)):
                result = self.ccm(variable, edm.DEFAULT_E, deseasonalized)
                last = result["curve"][-1]
                entry[mode] = {
                    "correct": last["correct"],
                    "reverse": last["reverse"],
                    "p_value": (result["surrogate"] or {}).get("p_value"),
                    "level": result["interpretation"]["level"],
                    "title": result["interpretation"]["title"],
                }
            findings.append(entry)
        return {
            "layers": stats["layers"],
            "metadata": self.source.get_metadata(),
            "findings": findings,
            "findings_E": edm.DEFAULT_E,
            "findings_lib_size": edm.LIB_SIZES[-1],
        }

    def warm_up(self) -> None:
        """啟動時先算好展示會用到的預設結果。"""
        self.overview()
        self.baseline()
        self.simplex(True)
        self.simplex(False)
        self.eda("development")
        self.eda("full")
        self.nonlinear()
        self.nonlinearity()
