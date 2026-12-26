"""下載原始資料到 data/raw/。

用法：python scripts/download_data.py [--force]
已有快取則略過；--force 重新下載，失敗時保留並沿用舊快取。
既無法下載又沒有快取時，以非零狀態碼結束，絕不產生替代資料。
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
PORTAL = "https://data.tainan.gov.tw"
DATASET_URL = f"{PORTAL}/DataSet/Detail/3facc954-e442-4b46-af84-196f81657a7e"
WEATHER_URL = "https://archive-api.open-meteo.com/v1/archive"
WEATHER_PARAMS = {
    "latitude": 22.99,
    "longitude": 120.21,
    "start_date": "2015-01-01",
    "end_date": "2025-12-31",
    "hourly": "temperature_2m,relative_humidity_2m,precipitation",
    "timezone": "Asia/Taipei",
    "models": "era5",
}
YEARS = range(2015, 2026)
HEADERS = {"User-Agent": "Mozilla/5.0 (research data download script)"}
TIMEOUT = 90


class DownloadError(RuntimeError):
    """來源無法下載且沒有可用快取。"""


def discover_resources() -> dict[int, str]:
    """從資料集頁解析 {西元年: resource id}；標題以民國年開頭。"""
    page = requests.get(DATASET_URL, headers=HEADERS, timeout=TIMEOUT)
    page.raise_for_status()
    pairs = re.findall(r'title="([^"]+)"\s+href="/Resource/([0-9a-f-]{36})"', page.text)
    found: dict[int, str] = {}
    for title, resource_id in pairs:
        match = re.match(r"(\d{3})年", html.unescape(title))
        if match:
            found[int(match.group(1)) + 1911] = resource_id
    return found


def fetch(url: str, target: Path, params: dict | None, looks_valid) -> None:
    """下載後先驗證內容，再以改名方式原子性取代舊快取。"""
    response = requests.get(url, params=params, headers=HEADERS, timeout=TIMEOUT)
    response.raise_for_status()
    if not looks_valid(response.content):
        raise ValueError(f"回應內容不是預期格式（{len(response.content)} bytes）")
    partial = target.with_suffix(target.suffix + ".part")
    partial.write_bytes(response.content)
    partial.replace(target)


def is_survey_csv(content: bytes) -> bool:
    head = content[:3000]
    return any("日期".encode(enc) in head for enc in ("utf-8", "cp950"))


def is_weather_json(content: bytes) -> bool:
    return b'"hourly"' in content and b'"temperature_2m"' in content


def fetch_or_cache(label: str, target: Path, force: bool, action) -> str:
    if target.exists() and not force:
        return "cache"
    try:
        action()
        return "downloaded"
    except (requests.RequestException, ValueError, KeyError) as error:
        if target.exists():
            print(f"[警告] {label} 下載失敗，沿用快取：{error}", file=sys.stderr)
            return "cache-fallback"
        raise DownloadError(f"{label} 下載失敗且沒有快取：{error}") from error


def download_surveys(force: bool) -> dict[str, str]:
    targets = {year: RAW / f"tainan_mosquito_{year}.csv" for year in YEARS}
    resources: dict[int, str] = {}
    if force or not all(path.exists() for path in targets.values()):
        try:
            resources = discover_resources()
        except requests.RequestException as error:
            print(f"[警告] 無法讀取資料集頁：{error}", file=sys.stderr)

    def one(year: int) -> tuple[str, str]:
        target = targets[year]

        def action() -> None:
            if year not in resources:
                raise ValueError("資料集頁找不到這個年度的資源")
            fetch(f"{PORTAL}/File/DirectDownload/{resources[year]}", target, None, is_survey_csv)

        return target.name, fetch_or_cache(f"{year} 年監測資料", target, force, action)

    with ThreadPoolExecutor(max_workers=4) as pool:
        return dict(pool.map(one, YEARS))


def download_weather(force: bool) -> dict[str, str]:
    target = RAW / "era5_tainan_hourly.json"
    status = fetch_or_cache(
        "ERA5 氣象資料",
        target,
        force,
        lambda: fetch(WEATHER_URL, target, WEATHER_PARAMS, is_weather_json),
    )
    return {target.name: status}


def write_manifest(statuses: dict[str, str]) -> None:
    path = RAW / "manifest.json"
    previous = json.loads(path.read_text("utf-8"))["files"] if path.exists() else {}
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    files = {}
    for name, status in sorted(statuses.items()):
        content = (RAW / name).read_bytes()
        kept = previous.get(name, {}).get("downloaded_at")
        files[name] = {
            "sha256": hashlib.sha256(content).hexdigest(),
            "bytes": len(content),
            "downloaded_at": now if status == "downloaded" else kept,
        }
    manifest = {"survey_source": DATASET_URL, "weather_source": WEATHER_URL, "files": files}
    path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), "utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--force", action="store_true", help="忽略快取，重新下載")
    args = parser.parse_args()
    RAW.mkdir(parents=True, exist_ok=True)
    try:
        statuses = download_surveys(args.force) | download_weather(args.force)
    except DownloadError as error:
        print(f"[錯誤] {error}", file=sys.stderr)
        return 1
    write_manifest(statuses)
    for name, status in sorted(statuses.items()):
        print(f"{status:15} {name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
