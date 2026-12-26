import { api, type PipelineStats } from "../api";
import { Completeness, DataPreview, SchemaMapping } from "../components/DataPreview";
import { PipelineFlow } from "../components/PipelineFlow";
import { Async, DataTable, PageHeader, Panel } from "../components/ui";
import { integer, month } from "../format";
import { useApi } from "../useApi";

const QUALITY: [string, string, string][] = [
  ["container_totals_derived", "容器合計由分項補算", "2015 年檔案沒有合計欄"],
  ["missing_coordinates", "缺少經緯度", "多為 2015 年；本分析不使用座標"],
  ["possible_duplicates", "內容完全相同的重複列", "無法判斷是否為重複登錄，因此保留"],
  ["positive_exceeds_containers", "陽性容器多於檢查容器", "原始登錄疑似有誤，保留"],
  ["missing_counts", "計數欄位缺值", "加總時略過缺值"],
  ["invalid_dates", "日期無法解析", "無法歸月，不進入月聚合"],
  ["positive_exceeds_surveyed", "陽性戶數多於調查戶數", "原始登錄疑似有誤，保留"],
  ["zero_households", "調查戶數為 0", "保留，對分母沒有影響"],
];

function Notes({ stats }: { stats: PipelineStats }) {
  const { gold } = stats.layers;
  const efforts = stats.effort_by_year.map((item) => item.households);
  return (
    <ul className="notes">
      <li>
        <strong>努力量逐年不同。</strong>
        年調查戶數介於 {integer(Math.min(...efforts))} 與 {integer(Math.max(...efforts))} 之間，指數變化可能部分來自調查方式，而非蚊群本身。
      </li>
      <li>
        <strong>有缺月。</strong>
        {gold.missing_months.map(month).join("、")} 沒有調查資料，保留為缺值，不插補。
        {gold.low_effort_months.map(month).join("、")} 調查筆數極少，指數不可靠。
      </li>
      <li>
        <strong>各年欄位不一致。</strong>
        2015 年容器欄位命名不同且沒有經緯度，2025 年多了 Seq，欄位順序也有變動，所以一律用名稱對齊。
      </li>
      <li>
        <strong>ERA5 不是測站資料。</strong>
        它是約 25 公里格點的再分析值，無法反映市區微氣候，也可能低估局部豪雨。
      </li>
    </ul>
  );
}

export function Pipeline() {
  const state = useApi("pipeline", api.pipeline);
  const previews = useApi("previews", api.previews);
  return (
    <>
      <PageHeader title="資料管線">從 11 個格式不一的年度檔案，到一張可分析的月資料表。</PageHeader>
      <Async state={state}>
        {(stats) => (
          <>
            <PipelineFlow layers={stats.layers} />
            <Async state={previews}>
              {(data) => (
                <>
                  <DataPreview previews={data} />
                  <SchemaMapping previews={data} />
                  <Completeness previews={data} />
                </>
              )}
            </Async>
            <Panel title="使用前要知道的事"><Notes stats={stats} /></Panel>
            <div className="two-columns">
              <Panel title="Silver 品質檢查" note="問題列只計數揭露，不默默刪除。">
                <DataTable
                  head={["檢查項目", "筆數", "處理方式"]}
                  rows={QUALITY.map(([key, label, action]) => [label, integer(stats.quality[key]), action])}
                />
              </Panel>
              <Panel title="各年監測努力量" note="住宅調查。">
                <DataTable
                  head={["年", "調查戶數", "調查筆數"]}
                  rows={stats.effort_by_year.map((item) => [item.year, integer(item.households), integer(item.surveys)])}
                />
              </Panel>
            </div>
          </>
        )}
      </Async>
    </>
  );
}
