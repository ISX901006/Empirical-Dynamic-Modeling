# 蚊群動態 EDM Pilot

[English](README.md) | 繁體中文

用台南 2015–2025 年病媒蚊監測資料與 ERA5 氣象，試行 Empirical Dynamic Modeling（EDM）與
Convergent Cross Mapping（CCM）的分析流程。這是「青年百億海外圓夢基金 M-6-2 蚊蟲治理新思維」的
面試 demo，也是前往佛州 Anastasia Mosquito Control District（AMCD）前的 pilot。

## 啟動

需要 Python 3.11、Node.js 22 與 make。

```bash
make setup
```

```bash
make data
```

```bash
make dev
```

開啟 <http://localhost:5173>。API 文件在 <http://localhost:8000/docs>。按 Ctrl+C 同時停止前後端。

| 指令 | 用途 |
|---|---|
| `make data` | 下載（有快取則略過）並重建 bronze／silver／gold |
| `make analysis` | 批次輸出全部結果到 `data/processed/results/`（JSON 與 CSV） |
| `make test` | 後端單元測試 |
| `make build` | 前端型別檢查與正式建置 |

強制更新原始資料：`.venv/bin/python scripts/download_data.py --force`。下載失敗時沿用快取並顯示警告；
沒有快取則報錯結束，不會產生替代資料。首次 `make data` 之後，展示時不需要網路。

## 架構

```text
台南開放資料 11 CSV ─┐
                     ├─ scripts/ ─→ data/processed/（bronze → silver → gold）
Open-Meteo ERA5 ─────┘                        │
                                              ▼
                     DataSource 介面 ── LocalCSVSource（現用）
                                    └─ DatabricksSource（stub，未連線）
                                              ▼
                     services/ ── analysis/（EDA、基準模型、CCM、S-map、評估）
                                              ▼
                     FastAPI ─→ React
```

```text
backend/app/   api、services、datasources、analysis
frontend/src/  pages、components、charts、content（科普頁文字與來源）
scripts/       下載、前處理、批次分析
databricks/    接入步驟、欄位契約、notebook 骨架
tests/         後端單元測試
```

## 資料來源

- [臺南市登革熱病媒蚊監測密度調查](https://data.tainan.gov.tw/DataSet/Detail/3facc954-e442-4b46-af84-196f81657a7e)，政府資料開放授權條款第 1 版。
- [Open-Meteo Historical Weather API](https://open-meteo.com/en/docs/historical-weather-api)，model `era5`。
  **ERA5 是格點再分析，不是氣象站實測。** 查詢座標 22.99, 120.21，API 回傳的格點為 23.0, 120.25。

## 驗證數字

| 項目 | 預期 | 實際 | |
|---|---:|---:|---|
| Bronze | 110,250 | 110,250 | 吻合 |
| Silver（住宅） | 106,053 | 106,053 | 吻合 |
| 月序列 | 130 | 130（129 個月有觀測） | 筆數吻合，見下 |
| 日期範圍 | 2015-01-04 至 2025-12-26 | 相同 | 吻合 |

**2015-11 完全沒有調查資料。** 130 是 2015-02 至 2025-11 的日曆月數，實際有觀測的是 129 個月。
該月保留為缺值列，不插補也不刪除。2015-12 只有 5 筆調查，指數不可靠但照實保留。

### CCM（E=3、LibSize=120、seed=42）

| 變數 | 去季節化，預期 | 去季節化，實際 | 反方向 | 替代資料 p | 原始資料，正確 vs 反向 |
|---|---:|---:|---:|---:|---:|
| 雨量 | 0.16 | **0.06** | -0.07 | 0.218 | 0.21 vs 0.38 |
| 溫度 | 0.18 | 0.24 | 0.18 | 0.023 | 0.28 vs 0.34 |
| 相對濕度 | 0.25 | 0.39 | 0.02 | 0.009 | 0.35 vs 0.42 |

- 三個變數的方向都與預期相同，原始資料也都出現方向反轉。
- **數值沒有完全對上。** 溫度同量級；濕度偏高；雨量明顯偏低，且無法與隨機序列區分。
- 已比較 pyEDM 2.6.0 的新舊兩套 CCM 實作、缺月的不同處理（保留、刪除、插補）與相鄰的起訖月份。
  雨量都在 0.04–0.07，無法重現 0.16。原試跑的設定不明，因此沒有調參數去貼近預期值。

### 穩定性

- 去季節化後，濕度與溫度**只在 E=3** 時 p < 0.05；E=2、4、5 都沒有通過。
- 原始資料的方向反轉在 E=2、3 時三個變數都出現，E=4 只剩雨量，E=5 則完全沒有。
- 共 12 次檢定，未做多重比較校正。

因此結論只能是「因果方向的證據，訊號弱且受設定影響」。

### 樣本外預測（2020-02 至 2025-11，70 個月）

每次以過去資料訓練、預測下一個月。MAE 為 log1p(BI) 尺度，Skill 為相對季節 naive 的改善。

| 模型 | MAE | MAE BI | Skill |
|---|---:|---:|---:|
| Ridge 自迴歸 | 0.119 | 0.211 | 40% |
| SARIMA (1,0,0)(0,1,1)₁₂ | 0.120 | 0.215 | 39% |
| Persistence（上個月） | 0.121 | 0.209 | 39% |
| Ridge 自迴歸＋上月氣象 | 0.128 | 0.232 | 35% |
| S-map | 0.146 | 0.269 | 26% |
| 線性對照（S-map θ=0） | 0.150 | 0.280 | 24% |
| 多變量 S-map＋氣象 | 0.155 | 0.293 | 21% |
| Simplex | 0.184 | 0.345 | 7% |
| 季節 naive（去年同月） | 0.197 | 0.347 | 0% |
| 季節迴歸＋當月實際氣象 | 0.357 | 0.766 | -81% |
| 氣候平均 | 0.371 | 0.799 | -88% |

- 前三名幾乎同分；最準的都使用近期蚊量，加入上月氣象沒有改善。
- **非線性模型沒有勝出。** S-map 非線性檢定的 8 組設定中只有 E=2、未去趨勢時 p<0.05（0.026），
  ρ 只增加 0.009，且未校正多重比較。
- 初版只比較季節 naive、季節迴歸與氣候平均，曾得到「去年同月最準」；補上 Persistence 等標準對照後，
  這個說法不成立。
- 測試期在開發過程中已看過，分數可能偏樂觀。

### EDA 重點（開發期為 2015-02 至 2020-01）

- 每年都有調查的 382 里，BI 同樣從 2.39 降到 0.29，因此下降不只是換了調查地點。
- 開發期相對濕度領先 4 個月的 r=-0.62，全期只剩 -0.13。延遲因此事先固定為 1 個月，不依相關挑選。
- 全期 log1p(BI) 不平穩，所以採擴張視窗評估。

## 設計決定

- **ECharts**：內建 PNG 匯出、缺值斷線與多面板共用時間軸，正好符合本專案需求。
- **不用雙 y 軸**：指標、氣象與努力量各用一個面板，避免尺度造成假相關。
- **替代資料檢定**（規格外新增）：以 5,000 組相位隨機化天氣序列比較 ρ。只看 ρ 的大小無法判斷訊號是否高於隨機。
  為求速度採向量化計算，測試確認與 pyEDM 相同。
- **不刪問題列**：重複、陽性多於檢查數等疑點列在「資料管線」頁，不自行修正。
- **CCM 抽樣**：每個 LibSize 100 次，`exclusionRadius=0`、`tau=-1`、`Tp=0`。
- **S-map 自行向量化**：替代資料檢定需要大量重算；測試確認與 pyEDM 相同。
- **不插補缺月**：STL、ADF、ACF 與非線性檢定使用 2015-12 之後的連續區段。
- **前處理不洩漏**：預測模型的標準化、曆月平均、E、θ 與懲罰強度，都只用當次訓練期決定。
- **快取**：以資料版本、變數、E 與季節處理為 key，存在記憶體；後端啟動時會在背景預先計算，全部完成約需 40 秒。
- **pyEDM 加鎖**：2.6.0 以模組全域變數傳遞資料，並行呼叫會互相覆寫。

## 限制

- BI 是幼蟲（積水容器）指數，不等於成蚊數量或疾病風險。
- 調查地點與努力量逐月變動，並非隨機抽樣或固定樣站。
- 沒有施藥紀錄，無法處理「蚊量高才施藥」的內生性。
- 去季節化使用全期曆月平均，長期下降趨勢仍留在 anomaly 中。
- 月資料會掩蓋一至兩週尺度的蚊蟲生活史反應。

## 未來接入 Databricks

**目前沒有任何 Databricks 連線。** `DATA_SOURCE=databricks` 時，API 會回覆「尚未啟用」。

接入時需要：

1. 依 [schema_contract.md](databricks/schema_contract.md) 建表。
2. 完成 `backend/app/datasources/databricks.py`，並安裝 `databricks-sql-connector`。
3. 複製 `.env.example` 為 `.env`，填入 `DATA_SOURCE=databricks` 與 `DATABRICKS_*`。

只要資料符合契約，API、分析層與前端架構都不必改。但換成 AMCD 的**內容**時，目標變數、
週資料與施藥變數會牽動契約和分析，前端的台南說明文字也要更新，詳見
[databricks/README.md](databricks/README.md)。
