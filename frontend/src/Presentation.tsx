import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { api, type Baseline, type CcmResult, type Comparison, type Series } from "./api";
import { ccmOption, scoreOption, seriesOption } from "./charts/options";
import { Chart } from "./components/Chart";
import { PipelineFlow } from "./components/PipelineFlow";
import { Async } from "./components/ui";
import { fixed } from "./format";
import { useApi } from "./useApi";

const SCALE = 1.35;

function SeriesSlide({ series }: { series: Series }) {
  const option = useMemo(() => seriesOption(series, [], SCALE), [series]);
  return <Chart option={option} height={540} label="BI 月時間序列與調查戶數" />;
}

function CcmSlide({ results }: { results: CcmResult[] }) {
  const options = useMemo(() => {
    const values = results.flatMap((r) => r.curve.flatMap((p) => [p.correct, p.reverse]));
    const range: [number, number] = [
      Math.min(0, Math.floor(Math.min(...values) * 10) / 10),
      Math.ceil(Math.max(...values) * 10) / 10,
    ];
    return results.map((result) => ccmOption(result, 1.15, range));
  }, [results]);
  return (
    <>
    <div className="two-columns">
      {results.map((result, index) => (
        <div key={`${result.deseasonalized}`}>
          <h2>{result.deseasonalized ? "去季節化" : "原始資料"}</h2>
          <Chart option={options[index]} height={400} label={result.interpretation.title} />
          <p>{result.interpretation.title}</p>
        </div>
      ))}
    </div>
    <p className="slide-note">E=3。濕度的訊號在 E=2、4、5 未通過替代資料檢定，屬探索性證據。</p>
    </>
  );
}

function BaselineSlide({ data }: { data: Baseline }) {
  const option = useMemo(() => scoreOption(data.scores, 1.4), [data]);
  return (
    <>
      <Chart option={option} height={480} label="各基準模型的 MAE" />
      <p>
        {data.scores[0].label}誤差最低（{fixed(data.scores[0].mae_log, 3)}），但前三名幾乎同分。灰色使用了當月實際氣象，只作對照。
      </p>
    </>
  );
}

function NonlinearSlide({ data }: { data: Comparison }) {
  const option = useMemo(() => scoreOption(data.scores, 1.2, data.nonlinear_models), [data]);
  return (
    <>
      <Chart option={option} height={520} label="基準與非線性模型的 MAE" />
      <p>橘色為 EDM 類模型。在台南月資料上，更複雜的模型沒有換來更好的預測。</p>
    </>
  );
}

export function Presentation({ onClose }: { onClose: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const pipeline = useApi("p-pipeline", api.pipeline);
  const series = useApi("p-series", () => api.series("BI", false));
  const ccm = useApi("p-ccm", () => Promise.all([api.ccm("rh", 3, false), api.ccm("rh", 3, true)]));
  const baseline = useApi("p-baseline", api.baseline);

  const comparison = useApi("p-comparison", api.comparison);

  const slides: { title: string; body: ReactNode }[] = [
    {
      title: "11 個年度檔案，整理成一張月資料表",
      body: <Async state={pipeline}>{(data) => <PipelineFlow layers={data.layers} />}</Async>,
    },
    {
      title: "布氏指數有明顯季節性，近年整體下降",
      body: <Async state={series}>{(data) => <SeriesSlide series={data} />}</Async>,
    },
    {
      title: "濕度：去除季節後，CCM 方向才合理",
      body: <Async state={ccm}>{(data) => <CcmSlide results={data} />}</Async>,
    },
    {
      title: "先問簡單模型能做到多好",
      body: <Async state={baseline}>{(data) => <BaselineSlide data={data} />}</Async>,
    },
    {
      title: "非線性模型目前沒有勝出",
      body: <Async state={comparison}>{(data) => <NonlinearSlide data={data} />}</Async>,
    },
  ];
  const last = slides.length - 1;

  useEffect(() => {
    root.current?.focus();
    // 瀏覽器拒絕全螢幕時，仍以覆蓋整個視窗的版面播放。
    root.current?.requestFullscreen?.().catch(() => undefined);
    return () => {
      if (document.fullscreenElement) void document.exitFullscreen();
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight" || event.key === "PageDown") setIndex((i) => Math.min(last, i + 1));
      if (event.key === "ArrowLeft" || event.key === "PageUp") setIndex((i) => Math.max(0, i - 1));
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last, onClose]);

  return (
    <div className="presentation" ref={root} role="dialog" aria-modal="true" aria-label="簡報模式" tabIndex={-1}>
      <h1>{slides[index].title}</h1>
      <div className="slide-body">{slides[index].body}</div>
      <footer>
        <button type="button" onClick={onClose}>結束</button>
        <span>{index + 1}／{slides.length}</span>
        <div>
          <button type="button" disabled={index === 0} onClick={() => setIndex(index - 1)}>上一頁</button>
          <button type="button" disabled={index === last} onClick={() => setIndex(index + 1)}>下一頁</button>
        </div>
      </footer>
    </div>
  );
}
