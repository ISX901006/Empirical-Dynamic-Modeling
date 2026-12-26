export const color = {
  correct: "#257de0",
  reverse: "#f47230",
  third: "#00b894",
  muted: "#a9b0b8",
  ink: "#17212b",
  secondary: "#56616c",
  grid: "#e6e9ec",
  surface: "#ffffff",
};

export const fontFamily =
  '"PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif';

export const axisStyle = (scale: number) => ({
  axisLabel: { color: color.secondary, fontSize: 12 * scale, fontFamily },
  nameTextStyle: { color: color.secondary, fontSize: 12 * scale, fontFamily },
  axisLine: { lineStyle: { color: "#c8ced4" } },
  axisTick: { show: false },
  splitLine: { lineStyle: { color: color.grid } },
});

export const tooltipStyle = {
  backgroundColor: "#ffffff",
  borderColor: "#d5dade",
  textStyle: { color: color.ink, fontSize: 13, fontFamily },
};
