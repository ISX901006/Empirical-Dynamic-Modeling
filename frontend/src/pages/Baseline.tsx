import { useMemo, useState } from "react";
import { api, type Baseline as Data } from "../api";
import { predictionOption, scoreHeight, scoreOption } from "../charts/options";
import { Chart } from "../components/Chart";
import { ScoreTable } from "../components/ScoreTable";
import { Sections } from "../components/Sections";
import { Async, Callout, DataTable, PageHeader, Panel } from "../components/ui";
import { EVALUATION, MODEL_CHOICES, REJECTED } from "../content/modeling";
import { fixed, integer, month } from "../format";
import { useApi } from "../useApi";

function Results({ data }: { data: Data }) {
  const option = useMemo(() => scoreOption(data.scores), [data]);
  const { n_test, test_period, bootstraps } = data.parameters;
  const [first, second, third] = data.scores;
  const find = (model: string) => data.scores.find((item) => item.model === model)!;
  const gain = find("ridge_weather").mae_log - find("ridge").mae_log;
  return (
    <Panel
      title={`${first.label}誤差最低，但前三名只差 ${fixed(third.mae_log - first.mae_log, 3)}`}
      note={`樣本外 ${n_test} 個月（${test_period!.map(month).join(" 至 ")}），每次預測下一個月。灰色模型使用了當月實際天氣，只作對照。`}
    >
      <Chart option={option} height={scoreHeight(data.scores.length)} label="各基準模型的 MAE" exportName="baseline_mae" />
      <ScoreTable scores={data.scores} />
      <p className="panel-note">
        MAE、RMSE 與偏差為 log1p(BI) 尺度；偏差為正表示高估。MAE 差是與季節 naive 相比，負值較準；95% 區間由 {integer(bootstraps!)} 次區塊 bootstrap 估計。
      </p>
      <div className="two-columns">
        <Callout level="neutral" title="近期蚊量最有用">
          {`${first.label}、${second.label} 與 ${third.label}都使用近期蚊量，誤差約為季節 naive 的 ${Math.round((1 - first.skill) * 100)}%。模型越複雜，並沒有越準，因此新模型至少要贏過 Persistence。`}
        </Callout>
        <Callout level="neutral" title={gain > 0 ? "加入上月天氣沒有幫助" : "加入上月天氣略有幫助"}>
          {`Ridge 加入上月氣象後，MAE 從 ${fixed(find("ridge").mae_log, 3)} 變成 ${fixed(find("ridge_weather").mae_log, 3)}。這只代表月尺度上沒有額外預測力，不代表天氣不影響蚊子。`}
        </Callout>
      </div>
    </Panel>
  );
}

function Predictions({ data }: { data: Data }) {
  const [model, setModel] = useState(data.scores[0].model);
  const score = data.scores.find((item) => item.model === model)!;
  const option = useMemo(() => predictionOption(data.predictions, score), [data, score]);
  return (
    <Panel title="逐月預測" note="看模型在哪裡失準：是否漏掉高峰、是否一直偏高、是否慢一個月。">
      <div className="controls">
        <label className="select">
          模型
          <select value={model} onChange={(event) => setModel(event.target.value)}>
            {data.scores.map((item) => <option key={item.model} value={item.model}>{item.label}</option>)}
          </select>
        </label>
      </div>
      <Chart option={option} height={340} label={`${score.label}的逐月預測與實際值`} exportName={`prediction_${model}`} />
    </Panel>
  );
}

function Choices() {
  return (
    <Panel title="選了哪些模型，為什麼" note="由簡到繁，每多一層都要能回答一個新問題。">
      <DataTable {...MODEL_CHOICES} />
      <p>Ridge 的懲罰強度在訓練期內以時間序列交叉驗證選擇。SARIMA 每 12 個月重估參數，期間逐月更新狀態。</p>
    </Panel>
  );
}

function Evaluation() {
  return (
    <Panel title="怎麼公平比較">
      <dl className="essentials">
        {EVALUATION.map(([title, text]) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}
      </dl>
      <Callout level="warning" title="這組測試期不是完全沒看過">
        Pilot 開發過程中已看過全期結果，因此分數應視為偏樂觀的估計。到 AMCD 會先鎖定最近一年，直到最後才評估一次。
      </Callout>
    </Panel>
  );
}

function Rejected() {
  return (
    <Panel title="考慮過，但沒有採用">
      <DataTable {...REJECTED} />
    </Panel>
  );
}

export function Baseline() {
  const state = useApi("baseline", api.baseline);
  return (
    <>
      <PageHeader title="基準模型">先知道簡單模型能做到多好，才能判斷複雜模型值不值得。</PageHeader>
      <Async state={state}>
        {(data) => (
          <Sections
            items={[
              { label: "結果", body: <Results data={data} /> },
              { label: "模型選擇", body: <Choices /> },
              { label: "評估設計", body: <Evaluation /> },
              { label: "逐月預測", body: <Predictions data={data} /> },
              { label: "未採用模型", body: <Rejected /> },
            ]}
          />
        )}
      </Async>
    </>
  );
}
