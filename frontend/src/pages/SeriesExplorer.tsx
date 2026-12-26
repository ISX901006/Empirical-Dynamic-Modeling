import { useMemo, useState } from "react";
import { api, type Metric, type Series } from "../api";
import { seriesHeight, seriesOption, type WeatherKey, weatherLabel } from "../charts/options";
import { Chart } from "../components/Chart";
import { Async, Panel, Segmented, TableDetails } from "../components/ui";
import { fixed, integer } from "../format";
import { useApi } from "../useApi";

const METRICS: { value: Metric; label: string; note: string }[] = [
  { value: "BI", label: "布氏指數 BI", note: "每 100 戶的陽性容器數" },
  { value: "HI", label: "住家指數 HI", note: "陽性戶數占調查戶數的百分比" },
  { value: "CI", label: "容器指數 CI", note: "陽性容器占檢查容器的百分比" },
];
const WEATHER = Object.keys(weatherLabel) as WeatherKey[];

function SeriesChart({ series, weather }: { series: Series; weather: WeatherKey[] }) {
  const option = useMemo(() => seriesOption(series, weather), [series, weather]);
  const mode = series.anomaly ? "anomaly" : "原始值";
  return (
    <>
      <Chart
        option={option}
        height={seriesHeight(weather.length)}
        label={`${series.metric} 月時間序列（${mode}）與調查戶數`}
        exportName={`monthly_${series.metric}_${series.anomaly ? "anomaly" : "raw"}`}
      />
      <TableDetails
        head={["月份", series.metric, "調查戶數", ...WEATHER.map((key) => weatherLabel[key])]}
        rows={series.points.map((point) => [
          point.month,
          fixed(point.value),
          integer(point.households_surveyed),
          ...WEATHER.map((key) => fixed(point[key], 1)),
        ])}
      />
    </>
  );
}

export function SeriesExplorer() {
  const [metric, setMetric] = useState<Metric>("BI");
  const [mode, setMode] = useState<"raw" | "anomaly">("raw");
  const [weather, setWeather] = useState<WeatherKey[]>(["temp_mean"]);
  const state = useApi(`${metric}-${mode}`, () => api.series(metric, mode === "anomaly"));
  const toggle = (key: WeatherKey) =>
    setWeather(WEATHER.filter((item) => weather.includes(item) !== (item === key)));

  return (
    <>
      <div className="controls">
        <Segmented label="指標" value={metric} options={METRICS} onChange={setMetric} />
        <Segmented
          label="數值"
          value={mode}
          options={[{ value: "raw", label: "原始值" }, { value: "anomaly", label: "Anomaly" }]}
          onChange={setMode}
        />
        <fieldset className="checks">
          <legend>氣象變數</legend>
          {WEATHER.map((key) => (
            <label key={key}>
              <input type="checkbox" checked={weather.includes(key)} onChange={() => toggle(key)} />
              {weatherLabel[key]}
            </label>
          ))}
        </fieldset>
      </div>
      <Panel
        title={METRICS.find((item) => item.value === metric)!.label}
        note={
          mode === "anomaly"
            ? "Anomaly 為減去該曆月歷年平均後的偏離值；調查戶數維持原始值。"
            : `${METRICS.find((item) => item.value === metric)!.note}。線條中斷處為無調查月份。`
        }
      >
        <Async state={state}>{(series) => <SeriesChart series={series} weather={weather} />}</Async>
      </Panel>
    </>
  );
}
