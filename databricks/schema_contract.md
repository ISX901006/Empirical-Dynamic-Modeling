# 資料表欄位契約

`gold_monthly` 是前後端唯一依賴的分析輸入，後端以 `validate_monthly()` 檢查必要欄位與月份連續性。

## gold_monthly（必要）

| 欄位 | 型別 | 可為 NULL | 說明 |
|---|---|---|---|
| `month` | STRING | 否 | `YYYY-MM`，唯一且連續 |
| `BI` | DOUBLE | 是 | Σ陽性容器 ÷ Σ調查戶數 × 100 |
| `HI` | DOUBLE | 是 | Σ陽性戶數 ÷ Σ調查戶數 × 100 |
| `CI` | DOUBLE | 是 | Σ陽性容器 ÷ Σ檢查容器 × 100 |
| `households_surveyed` | BIGINT | 否 | 監測努力量；無調查時為 0 |
| `survey_count` | BIGINT | 否 | 調查筆數（選用欄位，供品質檢查） |
| `temp_mean` | DOUBLE | 否 | ERA5 月均溫，°C |
| `rh_mean` | DOUBLE | 否 | ERA5 月均相對濕度，% |
| `precip_sum` | DOUBLE | 否 | ERA5 月總雨量，mm |

規則：沒有調查的月份**保留為一列**，三個指數為 NULL。刪列會讓延遲嵌入把不相鄰的月份當成相鄰。
氣象欄不可為 NULL，替代資料檢定需要完整序列。

## bronze_surveys

所有欄位為 STRING，欄名採 `preprocessing.COLUMN_ALIASES` 的統一名稱，另加 `source_file`。
年度檔案沒有的欄位填 NULL。

## silver_surveys

只含住宅調查。`survey_date` 為 DATE；以下計數欄為 BIGINT，原始缺值保留 NULL：
`households_surveyed`、`households_positive`、`containers_indoor`、`containers_outdoor`、
`containers_total`、`positive_indoor`、`positive_outdoor`、`positive_total`。

## ccm_results

| 欄位 | 型別 | 說明 |
|---|---|---|
| `variable` | STRING | `precip`、`temp`、`rh` |
| `E` | INT | 嵌入維度 |
| `deseasonalized` | BOOLEAN | 是否去季節化 |
| `lib_size` | INT | library 大小 |
| `correct` | DOUBLE | 蚊群流形預測氣象的 ρ |
| `reverse` | DOUBLE | 氣象流形預測蚊群的 ρ |
| `p_value` | DOUBLE | 替代資料檢定，原始資料模式為 NULL |
| `seed` | INT | 固定 42 |
| `data_version` | STRING | 資料版本 |
| `computed_at` | TIMESTAMP | 計算時間 |

## baseline_scores

| 欄位 | 型別 | 說明 |
|---|---|---|
| `model` | STRING | `baseline.MODELS` 的 key，例如 `persistence`、`sarima`、`ridge` |
| `label` | STRING | 顯示名稱 |
| `mae_log` | DOUBLE | log1p(BI) 尺度的 MAE |
| `mae_bi` | DOUBLE | BI 尺度的 MAE |
| `rmse_log`、`bias_log`、`skill` | DOUBLE | RMSE、平均偏差、相對季節 naive 的改善 |
| `difference`、`difference_ci` | DOUBLE、ARRAY<DOUBLE> | 與季節 naive 的 MAE 差與 95% 區間 |
| `residual_acf1`、`ljung_box_p` | DOUBLE | 殘差診斷 |

目前 API 由 `gold_monthly` 即時計算 CCM 與基準模型，不讀取後兩張結果表；它們供稽核與排程使用。

## get_pipeline_stats、get_previews 與 get_metadata

回傳的 dict 結構以 `LocalCSVSource` 為準：`get_pipeline_stats` 的完整範例是 `data/processed/pipeline_stats.json`，
`get_previews` 是 `data/processed/previews.json`，`get_metadata` 需包含 `sources`、`date_min`、`date_max`、`updated_at`、`data_version`、`limitations`。
