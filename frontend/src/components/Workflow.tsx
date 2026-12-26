const STEPS = [
  { href: "#pipeline", name: "1 資料", text: "來源、預覽、品質" },
  { href: "#eda", name: "2 EDA", text: "把觀察變成建模決定" },
  { href: "#baseline", name: "3 基準模型", text: "先建立預測門檻" },
  { href: "#edm", name: "4 EDM／CCM", text: "檢查方向性證據" },
  { href: "#nonlinear", name: "5 非線性建模", text: "試跑結果與 AMCD 計畫" },
  { href: "#methods", name: "6 限制", text: "目前不能回答什麼" },
];

export function Workflow() {
  return (
    <ol className="workflow">
      {STEPS.map((step) => (
        <li key={step.href}><a href={step.href}><strong>{step.name}</strong><span>{step.text}</span></a></li>
      ))}
    </ol>
  );
}
