import type { Layers } from "../api";
import { integer, month } from "../format";

export function PipelineFlow({ layers }: { layers: Layers }) {
  const { bronze, silver, gold } = layers;
  const steps = [
    {
      name: "Bronze",
      rows: `${integer(bronze.rows)} 筆`,
      title: "原始調查合併",
      items: [`逐檔讀取 ${bronze.files} 個年度 CSV`, "依欄位名稱對齊（union by name）", "保留所有調查種類與來源檔名"],
    },
    {
      name: "Silver",
      rows: `${integer(silver.rows)} 筆`,
      title: "住宅調查",
      items: [
        `排除非住宅 ${integer(silver.dropped_non_residential)} 筆`,
        "日期與計數欄位轉型",
        "2015 年容器合計由戶內加戶外補上",
      ],
    },
    {
      name: "Gold",
      rows: `${integer(gold.rows)} 個月`,
      title: "月聚合與氣象",
      items: [
        `${month(gold.month_start)} 至 ${month(gold.month_end)}`,
        "Pooled BI／HI／CI 與調查戶數",
        "併入 ERA5 月均溫、濕度與總雨量",
      ],
    },
  ];
  return (
    <ol className="flow">
      {steps.map((step) => (
        <li key={step.name} className={`flow-${step.name.toLowerCase()}`}>
          <span className="flow-name">{step.name}</span>
          <strong>{step.rows}</strong>
          <h3>{step.title}</h3>
          <ul>{step.items.map((item) => <li key={item}>{item}</li>)}</ul>
        </li>
      ))}
    </ol>
  );
}
