# 接入 Databricks

目前狀態：**只有介面與骨架，沒有連線，notebook 也尚未在 Databricks 上執行過。**

## 1. 建立 Unity Catalog 物件

`edm_pilot` 與 `tainan` 是範例名稱，可自行替換：

```sql
CREATE CATALOG IF NOT EXISTS edm_pilot;
CREATE SCHEMA IF NOT EXISTS edm_pilot.tainan;
CREATE VOLUME IF NOT EXISTS edm_pilot.tainan.raw;
```

## 2. 上傳原始檔

先在本機執行 `make data`，再把 `data/raw/` 的 11 個 CSV 與 `era5_tainan_hourly.json` 上傳到
`/Volumes/edm_pilot/tainan/raw/`（Catalog Explorer 或 Databricks CLI 皆可）。

## 3. Medallion 分層

| 層 | 表 | 內容 |
|---|---|---|
| Bronze | `bronze_surveys` | 逐檔讀取後 `unionByName`，全部以字串保存 |
| Silver | `silver_surveys` | 住宅調查、型別轉換、補算 2015 年容器合計 |
| Gold | `gold_monthly` | 每月一列的 pooled 指數、努力量與氣象 |
| 結果 | `ccm_results`、`baseline_scores` | 分析輸出，參數另存 MLflow |

欄位以 [schema_contract.md](schema_contract.md) 為準。

## 4. 匯入 notebook

Workspace → Import → 選擇 `edm_pilot_notebook.py`（Databricks source 格式），
設定 `catalog`、`schema` 兩個 widget，並完成標示 `TODO` 的部分。

## 5. 讓本專案改讀 Databricks

1. `pip install databricks-sql-connector`，並加入 `requirements.txt`。
2. 完成 `backend/app/datasources/databricks.py` 的五個方法：
   `get_monthly_series`、`get_pipeline_stats`、`get_previews`、`get_metadata`、`get_status`。
3. 在 `.env` 設定 `DATA_SOURCE=databricks` 與五個 `DATABRICKS_*` 變數。

API 與分析層不必修改。前端的版面與元件也不必重寫，但有些說明文字是針對台南資料寫的
（例如各年欄位差異、E 的穩定性），換成 AMCD 資料時要跟著更新。

## 換成 AMCD 資料時要重新決定的事

- **目標變數**：成蚊誘捕數不是 BI。介面不變時，可先把主要蚊群指標對應到 `BI` 欄，
  但名稱會誤導；正式專案建議在契約中新增通用的 `mosquito_index` 欄。
- **時間解析度**：契約是月資料。改用週資料時，`calendar_month` 去季節化、月份連續檢查與
  LibSize 都要一起調整，這不是零修改。
- **施藥變數**：需在 gold 表與 `edm.WEATHER` 對照中新增欄位，並處理內生性。
