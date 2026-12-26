"""批次執行全部分析，把結果與參數寫到 data/processed/results/。

用法：python scripts/run_analysis.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.analysis import edm  # noqa: E402
from app.datasources.local_csv import LocalCSVSource  # noqa: E402
from app.services.analysis_service import AnalysisService  # noqa: E402

PROCESSED = ROOT / "data" / "processed"
RESULTS = PROCESSED / "results"


def save(name: str, payload: object) -> None:
    (RESULTS / name).write_text(json.dumps(payload, ensure_ascii=False, indent=2), "utf-8")


def main() -> None:
    service = AnalysisService(LocalCSVSource(PROCESSED))
    RESULTS.mkdir(parents=True, exist_ok=True)
    runs = [
        service.ccm(variable, E, mode)
        for mode in (True, False)
        for E in range(edm.E_RANGE[0], edm.E_RANGE[1] + 1)
        for variable in edm.WEATHER
    ]
    rows = [
        {
            "variable": run["variable"],
            "E": run["parameters"]["E"],
            "deseasonalized": run["deseasonalized"],
            **point,
            "p_value": (run["surrogate"] or {}).get("p_value"),
            "seed": run["parameters"]["seed"],
            "data_version": run["parameters"]["data_version"],
            "computed_at": run["computed_at"],
        }
        for run in runs
        for point in run["curve"]
    ]
    baseline = service.baseline()
    save("ccm_results.json", runs)
    save("simplex_scan.json", [service.simplex(True), service.simplex(False)])
    save("baseline_scores.json", baseline)
    save("nonlinear_comparison.json", service.nonlinear())
    save("nonlinearity_test.json", service.nonlinearity())
    save("eda_report.json", [service.eda("development"), service.eda("full")])
    table = pd.DataFrame(rows)
    table.to_csv(RESULTS / "ccm_results.csv", index=False)
    pd.DataFrame(baseline["scores"]).to_csv(RESULTS / "baseline_scores.csv", index=False)

    final = table[table["lib_size"] == edm.LIB_SIZES[-1]]
    print(final.drop(columns=["seed", "computed_at", "lib_size"]).round(3).to_string(index=False))
    for item in service.nonlinear()["scores"]:
        print(f"MAE log1p(BI) {item['mae_log']:.3f}  BI {item['mae_bi']:.3f}  {item['label']}")


if __name__ == "__main__":
    main()
