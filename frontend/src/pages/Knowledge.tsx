import { useState } from "react";
import { type Section, Sections } from "../components/Sections";
import { Callout, DataTable, PageHeader, Panel, Segmented } from "../components/ui";
import {
  CONTROLS, DISEASES, ESSENTIALS, GRADE_TABLE, LIFE_STAGES, QUESTIONS, SOURCES, type SourceKey,
  SPECIES, STERILE, SYLLABUS, type TermGroup, TERMS, TRAPS, WEATHER,
} from "../content/knowledge";

function Sources({ keys }: { keys: SourceKey[] }) {
  return (
    <p className="sources">
      來源：
      {keys.map((key, index) => {
        const source: { label: string; url?: string } = SOURCES[key];
        return (
          <span key={key}>
            {index > 0 && "、"}
            {source.url ? <a href={source.url} target="_blank" rel="noreferrer">{source.label}</a> : source.label}
          </span>
        );
      })}
    </p>
  );
}

function Essentials() {
  return (
    <Panel title="先記住這六件事">
      <dl className="essentials">
        {ESSENTIALS.map(([title, text]) => (
          <div key={title}><dt>{title}</dt><dd>{text}</dd></div>
        ))}
      </dl>
    </Panel>
  );
}

function LifeCycle() {
  return (
    <Panel title="蚊子的一生" note="卵、幼蟲和蛹離不開水。條件合適時，從卵到成蚊約 7–14 天，溫度與食物會改變速度。">
      <ol className="stages">
        {LIFE_STAGES.map((stage) => (
          <li key={stage.en}>
            <h3>{stage.name} <small>{stage.en}</small></h3>
            <p>{stage.text}</p>
            <small>{stage.demo}</small>
          </li>
        ))}
      </ol>
      <p>
        <strong>與 demo 的關係：</strong>一個月足以完成約兩輪從卵到成蚊的發育，所以月資料看不清楚「下雨幾天後蚊子變多」。到 AMCD 若能用週資料，才更有機會觀察延遲。
      </p>
      <Sources keys={["cdcLife", "amcdMosquito"]} />
    </Panel>
  );
}

function Species() {
  return (
    <Panel title="台灣與佛州要認識的蚊子" note="先確認蚊種，才能決定去哪裡找、何時防治，以及要檢查哪種病毒。">
      <DataTable {...SPECIES} />
      <Sources keys={["twMosquito", "amcdDisease", "aegyptiStAug", "ifasSaltMarsh"]} />
    </Panel>
  );
}

function Weather() {
  return (
    <Panel title="天氣如何影響蚊子">
      <div className="topics">
        {WEATHER.map((item) => (
          <div key={item.title}>
            <h3>{item.title}</h3>
            <p>{item.text}</p>
            <p className="demo-link"><strong>對照 demo：</strong>{item.demo}</p>
          </div>
        ))}
      </div>
      <Sources keys={["thermal", "amcdOps"]} />
    </Panel>
  );
}

function Indices() {
  return (
    <Panel title="看懂 BI、HI、CI">
      <p>
        假設調查 50 戶、檢查 80 個積水容器，其中 6 戶的 10 個容器有幼蟲或蛹：
      </p>
      <ul className="formulas">
        <li><strong>布氏指數 BI = 20</strong><span>10 個陽性容器 ÷ 50 戶 × 100</span></li>
        <li><strong>住宅指數 HI = 12%</strong><span>6 個陽性戶 ÷ 50 戶 × 100</span></li>
        <li><strong>容器指數 CI = 12.5%</strong><span>10 個陽性容器 ÷ 80 個容器 × 100</span></li>
      </ul>
      <p>疾管署另有<strong>成蟲指數</strong>：雌性成蟲數 ÷ 調查戶數。它才是直接觀察成蚊的指標。</p>
      <h3>疾管署級數對照</h3>
      <DataTable {...GRADE_TABLE} />
      <Callout level="warning" title="不要把 demo 的月 BI 直接換成級數">
        級數是用來判讀單次、村里尺度的調查。Demo 是全市整月合計，高密度的里會被其他里平均掉，因此低數值不代表每個里都安全。
      </Callout>
      <Sources keys={["twIndex"]} />
    </Panel>
  );
}

function Surveillance() {
  return (
    <Panel
      title="AMCD 怎麼監測蚊子"
      note="AMCD 將聖約翰斯郡分成 13 區，每週一設置 41 個加入 octanol（模擬牛的氣息）的 CDC 誘蚊燈，24 小時後回收並鑑定。"
    >
      <DataTable {...TRAPS} />
      <p>
        <strong>分析時最重要的原則：</strong>不同工具捕捉不同的蚊子，不能直接相加。應固定工具和地點，再以每誘捕夜捕獲數比較。
      </p>
      <Sources keys={["amcdOps", "aegyptiStAug", "ifasDisease"]} />
    </Panel>
  );
}

function Diseases() {
  return (
    <Panel title="疾病如何傳播" note="台灣防治登革熱時追蹤病人；佛州監測西尼羅病毒時，還要追蹤鳥、家蚊與哨兵雞。">
      <DataTable {...DISEASES} />
      <Callout level="neutral" title="為什麼用雞當哨兵？">
        雞被帶病毒的蚊子叮咬後會產生抗體，但體內病毒量不足以再傳給蚊子。牠們固定在同一地點，因此陽轉能指出當地近期有病毒傳播。AMCD 從早春到秋末每週採血。
      </Callout>
      <p>
        登革病毒在蚊子體內約需 8–12 天，之後蚊子終生具有傳染力；人受感染後約 3–14 天發病。因此氣象、蚊群和病例的高峰不會同時出現。
      </p>
      <Sources keys={["amcdDisease", "amcdOps", "ifasDisease", "twGuide"]} />
    </Panel>
  );
}

function Control() {
  return (
    <Panel title="IPM：如何選擇防治方法" note="整合性防治的順序是監測、鑑定、判斷是否需要行動、選擇方法，最後再監測成效。">
      <DataTable {...CONTROLS} />
      <Sources keys={["amcdOps", "epaIpm", "epaLarva", "epaAdult"]} />
    </Panel>
  );
}

function Sterile() {
  return (
    <Panel title="SIT 與 Wolbachia 有什麼不同" note="兩者都釋放不叮人的雄蚊，讓野生雌蚊的卵無法孵化，也都不是基因改造。">
      <DataTable {...STERILE} />
      <p>
        AMCD 參與的研究使用聖奧古斯丁的埃及斑蚊，發現以 50 Gy 照射晚期蛹，可使 99% 的雄蚊不育。這是劑量研究，不等於現場族群已經下降。
      </p>
      <p>
        <strong>容易混淆：</strong>另一種 Wolbachia 做法是同時釋放雌雄蚊，讓細菌在野外族群擴散，目標是降低傳播病毒的能力，而不是減少蚊子。
      </p>
      <Sources keys={["cdcSit", "cdcWolbachia", "sitDose"]} />
    </Panel>
  );
}

function Resistance() {
  return (
    <Panel title="抗藥性如何發生，又怎麼檢測">
      <p>
        重複使用同類藥劑時，原本就較能承受的蚊子會存活並繁殖，久了便成為多數。這是族群的演化，不是單一蚊子「習慣」了藥。
      </p>
      <ol className="steps">
        <li><strong>塗藥：</strong>在玻璃瓶內壁塗上已知劑量的藥劑。</li>
        <li><strong>放蚊：</strong>放入蚊子，並用沒有藥劑的瓶子作對照。</li>
        <li><strong>計時：</strong>在診斷時間計算死亡率。</li>
        <li><strong>判讀：</strong>一種常用標準是低於 90% 為抗藥性，90–97% 為疑似並應重測，更高則視為具感受性。</li>
      </ol>
      <p>
        <strong>資料意義：</strong>施藥紀錄除了日期和地點，還應保留有效成分、劑量與抗藥性結果。否則「藥劑失效」和「天氣使蚊子增加」很難分開。
      </p>
      <Sources keys={["cdcBottle", "resistance"]} />
    </Panel>
  );
}

function Syllabus() {
  return (
    <Panel title="簡章、知識與 demo 的對照">
      <DataTable {...SYLLABUS} />
      <Sources keys={["brochure"]} />
    </Panel>
  );
}

function Interview() {
  return (
    <Panel title="面試可能會問" note="以下是參考答法，請換成自己的經驗與說法。">
      <div className="questions">
        {QUESTIONS.map((item) => (
          <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>
        ))}
      </div>
      <Sources keys={["ccmLimits", "ccmReply", "ccmLag"]} />
    </Panel>
  );
}

const GROUPS: ("全部" | TermGroup)[] = ["全部", "生態", "監測與疾病", "防治", "資料分析"];

function Glossary() {
  const [group, setGroup] = useState<(typeof GROUPS)[number]>("全部");
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const terms = TERMS.filter(
    (term) =>
      (group === "全部" || term.group === group) &&
      `${term.zh} ${term.en} ${term.text}`.toLowerCase().includes(needle),
  );
  return (
    <Panel title="專有名詞速查">
      <div className="controls">
        <label className="search">
          搜尋中文或英文
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <Segmented
          label="分類"
          value={group}
          options={GROUPS.map((value) => ({ value, label: value }))}
          onChange={setGroup}
        />
      </div>
      <p className="panel-note" aria-live="polite">
        {terms.length > 0 ? `${terms.length} 個名詞` : "找不到符合的名詞，請換個關鍵字或分類。"}
      </p>
      <dl className="glossary">
        {terms.map((term) => (
          <div key={term.en}><dt>{term.zh}<small>{term.en}</small></dt><dd>{term.text}</dd></div>
        ))}
      </dl>
    </Panel>
  );
}

const SECTIONS: Section[] = [
  { label: "六個重點", body: <Essentials /> },
  { label: "生活史", body: <LifeCycle /> },
  { label: "蚊種", body: <Species /> },
  { label: "天氣", body: <Weather /> },
  { label: "幼蟲指數", body: <Indices /> },
  { label: "監測工具", body: <Surveillance /> },
  { label: "疾病", body: <Diseases /> },
  { label: "防治方法", body: <Control /> },
  { label: "不孕技術", body: <Sterile /> },
  { label: "抗藥性", body: <Resistance /> },
  { label: "簡章對照", body: <Syllabus /> },
  { label: "面試問答", body: <Interview /> },
  { label: "名詞速查", body: <Glossary /> },
];

export function Knowledge() {
  return (
    <>
      <PageHeader title="專業知識科普">
        從蚊子的一生到 CCM，整理 M-6-2 計畫與這個 demo 會用到的知識。
      </PageHeader>
      <Sections items={SECTIONS} />
    </>
  );
}
