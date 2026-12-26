import type { EChartsCoreOption } from "echarts/core";
import type { CcmResult, Prediction, Score, Series, SeriesPoint, SimplexResult } from "../api";
import { fixed, integer } from "../format";
import { axisStyle, color, fontFamily, tooltipStyle } from "./theme";

const legend = (scale: number) => ({
  top: 0,
  left: 0,
  itemWidth: 18,
  itemHeight: 8,
  textStyle: { color: color.ink, fontSize: 13 * scale, fontFamily },
});

const endLabel = (text: string, scale: number) => ({
  show: true,
  formatter: ({ value }: { value: number[] }) => `${text} ${fixed(value[1])}`,
  color: color.ink,
  fontSize: 13 * scale,
  fontFamily,
});

/** 兩張 CCM 圖並排比較時傳入相同 range，避免 y 軸不同造成誤讀。 */
export function ccmOption(
  result: CcmResult,
  scale = 1,
  range?: [number, number],
): EChartsCoreOption {
  const line = (key: "correct" | "reverse", name: string, short: string) => ({
    name,
    type: "line",
    data: result.curve.map((point) => [point.lib_size, point[key]]),
    symbol: key === "correct" ? "circle" : "diamond",
    symbolSize: 9 * scale,
    lineStyle: { width: 2.5 * scale, type: key === "correct" ? "solid" : "dashed" },
    itemStyle: { color: color[key] },
    endLabel: endLabel(short, scale),
    labelLayout: { moveOverlap: "shiftY" },
  });
  return {
    animationDuration: 500,
    legend: legend(scale),
    grid: { left: 58 * scale, right: 92 * scale, top: 48 * scale, bottom: 48 * scale },
    tooltip: {
      ...tooltipStyle,
      trigger: "axis",
      valueFormatter: (value: number) => `ρ ${fixed(value, 3)}`,
    },
    xAxis: {
      ...axisStyle(scale),
      type: "value",
      name: "LibSize（library 月數）",
      nameLocation: "middle",
      nameGap: 30 * scale,
      min: 20,
      max: 120,
      interval: 20,
      splitLine: { show: false },
    },
    yAxis: {
      ...axisStyle(scale),
      type: "value",
      name: "ρ",
      min: range?.[0] ?? ((value: { min: number }) => Math.min(0, Math.floor(value.min * 10) / 10)),
      max: range?.[1] ?? ((value: { max: number }) => Math.max(0.5, Math.ceil(value.max * 10) / 10)),
      axisLabel: {
        ...axisStyle(scale).axisLabel,
        formatter: (value: number) => value.toFixed(1),
      },
    },
    series: [
      line("correct", `正確方向：蚊群流形預測${result.variable_label}`, "正確"),
      line("reverse", `反方向：${result.variable_label}流形預測蚊群`, "反向"),
    ],
  };
}

export function simplexOption(result: SimplexResult): EChartsCoreOption {
  return {
    grid: { left: 48, right: 16, top: 28, bottom: 44 },
    tooltip: {
      ...tooltipStyle,
      trigger: "axis",
      valueFormatter: (value: number) => `ρ ${fixed(value, 3)}`,
    },
    xAxis: {
      ...axisStyle(1),
      type: "category",
      data: result.scan.map((item) => `${item.E}`),
      name: "嵌入維度 E",
      nameLocation: "middle",
      nameGap: 26,
    },
    yAxis: { ...axisStyle(1), type: "value", name: "ρ", min: 0, max: 1, interval: 0.25 },
    series: [
      {
        name: "一步預測",
        type: "line",
        data: result.scan.map((item) => ({
          value: item.rho,
          symbolSize: item.E === result.best_E ? 13 : 8,
          label: {
            show: item.E === result.best_E,
            position: "bottom",
            formatter: `最高 ${item.rho.toFixed(2)}`,
            color: color.ink,
            fontFamily,
          },
        })),
        symbol: "circle",
        lineStyle: { width: 2 },
        itemStyle: { color: color.correct },
      },
    ],
  };
}

export type WeatherKey = "temp_mean" | "rh_mean" | "precip_sum";
export const weatherLabel: Record<WeatherKey, string> = {
  temp_mean: "月均溫（°C）",
  rh_mean: "月均相對濕度（%）",
  precip_sum: "月總雨量（mm）",
};

interface Track {
  name: string;
  key: keyof SeriesPoint;
  type: "line" | "bar";
  color: string;
  height: number;
}

export const seriesHeight = (weatherCount: number) => 395 + weatherCount * 120;

/** 不同單位各用一個面板、共用時間軸，不使用雙 y 軸。 */
export function seriesOption(
  series: Series,
  weather: WeatherKey[],
  scale = 1,
): EChartsCoreOption {
  const suffix = series.anomaly ? " anomaly" : "";
  const tracks: Track[] = [
    { name: `${series.metric}${suffix}`, key: "value", type: "line", color: color.correct, height: 220 },
    ...weather.map((key): Track => ({
      name: `${weatherLabel[key]}${suffix}`,
      key,
      type: "line",
      color: color.third,
      height: 80,
    })),
    { name: "調查戶數（effort）", key: "households_surveyed", type: "bar", color: color.muted, height: 80 },
  ];
  let top = 28 * scale;
  const grids = tracks.map((track) => {
    const grid = { left: 72 * scale, right: 20, top, height: track.height * scale };
    top += (track.height + 40) * scale;
    return grid;
  });
  const months = series.points.map((point) => point.month);
  const last = tracks.length - 1;
  return {
    animationDuration: 400,
    axisPointer: { link: [{ xAxisIndex: "all" }] },
    tooltip: {
      ...tooltipStyle,
      trigger: "axis",
      valueFormatter: (value: number | null) =>
        value == null ? "無調查" : Math.abs(value) >= 1000 ? integer(value) : fixed(value),
    },
    dataZoom: [{ type: "inside", xAxisIndex: tracks.map((_, index) => index) }],
    grid: grids,
    xAxis: tracks.map((_, index) => ({
      ...axisStyle(scale),
      type: "category",
      gridIndex: index,
      data: months,
      axisLabel: {
        ...axisStyle(scale).axisLabel,
        show: index === last,
        interval: (_i: number, value: string) => value.endsWith("-01"),
        formatter: (value: string) => value.slice(0, 4),
      },
    })),
    yAxis: tracks.map((track, index) => ({
      ...axisStyle(scale),
      type: "value",
      gridIndex: index,
      name: track.name,
      nameTextStyle: { ...axisStyle(scale).nameTextStyle, align: "left", color: color.ink },
      splitNumber: index === 0 ? 5 : 2,
      scale: track.key === "temp_mean" || track.key === "rh_mean",
    })),
    series: tracks.map((track, index) => ({
      name: track.name,
      type: track.type,
      xAxisIndex: index,
      yAxisIndex: index,
      data: series.points.map((point) => point[track.key]),
      connectNulls: false,
      showSymbol: false,
      lineStyle: { width: 2 * scale },
      itemStyle: { color: track.color },
    })),
  };
}

/** 依模型角色上色：非線性、使用未來天氣的對照、其他。 */
const modelColor = (model: string, nonlinear: string[]) => {
  if (nonlinear.includes(model)) return color.reverse;
  return model === "seasonal_regression" ? color.muted : color.correct;
};

export const scoreHeight = (count: number) => 66 + count * 38;

export function scoreOption(scores: Score[], scale = 1, nonlinear: string[] = []): EChartsCoreOption {
  const ordered = [...scores].reverse();
  return {
    grid: { left: 210 * scale, right: 64 * scale, top: 10, bottom: 46 * scale },
    tooltip: { ...tooltipStyle, valueFormatter: (value: number) => fixed(value, 3) },
    xAxis: {
      ...axisStyle(scale),
      type: "value",
      min: 0,
      name: "MAE，log1p(BI)，越低越好",
      nameLocation: "middle",
      nameGap: 28 * scale,
    },
    yAxis: {
      ...axisStyle(scale),
      type: "category",
      data: ordered.map((item) => item.label),
      axisLabel: { color: color.ink, fontSize: 13 * scale, fontFamily, interval: 0 },
    },
    series: [
      {
        name: "MAE",
        type: "bar",
        barWidth: "58%",
        data: ordered.map((item) => ({
          value: item.mae_log,
          itemStyle: { color: modelColor(item.model, nonlinear), borderRadius: [0, 4, 4, 0] },
        })),
        label: {
          show: true,
          position: "right",
          formatter: ({ value }: { value: number }) => value.toFixed(3),
          color: color.ink,
          fontSize: 14 * scale,
          fontFamily,
        },
      },
    ],
  };
}

export function predictionOption(predictions: Prediction[], score: Score): EChartsCoreOption {
  const line = (name: string, key: string, stroke: string, width: number) => ({
    name,
    type: "line",
    data: predictions.map((item) => item[key]),
    showSymbol: false,
    lineStyle: { width },
    itemStyle: { color: stroke },
  });
  return {
    legend: legend(1),
    grid: { left: 52, right: 20, top: 56, bottom: 32 },
    tooltip: {
      ...tooltipStyle,
      trigger: "axis",
      valueFormatter: (value: number) => fixed(value, 3),
    },
    xAxis: { ...axisStyle(1), type: "category", data: predictions.map((p) => p.month) },
    yAxis: { ...axisStyle(1), type: "value", name: "log1p(BI)" },
    series: [line("實際值", "actual", color.ink, 2.5), line(score.label, score.model, color.reverse, 2)],
  };
}
