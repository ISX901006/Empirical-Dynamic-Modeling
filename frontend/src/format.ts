export const integer = (value: number) => value.toLocaleString("en-US");
export const fixed = (value: number | null | undefined, digits = 2) =>
  value == null ? "無資料" : value.toFixed(digits).replace(/^-(0\.?0*)$/, "$1"); // 避免顯示 -0.00
export const pValue = (value: number | null) =>
  value == null ? "不適用" : value < 0.001 ? "<0.001" : value.toFixed(3);
export const month = (value: string) => value.replace("-", "/");
