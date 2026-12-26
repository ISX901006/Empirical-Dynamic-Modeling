export type Variable = "precip" | "temp" | "rh";
export type Metric = "BI" | "HI" | "CI";
export type Level = "warning" | "neutral" | "supportive";

export interface Parameters {
  seed: number;
  period: [string, string];
  n_months: number;
  n_observed: number;
  data_version: string;
  pyedm_version: string;
  E?: number;
  tau?: number;
  Tp?: number;
  samples?: number;
  min_train_months?: number;
  n_test?: number;
  test_period?: [string, string];
  bootstraps?: number;
  block_months?: number;
}

export interface Layers {
  bronze: { rows: number; files: number };
  silver: { rows: number; dropped_non_residential: number };
  gold: {
    rows: number;
    month_start: string;
    month_end: string;
    observed_months: number;
    missing_months: string[];
    low_effort_months: string[];
  };
}

export interface FindingMode {
  correct: number;
  reverse: number;
  p_value: number | null;
  level: Level;
  title: string;
}

export interface Overview {
  layers: Layers;
  metadata: {
    sources: { name: string; provider: string; url: string }[];
    date_min: string;
    date_max: string;
    updated_at: string;
    data_version: string;
    limitations: string[];
  };
  findings: { variable: Variable; label: string; raw: FindingMode; deseasonalized: FindingMode }[];
  findings_E: number;
  findings_lib_size: number;
}

export interface SurveyProfile {
  zero_share: number;
  mean_positive: number;
  variance_positive: number;
  max_positive: number;
  villages: number;
  panel_villages: number;
  panel_share: number;
  annual_bi: { year: number; overall: number; panel: number; villages: number }[];
}

export interface Preview {
  title: string;
  note: string;
  columns: string[];
  rows: (string | number | null)[][];
  total_rows: number;
}

export type PreviewKey = "raw_first" | "raw_last" | "weather" | "bronze" | "silver" | "gold";

export interface Previews {
  tables: Record<PreviewKey, Preview>;
  schema: { column: string; sources: Record<string, string | null> }[];
  completeness: { years: string[]; columns: string[]; share: number[][] };
}

export interface PipelineStats {
  survey_profile: SurveyProfile;
  layers: Layers;
  date_min: string;
  date_max: string;
  quality: Record<string, number>;
  effort_by_year: { year: number; households: number; surveys: number }[];
}

export interface SeriesPoint {
  month: string;
  value: number | null;
  households_surveyed: number;
  temp_mean: number;
  rh_mean: number;
  precip_sum: number;
}

export interface Series {
  metric: Metric;
  anomaly: boolean;
  points: SeriesPoint[];
}

export interface CcmPoint {
  lib_size: number;
  correct: number;
  reverse: number;
}

export interface CcmResult {
  variable: Variable;
  variable_label: string;
  deseasonalized: boolean;
  curve: CcmPoint[];
  surrogate: { observed: number; p_value: number; null_95: number; surrogates: number } | null;
  interpretation: { level: Level; title: string; text: string };
  parameters: Parameters;
  elapsed_seconds: number;
  computed_at: string;
  cached: boolean;
}

export interface SimplexResult {
  deseasonalized: boolean;
  scan: { E: number; rho: number; n: number }[];
  best_E: number;
}

export interface Score {
  model: string;
  label: string;
  mae_log: number;
  rmse_log: number;
  bias_log: number;
  mae_bi: number;
  skill: number;
  difference: number;
  difference_ci: [number, number] | null;
  residual_acf1: number;
  ljung_box_p: number;
}

export type Prediction = { month: string; actual: number } & Record<string, number | string>;

export interface Baseline {
  scores: Score[];
  predictions: Prediction[];
  parameters: Parameters;
}

export interface Comparison extends Baseline {
  nonlinear_models: string[];
}

export interface NonlinearityTest {
  thetas: number[];
  n: number;
  surrogates: number;
  period: [string, string];
  tests: {
    detrended: boolean;
    E: number;
    rho: number[];
    best_theta: number;
    delta_rho: number;
    p_value: number;
    null_95: number;
  }[];
}

export type Scope = "development" | "full";
export type EdaVariable = "BI" | WeatherColumn;
export type WeatherColumn = "precip_sum" | "temp_mean" | "rh_mean";

export interface Histogram {
  counts: number[];
  edges: number[];
  skew: number;
}

export interface EdaReport {
  scope: Scope;
  period: [string, string];
  segment: [string, string];
  n: number;
  n_segment: number;
  profile: ({ variable: string } & Record<
    "n" | "missing" | "mean" | "sd" | "min" | "q1" | "median" | "q3" | "max" | "skew",
    number | null
  >)[];
  histograms: { raw: Histogram; log1p: Histogram };
  seasonality: Record<EdaVariable, number[][]>;
  decomposition: {
    months: string[];
    observed: number[];
    trend: number[];
    seasonal: number[];
    residual: number[];
    trend_strength: number;
    seasonal_strength: number;
    outlier_months: string[];
  };
  stationarity: { series: string; adf_p: number; kpss_p: number; n: number; verdict: string }[];
  autocorrelation: { acf: number[]; pacf: number[]; band: number };
  lags: Record<WeatherColumn, { lag: number; r: number; band: number; n_effective: number }[]>;
  collinearity: { variables: WeatherColumn[]; correlation: number[][]; vif: number[] };
  effort_correlation: number | null;
}

export interface SourceState {
  name: string;
  label: string;
  connected: boolean;
  message: string;
}

export interface SourceStatus {
  active: SourceState;
  databricks: SourceState;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, init);
  } catch {
    throw new Error("無法連線到後端，請確認 make dev 仍在執行。");
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = typeof body?.detail === "string" ? body.detail : null;
    throw new Error(detail ?? `後端沒有正常回應（HTTP ${response.status}），請確認 make dev 仍在執行。`);
  }
  return body as T;
}

export const api = {
  overview: () => request<Overview>("/overview"),
  pipeline: () => request<PipelineStats>("/pipeline/stats"),
  series: (metric: Metric, anomaly: boolean) =>
    request<Series>(`/series/monthly?metric=${metric}&anomaly=${anomaly}`),
  ccm: (variable: Variable, E: number, deseasonalized: boolean) =>
    request<CcmResult>("/edm/ccm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ variable, E, deseasonalized }),
    }),
  simplex: (deseasonalized: boolean) =>
    request<SimplexResult>(`/edm/simplex?deseasonalized=${deseasonalized}`),
  baseline: () => request<Baseline>("/baseline/scores"),
  previews: () => request<Previews>("/pipeline/previews"),
  eda: (scope: Scope) => request<EdaReport>(`/eda?scope=${scope}`),
  comparison: () => request<Comparison>("/nonlinear/comparison"),
  nonlinearity: () => request<NonlinearityTest>("/nonlinear/test"),
  status: () => request<SourceStatus>("/datasource/status"),
};
