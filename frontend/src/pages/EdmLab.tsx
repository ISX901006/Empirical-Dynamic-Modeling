import { useMemo, useState } from "react";
import { api, type CcmResult, type SimplexResult, type Variable } from "../api";
import { ccmOption, simplexOption } from "../charts/options";
import { Chart } from "../components/Chart";
import { Async, Callout, Loading, PageHeader, Panel, Segmented, TableDetails } from "../components/ui";
import { fixed, integer, month, pValue } from "../format";
import { useApi } from "../useApi";

interface Settings {
  variable: Variable;
  E: number;
  mode: "raw" | "deseasonalized";
}

const VARIABLES: { value: Variable; label: string }[] = [
  { value: "precip", label: "雨量" },
  { value: "temp", label: "溫度" },
  { value: "rh", label: "相對濕度" },
];
const keyOf = (settings: Settings) => `${settings.variable}-${settings.E}-${settings.mode}`;

function Controls({ draft, loading, stale, onChange, onRun }: {
  draft: Settings;
  loading: boolean;
  stale: boolean;
  onChange: (settings: Settings) => void;
  onRun: () => void;
}) {
  return (
    <div className="controls">
      <Segmented
        label="氣象變數"
        value={draft.variable}
        options={VARIABLES}
        onChange={(variable) => onChange({ ...draft, variable })}
      />
      <Segmented
        label="資料"
        value={draft.mode}
        options={[{ value: "raw", label: "原始" }, { value: "deseasonalized", label: "去季節化" }]}
        onChange={(mode) => onChange({ ...draft, mode })}
      />
      <label className="slider">
        嵌入維度 E = {draft.E}
        <input
          type="range"
          min={2}
          max={5}
          value={draft.E}
          onChange={(event) => onChange({ ...draft, E: Number(event.target.value) })}
        />
      </label>
      <div className="run">
        <button type="button" className="primary" disabled={loading} onClick={onRun}>
          {loading ? "計算中" : "執行 CCM"}
        </button>
        <small aria-live="polite">{stale && !loading ? "設定已變更，下圖仍是上次結果" : ""}</small>
      </div>
    </div>
  );
}

function Reproducibility({ result }: { result: CcmResult }) {
  const p = result.parameters;
  const rows: [string, string][] = [
    ["Seed", `${p.seed}`],
    ["資料期間", `${month(p.period[0])} 至 ${month(p.period[1])}`],
    ["n", `${p.n_months} 個月（${p.n_observed} 個月有觀測）`],
    ["E／τ／Tp", `${p.E}／${p.tau}／${p.Tp}`],
    ["每個 LibSize 抽樣", `${p.samples} 次`],
    ["pyEDM", p.pyedm_version],
    ["資料版本", p.data_version],
    ["計算時間", `${result.elapsed_seconds} 秒${result.cached ? "（取自快取）" : ""}`],
  ];
  return (
    <dl className="parameters">
      {rows.map(([name, value]) => (
        <div key={name}><dt>{name}</dt><dd>{value}</dd></div>
      ))}
    </dl>
  );
}

function CcmPanel({ result }: { result: CcmResult }) {
  const option = useMemo(() => ccmOption(result), [result]);
  const mode = result.deseasonalized ? "去季節化" : "原始資料";
  return (
    <Panel
      title={`${result.variable_label} × 蚊群：${mode}，E=${result.parameters.E}`}
      note="CCM 的邏輯與直覺相反：若天氣影響蚊群，蚊群的流形就能反推天氣。"
    >
      <Chart
        option={option}
        height={380}
        label={`${result.variable_label} CCM 收斂曲線（${mode}）`}
        exportName={`ccm_${result.variable}_E${result.parameters.E}_${result.deseasonalized ? "anomaly" : "raw"}`}
      />
      <TableDetails
        head={["LibSize", "正確方向 ρ", "反方向 ρ"]}
        rows={result.curve.map((point) => [point.lib_size, fixed(point.correct, 3), fixed(point.reverse, 3)])}
      />
    </Panel>
  );
}

function SimplexPanel({ result }: { result: SimplexResult }) {
  const option = useMemo(() => simplexOption(result), [result]);
  return (
    <>
      <Chart option={option} height={210} label="Simplex 嵌入維度掃描" />
      <p className="panel-note">
        E={result.best_E} 的 ρ 最高，但各 E 差距不大。預測對象是 log1p(BI)
        {result.deseasonalized ? " anomaly" : "，含季節性"}。
      </p>
    </>
  );
}

function Surrogate({ result }: { result: CcmResult }) {
  if (!result.surrogate) {
    return <p className="panel-note">原始資料模式不做替代資料檢定，因為隨機化相位會破壞共同季節。</p>;
  }
  const { p_value, null_95, surrogates, observed } = result.surrogate;
  return (
    <p className="panel-note">
      使用全部可用月份時 ρ={fixed(observed)}；{integer(surrogates)} 組隨機天氣序列的第 95 百分位為{" "}
      {fixed(null_95)}，單尾 p={pValue(p_value)}。
    </p>
  );
}

export function EdmLab() {
  const [draft, setDraft] = useState<Settings>({ variable: "rh", E: 3, mode: "deseasonalized" });
  const [active, setActive] = useState(draft);
  const [run, setRun] = useState(0);
  const ccm = useApi(`${keyOf(active)}-${run}`, () =>
    api.ccm(active.variable, active.E, active.mode === "deseasonalized"),
  );
  const simplex = useApi(active.mode, () => api.simplex(active.mode === "deseasonalized"));
  const execute = () => {
    setActive(draft);
    setRun(run + 1);
  };

  return (
    <>
      <PageHeader title="EDM 實驗室">切換變數、嵌入維度與季節處理，觀察 CCM 是否收斂、方向是否合理。</PageHeader>
      <Controls
        draft={draft}
        loading={ccm.loading}
        stale={keyOf(draft) !== keyOf(active)}
        onChange={setDraft}
        onRun={execute}
      />
      {ccm.loading && ccm.data && <Loading text="正在計算 CCM 與替代資料檢定" />}
      <Async state={ccm}>
        {(result) => (
          <div className="lab">
            <CcmPanel result={result} />
            <aside>
              <Panel title="結果解讀">
                <Callout level={result.interpretation.level} title={result.interpretation.title}>
                  {result.interpretation.text}
                </Callout>
                <Surrogate result={result} />
              </Panel>
              <Panel title="Simplex：E 掃描">
                <Async state={simplex}>{(data) => <SimplexPanel result={data} />}</Async>
              </Panel>
            </aside>
            <Panel title="參數與重現資訊"><Reproducibility result={result} /></Panel>
          </div>
        )}
      </Async>
    </>
  );
}
