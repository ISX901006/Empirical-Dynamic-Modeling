import { useMemo, useState } from "react";
import { api, type EdaReport, type EdaVariable, type Scope, type SurveyProfile } from "../api";
import {
  autocorrelationOption, decompositionOption, histogramOption, lagOption, panelOption, seasonalityOption,
  WEATHER_NAMES,
} from "../charts/eda";
import { Chart } from "../components/Chart";
import { type Section, Sections } from "../components/Sections";
import { Async, Callout, DataTable, PageHeader, Panel, Segmented } from "../components/ui";
import { fixed, integer, month, pValue } from "../format";
import { useApi } from "../useApi";
import { SeriesExplorer } from "./SeriesExplorer";

const NAMES: Record<string, string> = {
  BI: "布氏指數 BI", ...WEATHER_NAMES, households_surveyed: "調查戶數",
};
const percent = (value: number) => `${Math.round(value * 100)}%`;

/** 開發期相關最強的天氣與延遲，以及同一組合在全期的數值。 */
function strongestLag(development: EdaReport, full: EdaReport) {
  const all = Object.entries(development.lags).flatMap(([key, items]) =>
    items.map((item) => ({ key: key as keyof EdaReport["lags"], ...item })),
  );
  const top = all.reduce((best, item) => (Math.abs(item.r) > Math.abs(best.r) ? item : best));
  return { ...top, count: all.length, fullR: full.lags[top.key][top.lag].r };
}

interface Reports {
  development: EdaReport;
  full: EdaReport;
  survey: SurveyProfile;
}

function Decisions({ development, full, survey }: Reports) {
  const { raw, log1p } = development.histograms;
  const top = strongestLag(development, full);
  const first = survey.annual_bi[0];
  const last = survey.annual_bi[survey.annual_bi.length - 1];
  const rows = [
    ["目標分布", `BI 右偏，偏度 ${fixed(raw.skew)}；取 log1p 後為 ${fixed(log1p.skew)}`, "以 log1p(BI) 為目標，避免少數高峰主導誤差"],
    ["抽樣組成", `每年都有調查的 ${survey.panel_villages} 里，BI 也從 ${fixed(first.panel)} 降到 ${fixed(last.panel)}`, "下降不只是換了調查地點，保留趨勢讓模型學習"],
    ["季節性", `季節強度 ${fixed(development.decomposition.seasonal_strength)}（最高 1）`, "以季節 naive 作為比較基準；CCM 先去季節化"],
    ["平穩性", `開發期${development.stationarity[0].verdict}；全期則${full.stationarity[0].verdict}`, "用擴張視窗持續重新訓練，不假設水準固定"],
    ["記憶", `去季節化後 ACF(1)=${fixed(development.autocorrelation.acf[0])}，PACF 在延遲 1 之後不明顯`, "模型納入上個月的值，SARIMA 使用 AR(1)"],
    ["天氣延遲", `開發期最強為${WEATHER_NAMES[top.key]}領先 ${top.lag} 個月，r=${fixed(top.r)}；全期只剩 ${fixed(top.fullR)}`, "不依最高相關挑延遲，事先固定用前一個月"],
    ["共線性", `VIF 最高 ${fixed(Math.max(...development.collinearity.vif))}`, "三個氣象變數可以並存，仍用 Ridge 控制小樣本變異"],
  ];
  return (
    <Panel
      title="EDA 帶來的建模決定"
      note={`依據 ${development.period.map(month).join(" 至 ")} 的開發期資料，也就是樣本外評估開始之前。抽樣組成一項使用全期。`}
    >
      <DataTable head={["檢查", "看到什麼", "所以怎麼做"]} rows={rows} />
      <Callout level="warning" title="為什麼要分開發期與全期">
        {`只看開發期，${WEATHER_NAMES[top.key]}的 ${top.lag} 個月延遲像是重要發現；放到全期卻幾乎消失。一次檢查 ${top.count} 個組合，本來就容易出現偶然的高相關。若用它挑特徵，模型會學到雜訊。`}
      </Callout>
    </Panel>
  );
}

function Profile({ report }: { report: EdaReport }) {
  const digits = (name: string) => (name === "households_surveyed" ? 0 : 1);
  return (
    <Panel title="變數剖析" note={`${report.n} 個月。平均與中位數差很多，代表分布偏斜。`}>
      <DataTable
        head={["變數", "有值", "缺值", "平均", "標準差", "最小", "中位數", "最大", "偏度"]}
        rows={report.profile.map((item) => {
          const show = (value: number | null) =>
            item.variable === "households_surveyed" && value != null
              ? integer(Math.round(value))
              : fixed(value, item.variable === "BI" ? 2 : digits(item.variable));
          return [
            NAMES[item.variable], item.n!, item.missing!, show(item.mean), show(item.sd), show(item.min),
            show(item.median), show(item.max), fixed(item.skew),
          ];
        })}
      />
    </Panel>
  );
}

function Distribution({ report, survey }: { report: EdaReport; survey: SurveyProfile }) {
  const option = useMemo(() => histogramOption(report.histograms), [report]);
  return (
    <Panel title="目標變數的分布" note="左邊是原始 BI，右邊是 log1p 轉換後。">
      <Chart option={option} height={270} label="BI 與 log1p(BI) 的直方圖" exportName="eda_distribution" />
      <p>
        <strong>單筆調查更極端：</strong>
        {`${percent(survey.zero_share)} 的調查沒有陽性容器，最多則有 ${survey.max_positive} 個；變異數是平均的 ${fixed(survey.variance_positive / survey.mean_positive, 1)} 倍。月合計可以降低雜訊，若改以單筆或單站建模，就應使用負二項分布等計數模型。`}
      </p>
    </Panel>
  );
}

function Sampling({ report, survey }: { report: EdaReport; survey: SurveyProfile }) {
  const option = useMemo(() => panelOption(survey), [survey]);
  const counts = survey.annual_bi.map((item) => item.villages);
  return (
    <Panel
      title="BI 下降是真的，還是換了調查地點？"
      note={`每年調查的里數介於 ${Math.min(...counts)} 與 ${Math.max(...counts)} 之間。固定同一批里重算，可排除一部分抽樣組成的影響。`}
    >
      <Chart option={option} height={290} label="全部里與固定里的年 BI" exportName="eda_fixed_panel" />
      <p>
        兩條線走勢相近，表示下降不只是因為換了里。固定的里占 {percent(survey.panel_share)} 的調查，但里內查哪些戶、調查標準是否改變，資料無法判斷。
      </p>
      <p>
        月調查戶數與月 BI 的 Spearman 相關為 {fixed(report.effort_correlation)}，因此把努力量與指數放在一起看。
      </p>
    </Panel>
  );
}

const SEASONAL: { value: EdaVariable; label: string }[] = [
  { value: "BI", label: "BI" },
  { value: "temp_mean", label: "溫度" },
  { value: "precip_sum", label: "雨量" },
  { value: "rh_mean", label: "濕度" },
];

function Seasonality({ report }: { report: EdaReport }) {
  const [variable, setVariable] = useState<EdaVariable>("BI");
  const option = useMemo(() => seasonalityOption(report.seasonality[variable], NAMES[variable]), [report, variable]);
  return (
    <Panel title="季節性" note="每個曆月的分布。盒子是中間 50%，線到最小與最大值。">
      <div className="controls"><Segmented label="變數" value={variable} options={SEASONAL} onChange={setVariable} /></div>
      <Chart option={option} height={300} label={`${NAMES[variable]} 各月份盒鬚圖`} exportName={`eda_season_${variable}`} />
      <p>BI 與天氣都有年週期，所以直接算相關或 CCM，會把「一起在夏天升高」誤認為關係。</p>
    </Panel>
  );
}

function Decomposition({ report }: { report: EdaReport }) {
  const data = report.decomposition;
  const option = useMemo(() => decompositionOption(data), [data]);
  return (
    <Panel
      title="STL 分解"
      note={`${report.segment.map(month).join(" 至 ")}，共 ${report.n_segment} 個連續月份。STL 不接受缺值，因此從缺月之後開始，不做插補。`}
    >
      <Chart option={option} height={510} label="log1p(BI) 的 STL 分解" exportName="eda_stl" />
      <p>
        趨勢強度 {fixed(data.trend_strength)}、季節強度 {fixed(data.seasonal_strength)}。
        {data.outlier_months.length > 0
          ? `殘差離群月份：${data.outlier_months.map(month).join("、")}。保留在資料中，因為沒有證據顯示登錄錯誤。`
          : "沒有明顯離群的殘差。"}
      </p>
    </Panel>
  );
}

function Stationarity({ report }: { report: EdaReport }) {
  const option = useMemo(() => autocorrelationOption(report.autocorrelation), [report]);
  return (
    <Panel title="平穩性與自相關" note="ADF 的虛無假設是「不平穩」，KPSS 則是「平穩」，兩者一起看才可靠。">
      <DataTable
        head={["序列", "n", "ADF p", "KPSS p", "判讀"]}
        rows={report.stationarity.map((item) => [
          item.series, item.n, pValue(item.adf_p),
          item.kpss_p >= 0.1 ? "≥0.100" : item.kpss_p <= 0.01 ? "≤0.010" : pValue(item.kpss_p),
          item.verdict,
        ])}
      />
      <Chart option={option} height={280} label="去季節化 log1p(BI) 的 ACF 與 PACF" exportName="eda_acf" />
      <p>圖為去季節化後的 log1p(BI)。樣本少時檢定力低，結果只用來輔助判斷。</p>
      <p>SARIMA 的季節差分是依常用設定事先決定的：開發期的檢定不支持差分，全期則支持。這是模型假設，不是檢定選出來的結果。</p>
    </Panel>
  );
}

function Lags({ report }: { report: EdaReport }) {
  const option = useMemo(() => lagOption(report.lags), [report]);
  return (
    <Panel title="天氣領先幾個月？" note="去季節化並移除線性趨勢後的相關。虛線為依自相關修正有效樣本數的 95% 界線，未校正多重比較。">
      <Chart option={option} height={280} label="三個氣象變數領先 0 至 6 個月的相關" exportName="eda_lags" />
      <p>月資料看不到一至兩週的反應。到 AMCD 若有週資料，這張圖要重做。</p>
    </Panel>
  );
}

function Collinearity({ report }: { report: EdaReport }) {
  const { variables, correlation, vif } = report.collinearity;
  return (
    <Panel title="氣象變數的共線性" note="去季節化後的 Spearman 相關與 VIF。VIF 超過 5 通常表示難以分開各變數的作用。">
      <DataTable
        head={["變數", ...variables.map((name) => WEATHER_NAMES[name]), "VIF"]}
        rows={variables.map((name, i) => [WEATHER_NAMES[name], ...correlation[i].map((v) => fixed(v)), fixed(vif[i])])}
      />
    </Panel>
  );
}

function Report(reports: Reports) {
  const [scope, setScope] = useState<Scope>("development");
  const report = reports[scope];
  const { survey } = reports;
  const items: Section[] = [
    { label: "建模決定", body: <Decisions {...reports} /> },
    { label: "時間序列", body: <SeriesExplorer /> },
    { label: "變數剖析", body: <Profile report={report} /> },
    { label: "目標分布", body: <Distribution report={report} survey={survey} /> },
    { label: "抽樣偏誤", body: <Sampling report={report} survey={survey} /> },
    { label: "季節性", body: <Seasonality report={report} /> },
    { label: "STL 分解", body: <Decomposition report={report} /> },
    { label: "平穩性", body: <Stationarity report={report} /> },
    { label: "天氣延遲", body: <Lags report={report} /> },
    { label: "共線性", body: <Collinearity report={report} /> },
  ];
  return (
    <>
      <div className="controls scope">
        <Segmented
          label="圖表使用的期間"
          value={scope}
          options={[
            { value: "development", label: `開發期 ${reports.development.period.map(month).join("–")}` },
            { value: "full", label: `全期 ${reports.full.period.map(month).join("–")}` },
          ]}
          onChange={setScope}
        />
      </div>
      <Sections items={items} />
    </>
  );
}

const load = async (): Promise<Reports> => {
  const [development, full, pipeline] = await Promise.all([api.eda("development"), api.eda("full"), api.pipeline()]);
  return { development, full, survey: pipeline.survey_profile };
};

export function Eda() {
  const state = useApi("eda", load);
  return (
    <>
      <PageHeader title="資料探索 EDA">每項檢查都回答一個問題：這會怎麼改變後面的模型？</PageHeader>
      <Async state={state}>{(reports) => <Report {...reports} />}</Async>
    </>
  );
}
