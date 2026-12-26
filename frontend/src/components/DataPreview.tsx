import { useState } from "react";
import type { Preview, PreviewKey, Previews } from "../api";
import { integer } from "../format";
import { DataTable, Panel, Segmented } from "./ui";

const TABS: { value: PreviewKey; label: string }[] = [
  { value: "raw_first", label: "2015 原始檔" },
  { value: "raw_last", label: "2025 原始檔" },
  { value: "weather", label: "ERA5 原始檔" },
  { value: "bronze", label: "Bronze" },
  { value: "silver", label: "Silver" },
  { value: "gold", label: "Gold" },
];

function cell(value: string | number | null) {
  if (value === null) return <span className="null">NULL</span>;
  return typeof value === "number" && !Number.isInteger(value) ? Number(value.toFixed(3)) : value;
}

/** 欄名與列都可能重複，因此以位置作為 key。 */
function PreviewTable({ table }: { table: Preview }) {
  return (
    <div className="table-scroll preview" tabIndex={0} role="region" aria-label={`${table.title} 前幾列`}>
      <table>
        <thead><tr>{table.columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
        <tbody>
          {table.rows.map((row, i) => (
            <tr key={i}>{row.map((value, j) => <td key={j}>{cell(value)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DataPreview({ previews }: { previews: Previews }) {
  const [tab, setTab] = useState<PreviewKey>("raw_first");
  const table = previews.tables[tab];
  return (
    <Panel title="看一眼實際資料" note="同一份資料在各階段的前 5 列。欄位較多時可左右捲動。">
      <div className="controls"><Segmented label="階段" value={tab} options={TABS} onChange={setTab} /></div>
      <PreviewTable table={table} />
      <p className="panel-note">
        <strong>{table.title}</strong>：共 {integer(table.total_rows)} 列、{table.columns.length} 欄。{table.note}
      </p>
    </Panel>
  );
}

export function SchemaMapping({ previews }: { previews: Previews }) {
  const names = Object.keys(previews.schema[0].sources);
  const changed = previews.schema.filter((item) => new Set(Object.values(item.sources)).size > 1);
  return (
    <Panel title="欄名怎麼對齊" note={`${previews.schema.length} 個統一欄位中，有 ${changed.length} 個在 2015 與 2025 年的欄名不同或缺少。遇到沒見過的欄名會直接報錯，不會默默遺失資料。`}>
      <DataTable
        head={["統一欄名", ...names.map((name) => `${name} 年欄名`)]}
        rows={changed.map((item) => [item.column, ...names.map((name) => item.sources[name] ?? "無此欄")])}
      />
    </Panel>
  );
}

export function Completeness({ previews }: { previews: Previews }) {
  const { years, columns, share } = previews.completeness;
  const partial = columns
    .map((column, index) => ({ column, values: share.map((row) => row[index]) }))
    .filter((item) => item.values.some((value) => value < 1));
  return (
    <Panel
      title="欄位完整度"
      note={`Bronze 各年非空比例。只列出有缺值的 ${partial.length} 個欄位，其餘 ${columns.length - partial.length} 個欄位每年都是 100%。`}
    >
      <div className="table-scroll heat">
        <table>
          <thead><tr><th>欄位</th>{years.map((year) => <th key={year}>{year}</th>)}</tr></thead>
          <tbody>
            {partial.map((item) => (
              <tr key={item.column}>
                <th scope="row">{item.column}</th>
                {item.values.map((value, i) => (
                  <td key={years[i]} className={value < 0.95 ? "low" : undefined}>
                    {value > 0.999 && value < 1 ? ">99.9" : Math.round(value * 1000) / 10}%
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
