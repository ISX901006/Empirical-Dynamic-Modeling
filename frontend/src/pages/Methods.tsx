import { PageHeader, Panel } from "../components/ui";

const ROADMAP = [
  { name: "Local CSV", state: "目前使用", text: "台南開放資料，LocalCSVSource" },
  { name: "Databricks", state: "已預留介面，尚未連線", text: "Unity Catalog 與 Delta Lake，DatabricksSource" },
  { name: "AMCD 資料", state: "未來規劃", text: "誘捕站成蚊、施藥紀錄與當地氣象" },
];

export function Methods() {
  return (
    <>
      <PageHeader title="方法與限制">這套方法能回答什麼，以及目前還不能回答什麼。</PageHeader>
      <Panel title="EDM 與 CCM，三十秒版">
        <p className="lead">
          蚊群的歷史裡藏著影響它的環境訊息。EDM 用一條序列的過去值重建系統狀態（流形），
          CCM 再檢查能否從蚊群的狀態反推當時天氣。若資料越多、反推越準（收斂），就是天氣影響蚊群的方向性證據。
        </p>
      </Panel>
      <div className="two-columns">
        <Panel title="為什麼要去季節化">
          <p>
            天氣與蚊群都有年週期。只要同步，就算沒有直接關係也能互相預測，CCM 可能給出「蚊群影響天氣」的荒謬方向。因此先減去各曆月平均，只分析偏離常態的部分。
          </p>
        </Panel>
        <Panel title="內生性">
          <p>
            防治單位常在蚊量升高時施藥，所以施藥與高蚊量會同時出現，容易誤判為施藥無效甚至有害。台南資料沒有施藥紀錄，這項影響目前無法排除。
          </p>
        </Panel>
      </div>
      <Panel title="目前結果的限制">
        <ul className="notes">
          <li><strong>訊號不強，且受 E 影響。</strong>濕度與溫度只在 E=3 時通過 0.05 門檻，E=2、4、5 都沒有。結果屬探索性質。</li>
          <li><strong>方向反轉也受 E 影響。</strong>原始資料在 E=2、3 時三個變數都反轉，E=4、5 時多數不反轉，但共同季節仍使結果難以解讀。</li>
          <li><strong>沒有校正多重比較。</strong>三個變數、四種 E 共 12 次檢定，部分低 p 值可能出於偶然。</li>
          <li><strong>預測力沒有因天氣或非線性而提升。</strong>樣本外比較中，只用近期蚊量的簡單模型最準。CCM 的方向性證據與預測力是兩件事。</li>
          <li><strong>去季節化使用全期平均。</strong>CCM 是回溯分析，才可以這樣做；預測模型只用訓練期。長期下降趨勢仍留在 anomaly 中，可能影響 CCM。</li>
          <li><strong>BI 是幼蟲指數。</strong>它反映積水容器，不等於成蚊數量或疾病風險。</li>
          <li><strong>月資料較粗。</strong>蚊子從卵到成蚊約需一至兩週，月聚合會掩蓋短期反應。</li>
          <li><strong>ERA5 是格點再分析。</strong>它不是氣象站實測，無法代表各里微氣候。</li>
        </ul>
      </Panel>
      <Panel title="到 AMCD 後的改進">
        <div className="table-scroll">
          <table>
            <thead><tr><th>項目</th><th>台南 pilot</th><th>AMCD 規劃</th></tr></thead>
            <tbody>
              <tr><th scope="row">監測點</th><td>每月調查地點不同</td><td>固定誘捕站，可長期比較</td></tr>
              <tr><th scope="row">蚊群指標</th><td>幼蟲容器指數</td><td>成蚊誘捕數，可分物種</td></tr>
              <tr><th scope="row">防治介入</th><td>沒有紀錄</td><td>納入施藥時間、地點與藥劑</td></tr>
              <tr><th scope="row">時間解析度</th><td>月</td><td>以週為目標，依實際資料決定</td></tr>
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Databricks 擴充藍圖" note="三個階段共用 DataSource 介面，分析、API 與前端不必重寫。">
        <ol className="roadmap">
          {ROADMAP.map((step, index) => (
            <li key={step.name} className={index === 0 ? "current" : ""}>
              <small>{step.state}</small>
              <strong>{step.name}</strong>
              <span>{step.text}</span>
            </li>
          ))}
        </ol>
        <p className="interface-bar">DataSource 介面不變：get_monthly_series、get_pipeline_stats、get_previews、get_metadata</p>
      </Panel>
    </>
  );
}
