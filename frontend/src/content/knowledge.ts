/** 專業知識科普頁的內容。事實敘述都應對應 SOURCES 中的來源。 */

export const SOURCES = {
  brochure: { label: "M-6-2 蚊蟲治理新思維小簡章（教育部青年發展署）" },
  amcdOps: { label: "AMCD：防治與監測作業", url: "https://amcdsjc.org/programs/operations/" },
  amcdMosquito: { label: "AMCD：蚊子生態", url: "https://amcdsjc.org/pest-info/mosquitoes/" },
  amcdDisease: { label: "AMCD：病媒傳播疾病", url: "https://amcdsjc.org/pest-info/vectored-diseases/" },
  aegyptiStAug: {
    label: "AMCD 研究：聖奧古斯丁埃及斑蚊十年監測",
    url: "https://journals.flvc.org/jfmca/article/view/142395",
  },
  sitDose: { label: "Chen 等 2023：埃及斑蚊 SIT 不育劑量", url: "https://doi.org/10.1002/ps.7303" },
  twIndex: {
    label: "疾管署：登革熱病媒蚊指數與級數",
    url: "https://www.cdc.gov.tw/Category/ListContent/0BhRQWTf3QSkAys2TE_qQg?uaid=BGrMYW2LrvhzFjT5xxgrPw",
  },
  twMosquito: {
    label: "疾管署：防蚊篇 Q&A",
    url: "https://www.cdc.gov.tw/Category/QAPage/7EK9XTR8z3bCHl-ovNluEw",
  },
  twGuide: {
    label: "疾管署：登革熱／屈公病防治工作指引（2023）",
    url: "https://www.cdc.gov.tw/Uploads/53c462d4-8dda-4c8e-858f-df81325dabf5.pdf",
  },
  cdcLife: {
    label: "美國 CDC：斑蚊生活史",
    url: "https://www.cdc.gov/mosquitoes/about/life-cycle-of-aedes-mosquitoes.html",
  },
  cdcBottle: {
    label: "美國 CDC：瓶式生物檢定",
    url: "https://www.cdc.gov/mosquitoes/php/toolkit/cdc-bottle-bioassay.html",
  },
  resistance: { label: "抗藥性檢測方法文獻", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC9769033" },
  cdcSit: {
    label: "美國 CDC：輻射不育蚊",
    url: "https://www.cdc.gov/mosquitoes/mosquito-control/irradiated-mosquitoes.html",
  },
  cdcWolbachia: {
    label: "美國 CDC：Wolbachia 蚊",
    url: "https://www.cdc.gov/mosquitoes/mosquito-control/mosquitoes-with-wolbachia.html",
  },
  epaIpm: {
    label: "美國 EPA：整合性蚊蟲防治",
    url: "https://www.epa.gov/mosquitocontrol/success-mosquito-control-integrated-approach",
  },
  epaLarva: {
    label: "美國 EPA：幼蟲防治",
    url: "https://www.epa.gov/mosquitocontrol/controlling-mosquitoes-larval-stage",
  },
  epaAdult: {
    label: "美國 EPA：成蚊防治",
    url: "https://www.epa.gov/mosquitocontrol/controlling-adult-mosquitoes",
  },
  ifasSaltMarsh: { label: "佛羅里達大學：黑鹽沼蚊", url: "https://ask.ifas.ufl.edu/publication/IN1035" },
  ifasDisease: { label: "佛羅里達大學：佛州蚊媒病毒監測", url: "https://ask.ifas.ufl.edu/publication/IN479" },
  thermal: { label: "Mordecai 等 2019：蚊媒疾病的溫度反應", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6744319" },
  ccmReply: {
    label: "Sugihara 等 2017：同步與季節驅動的回應",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5373349",
  },
  ccmLag: { label: "Ye 等 2015：以延遲 CCM 辨別因果與同步", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC4592974" },
  ccmLimits: { label: "Cobey 與 Baskerville：CCM 用於傳染病的限制", url: "https://arxiv.org/abs/1601.00716" },
} satisfies Record<string, { label: string; url?: string }>;

export type SourceKey = keyof typeof SOURCES;

export const ESSENTIALS: [string, string][] = [
  ["只有雌蚊吸血", "牠需要血液中的蛋白質產卵。雄蚊不叮人，所以可以釋放不育雄蚊來防治。"],
  ["先監測，再決定防治", "IPM 依監測結果選擇方法，不是固定時間到處噴藥。"],
  ["幼蟲比成蚊好處理", "幼蟲集中在水中，還不會叮人；成蚊會分散，也已經可能傳病。"],
  ["BI 高，不等於成蚊多", "BI 計算有幼蟲或蛹的容器，沒有直接計算會叮人的蚊子。"],
  ["台南和 AMCD 面對不同的蚊子", "台南監測以容器孳生的斑蚊為主；AMCD 還要處理鹽沼、淹水地和帶有西尼羅病毒的家蚊。"],
  ["CCM 找的是方向性證據", "ρ 上升可以支持假設，但季節同步、共同原因和防治行動都可能造成誤判。"],
];

export const LIFE_STAGES = [
  { name: "卵", en: "Egg", text: "斑蚊把卵產在容器內壁，可耐乾燥達 8 個月；淹到水後才孵化。", demo: "雨後可能集中孵化" },
  { name: "幼蟲", en: "Larva", text: "俗稱孑孓。在水中進食，多數以尾端呼吸管到水面換氣，共蛻皮四次後化蛹。", demo: "BI、HI、CI 的調查對象" },
  { name: "蛹", en: "Pupa", text: "不進食，但會游動。約 2–3 天羽化，因此吃入型幼蟲藥劑對牠無效。", demo: "也計入幼蟲期指數" },
  { name: "成蚊", en: "Adult", text: "羽化後數天即可交配。雌蚊吸血、產卵，完成下一輪循環。", demo: "AMCD 誘蚊燈的調查對象" },
];

export const SPECIES = {
  head: ["蚊種", "在哪裡", "孳生與習性", "為什麼重要"],
  rows: [
    ["埃及斑蚊 Aedes aegypti", "台灣：嘉義布袋以南；聖奧古斯丁市中心也已重新立足", "人工容器；偏好室內陰暗處，白天叮咬", "登革熱、茲卡、屈公病的主要病媒"],
    ["白線斑蚊 Aedes albopictus", "台灣全島平地至約 1,500 公尺山區；佛州也有", "容器與植物積水；多在室外，白天叮咬", "登革熱次要病媒，分布比埃及斑蚊廣"],
    ["黑鹽沼蚊 Aedes taeniorhynchus", "佛州沿海鹽沼，成蚊可飛到內陸", "卵產在潮濕土壤，淹水後大量孵化", "叮咬兇猛，佛州許多施藥都是為了牠；也會傳播犬心絲蟲"],
    ["佛州黑家蚊 Culex nigripalpus", "佛州", "偏好剛淹水的溝渠與低地", "西尼羅病毒與聖路易腦炎的重要病媒"],
    ["熱帶家蚊 Culex quinquefasciatus", "台灣與佛州都有", "常見於有機質多的污水；夜間活動", "佛州西尼羅病毒與聖路易腦炎的重要病媒"],
    ["黑尾脈毛蚊 Culiseta melanura", "美國東部森林沼澤", "幾乎只吸鳥血", "讓東部馬腦炎病毒在鳥類間循環"],
  ],
};

export const WEATHER: { title: string; text: string; demo: string }[] = [
  {
    title: "溫度：太冷太熱都不好",
    text: "升溫會加快幼蟲發育和病毒在蚊體內的複製，但過熱會縮短蚊子壽命。蚊媒病原的傳播力多在 23–29°C 達到高峰，登革熱約為 29°C。",
    demo: "這種先升後降的反應是非線性的，也是使用 EDM 而不只看相關係數的理由。",
  },
  {
    title: "雨量：可能增加，也可能減少",
    text: "雨水會製造積水、淹沒休眠的卵，但豪雨也可能沖走容器裡的幼蟲。缺水時民眾儲水，同樣會增加孳生源。",
    demo: "Demo 的雨量訊號與隨機分不開。正反作用抵消、月資料太粗或 ERA5 低估局部雨量，都是可能原因，尚未驗證。",
  },
  {
    title: "濕度：影響存活與活動",
    text: "成蚊體型小，容易失水。空氣較潮濕時，通常較能存活並活動；AMCD 也把高溫高濕視為蚊蟲生長與活動加快的條件。",
    demo: "濕度在 E=3 的訊號最明顯，但換成其他 E 就沒有通過檢定，不能說已經確認。",
  },
];

export const GRADE_TABLE = {
  head: ["級數", "1", "2", "3", "4", "5", "6", "7", "8", "9"],
  rows: [
    ["住宅指數 HI（%）", "1–3", "4–7", "8–17", "18–28", "29–37", "38–49", "50–59", "60–76", "≥77"],
    ["容器指數 CI（%）", "1–2", "3–5", "6–9", "10–14", "15–20", "21–27", "28–31", "32–40", "≥41"],
    ["布氏指數 BI", "1–4", "5–9", "10–19", "20–34", "35–49", "50–74", "75–99", "100–199", "≥200"],
  ],
};

export const TRAPS = {
  head: ["工具", "怎麼運作", "告訴你什麼", "解讀時注意"],
  rows: [
    ["長柄杓 Dipper", "舀水計算幼蟲", "哪個水域需要幼蟲防治", "結果受取樣位置與人員影響"],
    ["CDC 誘蚊燈 CDC light trap", "用光和引誘劑吸引成蚊，再以風扇吸入", "成蚊種類與數量的變化", "不同蚊種受吸引的程度不同，不是真實總數"],
    ["BG-Sentinel 誘蚊器", "模擬人體氣味與視覺線索，可加二氧化碳", "特別適合監測埃及斑蚊與白線斑蚊", "與誘蚊燈的數字不能直接比較"],
    ["產卵雌蚊誘集器 Gravid trap", "用有機質水吸引準備產卵的雌蚊", "捕到的多已吸過血，適合檢測病毒", "主要捕捉家蚊，不能代表所有蚊種"],
    ["哨兵雞 Sentinel chicken", "定期抽血，檢查是否產生病毒抗體", "當地近期是否有病毒傳播", "陽性代表曾被帶病毒的蚊子叮咬，不是蚊子數量"],
    ["雨量、溫度與風向", "在監測點一併記錄", "幫助解釋捕獲數為何改變", "風大時蚊子少飛，捕獲少不代表蚊子少"],
  ],
};

export const DISEASES = {
  head: ["疾病", "主要循環", "關鍵蚊種", "人的角色"],
  rows: [
    ["登革熱 Dengue", "人 → 斑蚊 → 人", "埃及斑蚊、白線斑蚊", "會把病毒傳給蚊子，所以要快速找到病例"],
    ["西尼羅病毒 WNV", "鳥 → 家蚊 → 鳥", "佛州黑家蚊、熱帶家蚊", "終端宿主；馬也是"],
    ["聖路易腦炎 SLE", "鳥 → 家蚊 → 鳥", "佛州黑家蚊、熱帶家蚊", "終端宿主"],
    ["東部馬腦炎 EEE", "鳥 → 黑尾脈毛蚊 → 鳥", "橋接病媒如 Coquillettidia perturbans 再傳給人或馬", "終端宿主；少見，但可能致命"],
  ],
};

export const CONTROLS = {
  head: ["方法", "例子", "作用", "限制"],
  rows: [
    ["孳生源清除 Source reduction", "倒水、排水、加蓋", "直接移除幼蟲棲地", "最費人力，需要居民配合"],
    ["微生物製劑", "Bti（蘇力菌以色列亞種）", "幼蟲吃下後破壞消化道；只影響蚊、蚋、搖蚊等", "蛹不進食，因此無效"],
    ["昆蟲生長調節劑 IGR", "Methoprene、Pyriproxyfen", "阻止幼蟲長成可存活的成蚊", "幼蟲可能仍活著，要看羽化率而非立即死亡"],
    ["表面油膜", "礦物油、單分子膜", "讓幼蟲和蛹無法在水面換氣", "風和水流可能破壞油膜"],
    ["生物防治", "食蚊魚 Gambusia", "捕食幼蟲", "只適合合適水域；引入非原生地會危害生態"],
    ["成蚊噴藥 Adulticiding", "ULV 噴灑合成除蟲菊精等", "細小液滴接觸飛行中的蚊子，快速壓低數量", "效果短暫；需對準活動時間，也可能產生抗藥性"],
  ],
};

export const STERILE = {
  head: ["比較", "SIT 不孕昆蟲技術", "Wolbachia 不相容雄蚊（IIT）"],
  rows: [
    ["如何產生效果", "用輻射使雄蚊不育", "雄蚊帶有 Wolbachia 細菌，與未帶菌的野生雌蚊不相容"],
    ["釋放後", "雌蚊與牠交配後，卵不孵化", "雌蚊與牠交配後，卵不孵化"],
    ["主要難題", "劑量太高會降低雄蚊競爭力", "若誤放同菌株雌蚊，防治效果可能被破壞"],
    ["共同特性", "只針對同種蚊子；需要持續、大量釋放", "只針對同種蚊子；需要持續、大量釋放"],
  ],
};

export const SYLLABUS = {
  head: ["簡章內容", "時間", "先懂什麼", "Demo 能怎麼接"],
  rows: [
    ["蚊群、病毒、施藥與氣象資料清洗", "第 1–2 週", "努力量、缺值、欄位契約", "資料管線頁已示範跨年度欄位對齊與缺月處理"],
    ["蚊蟲生態、監測與抗藥性理論", "第 3 週", "生活史、蚊種棲地、瓶式檢定", "說明為何 BI 不能代替成蚊數"],
    ["哨兵雞與非線性動態分析", "第 4–10 週", "抗體陽轉、流形、收斂", "EDM 實驗室可示範季節同步的陷阱"],
    ["幼蟲與成蚊防治實作", "第 6–11 週", "IPM、ULV、IGR、SIT", "施藥紀錄可作為下一個分析變數"],
    ["社區教育與成果發表", "第 8–12 週", "行為改變、風險溝通", "用簡報模式解釋證據與限制"],
  ],
};

export const QUESTIONS: { q: string; a: string }[] = [
  {
    q: "你沒有昆蟲背景，能為 AMCD 帶來什麼？",
    a: "可以從資料切入：把多年監測、氣象和施藥紀錄整理成可重現的流程，並清楚標示不確定性。蚊種鑑定和現場判讀則需要向 AMCD 的專家學習，再用領域知識修正模型。",
  },
  {
    q: "為什麼不用一般相關係數或迴歸？",
    a: "兩者仍然有用，這個 demo 也有迴歸基準。EDM 補充的是另一種問題：關係會不會隨系統狀態改變，以及動態中有沒有方向性的證據。它不會取代基準模型，也不保證預測更準。",
  },
  {
    q: "CCM 在季節資料上可靠嗎？",
    a: "有爭議。強烈的共同週期會造成同步，讓方向判斷失準。這個 demo 做了去季節化、反方向對照和替代資料檢定，但目前只看同月份。下一步應加入時間延遲分析，檢查原因是否早於結果。",
  },
  {
    q: "施藥後蚊子還是很多，是不是施藥沒用？",
    a: "不能直接這樣判斷。施藥常由高蚊量觸發，兩者自然同時偏高。應比較施藥前後，並納入未施藥的相似地點、天氣、藥劑和抗藥性，才能評估效果。",
  },
  {
    q: "台南的結果能直接套用到佛州嗎？",
    a: "不能。蚊種、棲地、指標和防治方式都不同。能移植的是資料處理、檢驗方法和介面；生態結論必須用 AMCD 資料重新分析。",
  },
  {
    q: "SIT 能不能直接搬到台灣？",
    a: "需要先評估目標蚊種、野生族群密度、雄蚊競爭力、量產與雌雄分離能力、法規和社區接受度。SIT 只對同種蚊子有效，也應與孳生源清除一起使用。",
  },
];

export type TermGroup = "生態" | "監測與疾病" | "防治" | "資料分析";
export interface Term {
  zh: string;
  en: string;
  group: TermGroup;
  text: string;
}

export const TERMS: Term[] = [
  { zh: "病媒", en: "Vector", group: "生態", text: "把病原體從一個宿主帶到另一個宿主的生物，例如蚊子。" },
  { zh: "孳生源", en: "Breeding site", group: "生態", text: "蚊子能產卵、幼蟲能長大的積水處。" },
  { zh: "齡期", en: "Instar", group: "生態", text: "幼蟲兩次蛻皮之間的階段。蚊子幼蟲有四個齡期，會影響藥效測試結果。" },
  { zh: "羽化", en: "Emergence", group: "生態", text: "成蚊從蛹殼中出來。" },
  { zh: "滯育", en: "Diapause", group: "生態", text: "由日照長度等訊號引發的發育暫停，幫助昆蟲度過不利季節。" },
  { zh: "自育性", en: "Autogeny", group: "生態", text: "不吸血也能產下第一批卵。黑鹽沼蚊有部分族群具備這種能力。" },
  { zh: "蟲媒病毒", en: "Arbovirus", group: "監測與疾病", text: "由蚊、蜱等節肢動物傳播的病毒，是 arthropod-borne virus 的縮寫。" },
  { zh: "增幅宿主", en: "Amplifying host", group: "監測與疾病", text: "體內病毒量足以再感染蚊子的宿主，例如西尼羅病毒循環中的鳥類。" },
  { zh: "終端宿主", en: "Dead-end host", group: "監測與疾病", text: "會感染，但血中病毒量不足以再傳給蚊子的宿主。" },
  { zh: "橋接病媒", en: "Bridge vector", group: "監測與疾病", text: "既叮動物也叮人，把病毒從動物循環帶給人的蚊種。" },
  { zh: "外在潛伏期", en: "Extrinsic incubation period, EIP", group: "監測與疾病", text: "蚊子吸入病毒後，到能傳染他人所需的時間。登革熱約 8–12 天，會受溫度影響。" },
  { zh: "內在潛伏期", en: "Intrinsic incubation period", group: "監測與疾病", text: "人受感染到發病的時間。登革熱約 3–14 天，通常 4–7 天。" },
  { zh: "陽轉", en: "Seroconversion", group: "監測與疾病", text: "血液由沒有抗體變成有抗體。哨兵雞陽轉表示近期曾接觸病毒。" },
  { zh: "每誘捕夜捕獲數", en: "Trap night", group: "監測與疾病", text: "一個誘蚊器放置一晚為一個誘捕夜。用它換算，才能比較不同調查量。" },
  { zh: "混合檢體", en: "Pool", group: "監測與疾病", text: "把同種、同地、同時捕獲的蚊子合併檢驗病毒，以節省成本。" },
  { zh: "最低感染率", en: "Minimum infection rate, MIR", group: "監測與疾病", text: "陽性 pool 數 ÷ 檢驗蚊數 × 1,000。假設每個陽性 pool 只有一隻感染。" },
  { zh: "誘卵桶", en: "Ovitrap", group: "監測與疾病", text: "吸引雌蚊產卵的容器，用卵數了解斑蚊是否存在及其變化。" },
  { zh: "整合性蚊蟲管理", en: "IPM / IMM", group: "防治", text: "結合監測、環境管理、生物與化學方法，並依證據決定何時介入。" },
  { zh: "行動閾值", en: "Action threshold", group: "防治", text: "監測值達到多少就採取行動的事先約定標準。" },
  { zh: "超低容量噴灑", en: "ULV", group: "防治", text: "用很少的藥量產生細小液滴，讓它在空中接觸成蚊。EPA 說明通常每英畝少於 3 盎司。" },
  { zh: "除蟲菊精", en: "Pyrethroid", group: "防治", text: "常見成蚊藥劑，作用於神經的鈉離子通道。" },
  { zh: "抗藥性", en: "Insecticide resistance", group: "防治", text: "族群經過篩選後，能承受原本有效的藥劑。" },
  { zh: "擊倒抗性", en: "Knockdown resistance, kdr", group: "防治", text: "鈉離子通道突變，使除蟲菊精較難發揮作用。" },
  { zh: "代謝抗性", en: "Metabolic resistance", group: "防治", text: "蚊子的酵素更快分解藥劑。" },
  { zh: "診斷時間", en: "Diagnostic time", group: "防治", text: "瓶式檢定中，感受性蚊子應全部死亡的時間點。" },
  { zh: "半現場試驗", en: "Semi-field trial", group: "防治", text: "在戶外網室等受控環境測試，介於實驗室與真實現場之間。" },
  { zh: "非目標生物", en: "Non-target organism", group: "防治", text: "不是防治對象、但可能受影響的生物，例如蜜蜂和水生昆蟲。" },
  { zh: "監測努力量", en: "Sampling effort", group: "資料分析", text: "調查戶數、誘捕夜等投入量。沒有考慮它，可能把查得更多誤認為蚊子更多。" },
  { zh: "合併計算", en: "Pooled index", group: "資料分析", text: "先把分子和分母各自加總再相除，避免小樣本里別被過度放大。" },
  { zh: "再分析資料", en: "Reanalysis", group: "資料分析", text: "結合觀測和天氣模式重建的格點資料，例如 ERA5。它不是測站實測。" },
  { zh: "距平", en: "Anomaly", group: "資料分析", text: "數值減去該曆月平均，表示這個月比往年同月高或低多少。" },
  { zh: "狀態空間與流形", en: "State space / manifold", group: "資料分析", text: "把系統每個時間點看成一個位置，連起來的軌跡形狀就是流形。" },
  { zh: "延遲嵌入", en: "Time-delay embedding", group: "資料分析", text: "用一條序列的現在值和過去值，重建系統狀態。" },
  { zh: "嵌入維度 E", en: "Embedding dimension", group: "資料分析", text: "重建狀態時使用幾個時間點。本 demo 的 E=3 使用本月與前兩個月。" },
  { zh: "單純形投影", en: "Simplex projection", group: "資料分析", text: "找歷史上最相似的狀態，用它們的後續變化預測下一步。" },
  { zh: "收斂交叉映射", en: "CCM", group: "資料分析", text: "檢查能否由一個變數的流形估計另一個變數，並觀察資料增加時是否更準。" },
  { zh: "收斂", en: "Convergence", group: "資料分析", text: "LibSize 增加時，ρ 上升並趨於穩定。它是 CCM 的重要特徵。" },
  { zh: "預測技巧 ρ", en: "Prediction skill", group: "資料分析", text: "預測值與實際值的相關係數。越接近 1 越好，但不代表影響大小。" },
  { zh: "替代資料", en: "Surrogate data", group: "資料分析", text: "保留部分統計特性、打亂真實關係的模擬序列，用來判斷結果是否高於隨機。" },
  { zh: "內生性", en: "Endogeneity", group: "資料分析", text: "原因變數本身受結果影響，例如蚊子多才施藥，使效果難以直接判斷。" },
  { zh: "局部加權映射", en: "S-map", group: "資料分析", text: "越相似的歷史狀態權重越高的迴歸。θ=0 是線性模型，θ 越大越依賴當下狀態。" },
  { zh: "滾動原點評估", en: "Rolling-origin evaluation", group: "資料分析", text: "只用過去訓練、預測下一期，再逐期往前，模擬真實使用情況。" },
  { zh: "資料洩漏", en: "Data leakage", group: "資料分析", text: "訓練時用到預測當下不可能知道的資訊，使分數看起來過好。" },
  { zh: "季節性 ARIMA", en: "SARIMA", group: "資料分析", text: "用過去值、過去誤差與季節差分預測時間序列的標準統計模型。" },
  { zh: "嶺迴歸", en: "Ridge regression", group: "資料分析", text: "限制係數大小的線性迴歸，樣本少時較不容易過度擬合。" },
  { zh: "分布延遲模型", en: "DLNM", group: "資料分析", text: "同時估計影響的大小與延遲時間，例如雨後第幾週蚊量增加最多。" },
  { zh: "負二項分布", en: "Negative binomial", group: "資料分析", text: "適合變異數大於平均的計數資料，例如誘捕數。" },
  { zh: "平均絕對誤差", en: "MAE", group: "資料分析", text: "預測誤差取絕對值後的平均，越低越好。" },
];
