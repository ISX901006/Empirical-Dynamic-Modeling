import { BarChart, BoxplotChart, LineChart } from "echarts/charts";
import {
  DataZoomInsideComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
} from "echarts/components";
import * as echarts from "echarts/core";
import { LabelLayout } from "echarts/features";
import { CanvasRenderer } from "echarts/renderers";
import { useEffect, useRef } from "react";

echarts.use([
  BarChart,
  BoxplotChart,
  LineChart,
  DataZoomInsideComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  LabelLayout,
  CanvasRenderer,
]);

interface Props {
  option: echarts.EChartsCoreOption;
  height: number | string;
  label: string;
  /** 有檔名時顯示匯出按鈕。 */
  exportName?: string;
}

function savePng(chart: echarts.ECharts, name: string) {
  const link = document.createElement("a");
  link.href = chart.getDataURL({ type: "png", pixelRatio: 2, backgroundColor: "#ffffff" });
  link.download = `${name}.png`;
  link.click();
}

export function Chart({ option, height, label, exportName }: Props) {
  const element = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const instance = echarts.init(element.current!);
    chart.current = instance;
    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(element.current!);
    return () => {
      observer.disconnect();
      instance.dispose();
    };
  }, []);

  useEffect(() => {
    chart.current?.setOption(option, { notMerge: true });
  }, [option]);

  return (
    <div className="chart">
      <div ref={element} role="img" aria-label={label} style={{ height }} />
      {exportName && (
        <button
          type="button"
          className="text-button"
          onClick={() => chart.current && savePng(chart.current, exportName)}
        >
          匯出 PNG
        </button>
      )}
    </div>
  );
}
