import { api, type FindingMode, type Overview as Data, type SourceStatus as Status } from "../api";
import { Workflow } from "../components/Workflow";
import { SourceStatus } from "../components/SourceStatus";
import { Async, Callout, PageHeader, Panel } from "../components/ui";
import { fixed, integer, month, pValue } from "../format";
import { type AsyncState, useApi } from "../useApi";

function Direction({ mode }: { mode: FindingMode }) {
  const reversed = mode.reverse > mode.correct;
  return (
    <td>
      <span className="direction-values">
        {fixed(mode.correct)} <small>vs</small> {fixed(mode.reverse)}
      </span>
      <small>{reversed ? "⚠ 反方向較高" : "正確方向較高"}</small>
    </td>
  );
}

function Findings({ data }: { data: Data }) {
  const reversed = data.findings.filter((item) => item.raw.reverse > item.raw.correct).length;
  const supported = data.findings.filter((item) => item.deseasonalized.level === "supportive");
  const unsupported = data.findings.filter((item) => item.deseasonalized.level !== "supportive");
  const names = (items: typeof data.findings) => items.map((item) => item.label).join("、");
  return (
    <Panel
      title="核心發現"
      note={`E=${data.findings_E}、LibSize=${data.findings_lib_size} 的 ρ，每格為「正確方向 vs 反方向」。`}
    >
      <div className="two-columns">
        <Callout level="warning" title="原始資料：季節同步陷阱">
          {data.findings.length} 個氣象變數中，有 {reversed} 個的反方向 ρ 較高，等於說蚊群影響天氣。這是共同年週期造成的假象。
        </Callout>
        <Callout level="supportive" title="去季節化後：方向正確，訊號 modest">
          {names(supported)}高於隨機替代資料。
          {unsupported.length > 0 && `${names(unsupported)}無法與隨機區分。`}
          以上是因果方向的證據，不是定論。
        </Callout>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>氣象變數</th>
              <th>原始資料</th>
              <th>去季節化</th>
              <th>替代資料 p 值</th>
              <th>去季節化後的判讀</th>
            </tr>
          </thead>
          <tbody>
            {data.findings.map((item) => (
              <tr key={item.variable}>
                <th scope="row">{item.label}</th>
                <Direction mode={item.raw} />
                <Direction mode={item.deseasonalized} />
                <td>{pValue(item.deseasonalized.p_value)}</td>
                <td>{item.deseasonalized.title}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="panel-note">
        結論會隨 E 改變，p 值也未做多重比較校正。請到 EDM 實驗室切換 E，檢查結果是否穩定。
      </p>
    </Panel>
  );
}

export function Overview({ status }: { status: AsyncState<Status> }) {
  const state = useApi("overview", api.overview);
  return (
    <>
      <PageHeader title="天氣如何牽動蚊群？">
        以台南 11 年病媒蚊監測資料，試行 EDM 與 CCM 分析流程，為佛州 AMCD 的 12 週專案做準備。
      </PageHeader>
      <Async state={state}>
        {(data) => (
          <>
            <dl className="stats">
              <div>
                <dt>原始調查</dt>
                <dd>{integer(data.layers.bronze.rows)}</dd>
                <small>筆，{data.layers.bronze.files} 個年度檔案</small>
              </div>
              <div>
                <dt>住宅調查</dt>
                <dd>{integer(data.layers.silver.rows)}</dd>
                <small>筆，用於分析</small>
              </div>
              <div>
                <dt>月序列</dt>
                <dd>{data.layers.gold.rows}</dd>
                <small>個月，其中 {data.layers.gold.observed_months} 個月有調查</small>
              </div>
              <div>
                <dt>資料期間</dt>
                <dd className="period">
                  {data.metadata.date_min.slice(0, 4)}–{data.metadata.date_max.slice(0, 4)}
                </dd>
                <small>
                  分析 {month(data.layers.gold.month_start)} 至 {month(data.layers.gold.month_end)}
                </small>
              </div>
            </dl>
            <Panel title="分析流程"><Workflow /></Panel>
            <Findings data={data} />
            <div className="two-columns">
              <Panel title="資料來源">
                <ul className="plain">
                  {data.metadata.sources.map((source) => (
                    <li key={source.url}>
                      <a href={source.url} target="_blank" rel="noreferrer">{source.name}</a>
                      <small>{source.provider}</small>
                    </li>
                  ))}
                </ul>
              </Panel>
              <Panel title="連線狀態">
                <Async state={status}>{(value) => <SourceStatus status={value} />}</Async>
              </Panel>
            </div>
          </>
        )}
      </Async>
    </>
  );
}
