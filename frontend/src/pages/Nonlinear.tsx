import { useMemo, useState } from "react";
import { api, type Comparison, type NonlinearityTest } from "../api";
import { thetaOption } from "../charts/eda";
import { scoreHeight, scoreOption } from "../charts/options";
import { Chart } from "../components/Chart";
import { ScoreTable } from "../components/ScoreTable";
import { Sections } from "../components/Sections";
import { Async, Callout, DataTable, PageHeader, Panel, Segmented } from "../components/ui";
import { DATA_DESIGN, LADDER, REFERENCES, RISKS, TIMELINE, TREATMENT, VALIDATION } from "../content/modeling";
import { fixed, month, pValue } from "../format";
import { useApi } from "../useApi";

const METHODS: [string, string][] = [
  ["Simplex", "在歷史中找最相似的幾個狀態，看它們後來怎麼變，再取平均。用來決定需要幾期歷史（E）。"],
  ["S-map", "用全部歷史做迴歸，但越相似的狀態權重越高。θ 控制權重集中的程度，θ=0 就是一般線性模型。"],
  ["多變量 S-map", "把天氣也放進狀態。每個時間點都有自己的係數，可觀察天氣的作用何時變強或變弱。"],
];

function Methods() {
  return (
    <Panel title="從 CCM 到預測模型" note="CCM 找方向性證據；以下方法則用來檢驗非線性並做預測。">
      <dl className="essentials">
        {METHODS.map(([title, text]) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}
      </dl>
    </Panel>
  );
}

function ThetaTest({ data }: { data: NonlinearityTest }) {
  const [mode, setMode] = useState<"raw" | "detrended">("raw");
  const detrended = mode === "detrended";
  const option = useMemo(() => thetaOption(data, detrended), [data, detrended]);
  const passed = data.tests.filter((item) => item.p_value < 0.05);
  const describe = (item: (typeof passed)[number]) => `E=${item.E}${item.detrended ? "（去趨勢）" : ""}`;
  return (
    <>
      <div className="controls">
        <Segmented
          label="輸入序列"
          value={mode}
          options={[{ value: "raw", label: "去季節化" }, { value: "detrended", label: "去季節化＋去趨勢" }]}
          onChange={setMode}
        />
      </div>
      <Chart option={option} height={320} label="S-map 預測技巧隨 θ 的變化" exportName={`smap_theta_${mode}`} />
      <DataTable
        head={["E", "最佳 θ", "ρ 比線性增加", "替代資料 95% 門檻", "p 值"]}
        rows={data.tests.filter((item) => item.detrended === detrended).map((item) => [
          item.E, item.best_theta, fixed(item.delta_rho, 4), fixed(item.null_95, 4), pValue(item.p_value),
        ])}
      />
      <Callout level="neutral" title="目前沒有穩定的非線性證據">
        {`${data.tests.length} 組設定中，${passed.length === 0 ? "沒有任何一組" : `只有 ${passed.map(describe).join("、")}`} p<0.05，而且改善不到 ${fixed(Math.max(...data.tests.map((t) => t.delta_rho)) + 0.0005, 2)}。未校正多重比較，不足以主張台南月資料需要非線性模型。`}
      </Callout>
      <p className="panel-note">
        {`${data.period.map(month).join(" 至 ")}，${data.n} 個連續月份。每組以 ${data.surrogates} 條保留自相關的線性替代序列檢定。`}
      </p>
    </>
  );
}

function Scores({ data }: { data: Comparison }) {
  const option = useMemo(() => scoreOption(data.scores, 1, data.nonlinear_models), [data]);
  const best = data.scores[0];
  const candidate = data.scores.find((item) => data.nonlinear_models.includes(item.model))!;
  return (
    <>
      <Chart option={option} height={scoreHeight(data.scores.length)} label="基準與非線性模型的 MAE" exportName="nonlinear_comparison" />
      <ScoreTable scores={data.scores} />
      <p>
        {`EDM 類最好的是 ${candidate.label}，MAE ${fixed(candidate.mae_log, 3)}；${best.label}為 ${fixed(best.mae_log, 3)}。依升級條件，台南 pilot 應停在較簡單的模型。`}
      </p>
      <p className="panel-note">橘色為 EDM 類模型，灰色使用當月實際天氣。E 與 θ 每個月都只用訓練期重新選擇，測試月與基準模型相同。</p>
    </>
  );
}

function Pilot() {
  const comparison = useApi("comparison", api.comparison);
  return (
    <Panel title="台南試跑：樣本外比較">
      <Async state={comparison}>{(data) => <Scores data={data} />}</Async>
    </Panel>
  );
}

function Test() {
  const test = useApi("nonlinearity", api.nonlinearity);
  return (
    <Panel title="台南試跑：真的需要非線性嗎？" note="若動態是非線性的，θ 大於 0 時預測應明顯變好。">
      <Async state={test}>{(data) => <ThetaTest data={data} />}</Async>
      {test.loading && <p className="panel-note">後端剛啟動時，這項檢定約需半分鐘。</p>}
    </Panel>
  );
}

function Problem() {
  return (
    <Panel title="AMCD：先定義要支援的決定" note="以下是出發前的提案。我還沒看過 AMCD 的實際欄位，抵達後會依資料與現場需求修正。">
      <dl className="essentials">
        <div><dt>使用者與決定</dt><dd>防治人員每週決定先查哪些區、是否需要處理。</dd></div>
        <div><dt>預測</dt><dd>各誘捕站、各蚊種未來 1–4 週的捕獲數與不確定範圍。</dd></div>
        <div><dt>成功標準</dt><dd>比季節 naive 準、區間涵蓋率合理，並能提早指出高蚊量區。</dd></div>
      </dl>
    </Panel>
  );
}

function Definitions({ title, items }: { title: string; items: [string, string][] }) {
  return (
    <Panel title={title}>
      <dl className="definitions">
        {items.map(([term, text]) => <div key={term}><dt>{term}</dt><dd>{text}</dd></div>)}
      </dl>
    </Panel>
  );
}

function References() {
  return (
    <Panel title="方法文獻">
      <ul className="plain">
        {REFERENCES.map((item) => (
          <li key={item.url}><a href={item.url} target="_blank" rel="noreferrer">{item.label}</a></li>
        ))}
      </ul>
    </Panel>
  );
}

const SECTIONS = [
  { label: "方法", body: <Methods /> },
  { label: "非線性檢定", body: <Test /> },
  { label: "模型比較", body: <Pilot /> },
  { label: "AMCD 問題", body: <Problem /> },
  { label: "資料設計", body: <Panel title="AMCD：資料表設計"><DataTable {...DATA_DESIGN} /></Panel> },
  {
    label: "模型階梯",
    body: (
      <Panel title="AMCD：模型由簡到繁" note="每一層都要通過升級條件才往上，避免為了複雜而複雜。">
        <DataTable {...LADDER} />
      </Panel>
    ),
  },
  { label: "驗證", body: <Definitions title="AMCD：驗證設計" items={VALIDATION} /> },
  { label: "施藥效果", body: <Definitions title="AMCD：施藥效果要另外設計" items={TREATMENT} /> },
  { label: "12 週計畫", body: <Panel title="AMCD：12 週工作計畫"><DataTable {...TIMELINE} /></Panel> },
  { label: "風險", body: <Panel title="風險與備案"><DataTable {...RISKS} /></Panel> },
  { label: "文獻", body: <References /> },
];

export function Nonlinear() {
  return (
    <>
      <PageHeader title="非線性建模">先在台南資料上檢驗是否需要非線性，再規劃 AMCD 的做法。</PageHeader>
      <Sections items={SECTIONS} />
    </>
  );
}
