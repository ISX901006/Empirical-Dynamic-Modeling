import type { Score } from "../api";
import { fixed, pValue } from "../format";
import { DataTable } from "./ui";

const interval = (score: Score) =>
  score.difference_ci
    ? `${fixed(score.difference, 3)}（${score.difference_ci.map((v) => fixed(v, 3)).join(" 至 ")}）`
    : "比較基準";

export function ScoreTable({ scores }: { scores: Score[] }) {
  return (
    <DataTable
      head={["模型", "MAE", "RMSE", "偏差", "MAE（BI）", "Skill", "MAE 差（95% 區間）", "Ljung-Box p"]}
      rows={scores.map((item) => [
        item.label,
        fixed(item.mae_log, 3),
        fixed(item.rmse_log, 3),
        fixed(item.bias_log, 3),
        fixed(item.mae_bi, 3),
        `${Math.round(item.skill * 100)}%`,
        interval(item),
        pValue(item.ljung_box_p),
      ])}
    />
  );
}
