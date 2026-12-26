"""前處理：data/raw -> data/processed（bronze -> silver -> gold）。

用法：python scripts/build_datasets.py
"""
from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

import pandas as pd  # noqa: E402

from app.analysis import preprocessing as pp  # noqa: E402
from app.analysis import profiling  # noqa: E402

RAW = ROOT / "data" / "raw"
OUT = ROOT / "data" / "processed"
EXPECTED = {"bronze": 110_250, "silver": 106_053, "gold": 130}


def raw_preview(path: Path) -> tuple[dict, list[str]]:
    """原始檔未經處理的前幾列，保留原欄名與字串型別。"""
    raw = pd.read_csv(path, dtype=str, encoding="utf-8-sig")
    note = "未處理的原始欄名與字串。"
    return profiling.preview(raw, path.name, note, len(raw)), list(raw.columns)


def build_previews(
    paths: list[Path], weather: dict, bronze: pd.DataFrame, silver: pd.DataFrame, gold: pd.DataFrame
) -> dict:
    first, first_columns = raw_preview(paths[0])
    last, last_columns = raw_preview(paths[-1])
    hourly = pd.DataFrame(weather["hourly"])
    return {
        "tables": {
            "raw_first": first,
            "raw_last": last,
            "weather": profiling.preview(
                hourly, "era5_tainan_hourly.json", "ERA5 逐時格點再分析值，不是測站實測。", len(hourly)
            ),
            "bronze": profiling.preview(
                bronze, "bronze_surveys", "11 個檔案依欄名合併；該年沒有的欄位為空值。", len(bronze)
            ),
            "silver": profiling.preview(
                silver, "silver_surveys", "只留住宅調查，日期與計數已轉型，並補上容器合計。", len(silver)
            ),
            "gold": profiling.preview(gold, "gold_monthly", "一列一個月，是建模的唯一輸入。", len(gold)),
        },
        "schema": profiling.schema_mapping({"2015": first_columns, "2025": last_columns}),
        "completeness": profiling.completeness(bronze),
    }


def main() -> int:
    paths = sorted(RAW.glob("tainan_mosquito_*.csv"))
    weather_path = RAW / "era5_tainan_hourly.json"
    if len(paths) != 11 or not weather_path.exists():
        print("[錯誤] 原始檔不完整，請先執行 scripts/download_data.py", file=sys.stderr)
        return 1

    yearly = [pp.read_survey_csv(path) for path in paths]
    bronze = pp.union_by_name(yearly)
    silver, quality = pp.build_silver(bronze)
    weather_payload = json.loads(weather_path.read_text("utf-8"))
    weather = pp.monthly_weather(weather_payload)
    gold = pp.build_gold(silver, weather)
    manifest = json.loads((RAW / "manifest.json").read_text("utf-8"))

    OUT.mkdir(parents=True, exist_ok=True)
    bronze.to_csv(OUT / "bronze_surveys.csv", index=False)
    silver.to_csv(OUT / "silver_surveys.csv", index=False)
    gold.to_csv(OUT / "gold_monthly.csv", index=False)
    stats = pp.pipeline_stats(bronze, silver, gold, quality)
    stats["survey_profile"] = profiling.survey_profile(silver)
    stats["built_at"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    stats["data_version"] = pp.data_version(manifest)
    (OUT / "pipeline_stats.json").write_text(
        json.dumps(stats, ensure_ascii=False, indent=2), "utf-8"
    )

    previews = build_previews(paths, weather_payload, bronze, silver, gold)
    (OUT / "previews.json").write_text(json.dumps(previews, ensure_ascii=False), "utf-8")

    matched = True
    for layer, expected in EXPECTED.items():
        actual = stats["layers"][layer]["rows"]
        ok = actual == expected
        matched &= ok
        print(f"{'吻合' if ok else '不符'}  {layer:7} 實際 {actual:>8,}  預期 {expected:>8,}")
    print(f"調查日期 {stats['date_min']} 至 {stats['date_max']}")
    if not matched:
        print("[警告] 筆數與驗收值不同，可能是來源更新；結果照實輸出。", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
