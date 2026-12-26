import type { EChartsCoreOption } from "echarts/core";
import type { EdaReport, Histogram, NonlinearityTest, SurveyProfile, WeatherColumn } from "../api";
import { fixed } from "../format";
import { axisStyle, color, fontFamily, tooltipStyle } from "./theme";

const axis = axisStyle(1);
const legend = { top: 0, left: 0, itemWidth: 18, itemHeight: 8, textStyle: { color: color.ink, fontFamily } };
const paneName = { nameTextStyle: { ...axis.nameTextStyle, align: "left", color: color.ink } };
const MONTHS = Array.from({ length: 12 }, (_, index) => `${index + 1}月`);

interface Pane {
  name: string;
  categories: (string | number)[];
  series: Record<string, unknown>[];
  xName?: string;
}

/** 並排的小圖；給 range（最小、最大、間距）時共用同一個 y 範圍，方便比較。 */
function panes(items: Pane[], range?: [number, number, number]): EChartsCoreOption {
  const width = 100 / items.length;
  return {
    tooltip: { ...tooltipStyle, trigger: "axis", valueFormatter: (v: number) => fixed(v, 2) },
    grid: items.map((_, i) => ({
      left: `${i * width + 4}%`,
      width: `${width - 5.5}%`,
      top: 36,
      bottom: 46,
    })),
    xAxis: items.map((pane, i) => ({
      ...axis,
      type: "category",
      gridIndex: i,
      data: pane.categories,
      name: pane.xName,
      nameLocation: "middle",
      nameGap: 28,
    })),
    yAxis: items.map((pane, i) => ({
      ...axis,
      ...paneName,
      type: "value",
      gridIndex: i,
      name: pane.name,
      splitNumber: 4,
      min: range?.[0],
      max: range?.[1],
      interval: range?.[2],
    })),
    series: items.flatMap((pane, i) => pane.series.map((s) => ({ ...s, xAxisIndex: i, yAxisIndex: i }))),
  };
}

const bandLines = (band: number[]) =>
  [1, -1].map((sign) => ({
    name: sign === 1 ? "95% 上界" : "95% 下界",
    type: "line",
    data: band.map((value) => sign * value),
    showSymbol: false,
    lineStyle: { type: "dashed", width: 1.5, color: color.secondary },
    itemStyle: { color: color.secondary },
  }));

export function histogramOption({ raw, log1p }: EdaReport["histograms"]): EChartsCoreOption {
  const pane = (name: string, data: Histogram): Pane => ({
    name: `${name}（月數）`,
    xName: "區間下界",
    categories: data.edges.slice(0, -1).map((edge) => edge.toFixed(1)),
    series: [
      { name: "月數", type: "bar", barWidth: "92%", data: data.counts, itemStyle: { color: color.correct } },
    ],
  });
  return {
    ...panes([pane("BI", raw), pane("log1p(BI)", log1p)]),
    tooltip: { ...tooltipStyle, trigger: "axis", valueFormatter: (v: number) => `${v}` },
  };
}

export function seasonalityOption(quantiles: number[][], name: string): EChartsCoreOption {
  const labels = ["最小", "Q1", "中位數", "Q3", "最大"];
  return {
    grid: { left: 52, right: 12, top: 36, bottom: 28 },
    tooltip: {
      ...tooltipStyle,
      formatter: ({ name: month, dataIndex }: { name: string; dataIndex: number }) =>
        [month, ...labels.map((label, i) => `${label} ${fixed(quantiles[dataIndex][i])}`)].join("<br/>"),
    },
    xAxis: { ...axis, type: "category", data: MONTHS },
    yAxis: { ...axis, ...paneName, type: "value", name, scale: true, splitNumber: 4 },
    series: [
      {
        type: "boxplot",
        data: quantiles,
        itemStyle: { color: "#dcebfb", borderColor: color.correct, borderWidth: 1.5 },
      },
    ],
  };
}

export function decompositionOption(data: EdaReport["decomposition"]): EChartsCoreOption {
  const parts = [
    ["觀測值 log1p(BI)", data.observed],
    ["趨勢", data.trend],
    ["季節", data.seasonal],
    ["殘差", data.residual],
  ] as const;
  return {
    axisPointer: { link: [{ xAxisIndex: "all" }] },
    tooltip: { ...tooltipStyle, trigger: "axis", valueFormatter: (v: number) => fixed(v, 2) },
    grid: parts.map((_, i) => ({ left: 52, right: 20, top: 28 + i * 118, height: 78 })),
    xAxis: parts.map((_, i) => ({
      ...axis,
      type: "category",
      gridIndex: i,
      data: data.months,
      axisLabel: {
        ...axis.axisLabel,
        show: i === parts.length - 1,
        interval: (_index: number, value: string) => value.endsWith("-01"),
        formatter: (value: string) => value.slice(0, 4),
      },
    })),
    yAxis: parts.map(([name], i) => ({
      ...axis, ...paneName, type: "value", gridIndex: i, name, splitNumber: 2, scale: true,
    })),
    series: parts.map(([name, values], i) => ({
      name,
      type: "line",
      xAxisIndex: i,
      yAxisIndex: i,
      data: values,
      showSymbol: false,
      lineStyle: { width: 2 },
      itemStyle: { color: i === 0 ? color.ink : color.correct },
    })),
  };
}

export function autocorrelationOption(data: EdaReport["autocorrelation"]): EChartsCoreOption {
  const pane = (name: string, values: number[]): Pane => ({
    name,
    xName: "延遲（月）",
    categories: values.map((_, i) => i + 1),
    series: [
      { name, type: "bar", barWidth: "45%", data: values, itemStyle: { color: color.correct } },
      ...bandLines(values.map(() => data.band)),
    ],
  });
  return panes([pane("ACF", data.acf), pane("PACF", data.pacf)], [-0.5, 1, 0.5]);
}

export const WEATHER_NAMES: Record<WeatherColumn, string> = {
  precip_sum: "雨量",
  temp_mean: "溫度",
  rh_mean: "相對濕度",
};

export function lagOption(lags: EdaReport["lags"]): EChartsCoreOption {
  return panes(
    (Object.keys(WEATHER_NAMES) as WeatherColumn[]).map((key) => ({
      name: `${WEATHER_NAMES[key]}（r）`,
      xName: "天氣領先月數",
      categories: lags[key].map((item) => item.lag),
      series: [
        {
          name: "相關係數",
          type: "bar",
          barWidth: "45%",
          data: lags[key].map((item) => item.r),
          itemStyle: { color: color.correct },
        },
        ...bandLines(lags[key].map((item) => item.band)),
      ],
    })),
    [-0.8, 0.8, 0.4],
  );
}

export function panelOption({ annual_bi, panel_villages }: SurveyProfile): EChartsCoreOption {
  const line = (name: string, key: "overall" | "panel", stroke: string, dash: string) => ({
    name,
    type: "line",
    data: annual_bi.map((item) => item[key]),
    symbolSize: 7,
    lineStyle: { width: 2.5, type: dash },
    itemStyle: { color: stroke },
  });
  return {
    legend,
    grid: { left: 44, right: 16, top: 56, bottom: 28 },
    tooltip: { ...tooltipStyle, trigger: "axis", valueFormatter: (v: number) => fixed(v, 2) },
    xAxis: { ...axis, type: "category", data: annual_bi.map((item) => `${item.year}`) },
    yAxis: { ...axis, type: "value", name: "年 BI", min: 0 },
    series: [
      line("全部里", "overall", color.correct, "solid"),
      line(`每年都有調查的 ${panel_villages} 里`, "panel", color.reverse, "dashed"),
    ],
  };
}

const E_COLORS = [color.correct, color.reverse, color.third, color.ink];

export function thetaOption(result: NonlinearityTest, detrended: boolean): EChartsCoreOption {
  const tests = result.tests.filter((item) => item.detrended === detrended);
  return {
    legend,
    grid: { left: 56, right: 20, top: 56, bottom: 46 },
    tooltip: { ...tooltipStyle, trigger: "axis", valueFormatter: (v: number) => `ρ ${fixed(v, 3)}` },
    xAxis: {
      ...axis,
      type: "category",
      data: result.thetas.map(String),
      name: "θ（0 為線性，越大越局部）",
      nameLocation: "middle",
      nameGap: 28,
    },
    yAxis: {
      ...axis, type: "value", name: "ρ", scale: true,
      axisLabel: { ...axis.axisLabel, formatter: (v: number) => v.toFixed(2) },
    },
    series: tests.map((test, i) => ({
      name: `E=${test.E}`,
      type: "line",
      data: test.rho,
      symbolSize: 6,
      lineStyle: { width: 2 },
      itemStyle: { color: E_COLORS[i] },
    })),
  };
}
