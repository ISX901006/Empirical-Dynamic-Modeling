# Empirical Dynamic Modeling of Mosquito Populations

English | [繁體中文](README.zh-TW.md)

An end-to-end pilot that asks how weather relates to mosquito abundance, using 11 years of vector
surveillance data from Tainan, Taiwan. It covers the full workflow: raw data, exploratory analysis,
baseline forecasts, Convergent Cross Mapping (CCM), and nonlinear forecasting with S-map.

The pilot was built to prepare for a proposed 12-week project with mosquito surveillance data from the
Anastasia Mosquito Control District (AMCD) in Florida. It contains no AMCD data and is not affiliated
with or endorsed by AMCD.

> The web interface is in Traditional Chinese, with technical terms in English.

![Exploratory analysis page, linking each finding to a modeling decision](docs/images/eda.jpg)

## Key findings

- **Simple models forecast best.** Ridge autoregression, SARIMA and persistence are nearly tied
  (MAE 0.119–0.121). The best nonlinear model, S-map, reaches 0.146.
- **There is no stable evidence of nonlinearity.** Only 1 of 8 S-map test settings gives p < 0.05,
  with a gain in ρ of 0.009 and no multiple-comparison correction.
- **Shared seasonality can mislead CCM.** At E=3, raw data suggest that mosquitoes drive the weather.
  Removing the seasonal cycle restores the plausible direction for all three weather variables.
- **The CCM signal is modest and fragile.** Humidity and temperature pass a surrogate test only at E=3;
  rainfall never does. This is directional evidence, not proof of causation.
- **The decline in larval indices is not only a sampling artifact.** It also appears in the 382 villages
  surveyed every year.

## Quick start

Requires Python 3.11, Node.js 22 and `make`.

```bash
git clone https://github.com/ISX901006/Empirical-Dynamic-Modeling.git
cd Empirical-Dynamic-Modeling
make setup   # create the virtual environment and install dependencies
make data    # download the raw data and build the bronze, silver and gold tables
make dev     # start the API and the web app
```

Open <http://localhost:5173>. API documentation is at <http://localhost:8000/docs>. The backend precomputes
results in the background, which takes about 40 seconds after startup.

Data files are not committed. `make data` needs an internet connection the first time; later runs use the
local cache. If a download fails and no cache exists, it stops with an error and never substitutes synthetic data.

| Command | Purpose |
|---|---|
| `make analysis` | Write all results to `data/processed/results/` as JSON and CSV |
| `make test` | Run the backend tests |
| `make build` | Type-check and build the frontend |

## What is in the app

| Page | Content |
|---|---|
| Overview | Key numbers, workflow and main findings |
| Data pipeline | Row previews at each stage, schema alignment, completeness and quality checks |
| EDA | Distribution, sampling bias, seasonality, STL, stationarity, lags and collinearity |
| Baselines | Seven models, why each was chosen, and out-of-sample results |
| EDM Lab | Interactive CCM by weather variable, embedding dimension and seasonal adjustment |
| Nonlinear modeling | S-map nonlinearity test, model comparison and a proposed AMCD study design |
| Methods and limitations | What the analysis can and cannot answer |
| Background knowledge | Mosquito biology, surveillance, control methods and a glossary |

## Data

| Source | Use |
|---|---|
| [Tainan dengue vector surveillance](https://data.tainan.gov.tw/DataSet/Detail/3facc954-e442-4b46-af84-196f81657a7e) | 110,250 survey records, 2015–2025 |
| [Open-Meteo Historical Weather API](https://open-meteo.com/en/docs/historical-weather-api) | ERA5 hourly temperature, humidity and precipitation |

ERA5 is a gridded reanalysis product, not weather station observations.

The analysis keeps 106,053 residential surveys and aggregates them into 130 calendar months, from 2015-02 to
2025-11. November 2015 has no surveys and stays missing rather than being imputed.

The target is `log1p(BI)`. The Breteau index (BI) is the number of positive containers per 100 households
inspected. It is pooled across surveys: counts are summed before dividing.

## Results

### Out-of-sample forecasts

One-month-ahead forecasts over 70 months (2020-02 to 2025-11), using an expanding training window.
Skill is the MAE improvement over the seasonal naive model.

| Model | MAE, log1p(BI) | Skill |
|---|---:|---:|
| Ridge autoregression | 0.119 | 40% |
| SARIMA (1,0,0)(0,1,1)₁₂ | 0.120 | 39% |
| Persistence (last month) | 0.121 | 39% |
| Ridge + last month's weather | 0.128 | 35% |
| S-map | 0.146 | 26% |
| Linear control (S-map, θ=0) | 0.150 | 24% |
| Multivariate S-map + weather | 0.155 | 21% |
| Simplex | 0.184 | 7% |
| Seasonal naive (same month last year) | 0.197 | 0% |
| Seasonal regression + same-month weather* | 0.357 | -81% |
| Climatology | 0.371 | -88% |

\* Uses observed weather from the forecast month, so it is a diagnostic rather than a true forecast.

![Forecast error of baseline and nonlinear models](docs/images/model-comparison.jpg)

### Convergent Cross Mapping

E=3, library size 120. Each pair shows the plausible direction (weather → mosquitoes) against the reverse.
In CCM, the plausible direction is tested by using the mosquito manifold to predict weather.

| Variable | Raw ρ | Deseasonalized ρ | Surrogate p (deseasonalized) |
|---|---:|---:|---:|
| Rainfall | 0.21 vs 0.38 | 0.06 vs -0.07 | 0.218 |
| Temperature | 0.28 vs 0.34 | 0.24 vs 0.18 | 0.023 |
| Relative humidity | 0.35 vs 0.42 | 0.39 vs 0.02 | 0.009 |

## Method notes

- **No leakage in forecasts.** Scaling, seasonal means, E, θ and the ridge penalty use only the training
  window available at each step.
- **Uncertainty.** MAE differences come with 95% moving-block bootstrap intervals.
- **Surrogate tests.** Phase-randomized series provide the null distribution: 5,000 for CCM and 500 for S-map.
- **Reproducibility.** The random seed is 42, and pyEDM is pinned to 2.6.0. Tests check the vectorized
  cross-map and S-map code against pyEDM.

## Architecture

```text
Tainan open data (11 CSV files) ─┐
                                 ├─ scripts/ → bronze → silver → gold
Open-Meteo ERA5 ─────────────────┘                             │
                                                               ▼
                                       DataSource interface
                                       ├─ LocalCSVSource (in use)
                                       └─ DatabricksSource (stub)
                                                               ▼
                                       Analysis modules → FastAPI → React
```

```text
backend/app/   API, services, data sources and analysis modules
frontend/src/  Pages, components, charts and written content
scripts/       Download, preprocessing and batch analysis
databricks/    Integration guide, table contract and notebook skeleton (in Chinese)
tests/         Backend tests
```

Built with Python, FastAPI, pyEDM, statsmodels, scikit-learn, React, TypeScript and ECharts.

**Databricks is not connected.** The interface, table contract and notebook skeleton are ready, but the
adapter is not implemented and the notebook has not been run. See [databricks/README.md](databricks/README.md).

## Limitations

- BI measures larval habitats. It does not measure adult mosquito abundance or disease risk.
- Survey locations and effort change over time and are not a random sample.
- There are no insecticide treatment records, so the effect of control measures cannot be separated.
- Monthly data hide responses that happen within one or two weeks.
- The test period was seen during development, so forecast scores may be optimistic.
- CCM deseasonalizes with full-period means, and the long-term decline remains in the anomalies.

## References

- Sugihara, G. (1994). [Nonlinear forecasting for the classification of natural time series](https://doi.org/10.1098/rsta.1994.0106).
- Sugihara, G. et al. (2012). [Detecting causality in complex ecosystems](https://doi.org/10.1126/science.1227079).
- Ye, H. et al. (2015). [Equation-free mechanistic ecosystem forecasting using empirical dynamic modeling](https://doi.org/10.1073/pnas.1417063112).
- Cobey, S. and Baskerville, E. B. [Limits to causal inference with state-space reconstruction for infectious disease](https://arxiv.org/abs/1601.00716).

## License

No license has been chosen for the code yet. The survey data and weather data remain under their providers' terms.
