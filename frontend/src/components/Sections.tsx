import { type ReactNode, useRef } from "react";

export interface Section {
  label: string;
  body: ReactNode;
}

/** 長頁面的段落與跳轉按鈕。網址 hash 已用於切換頁面，因此改用捲動。 */
export function Sections({ items }: { items: Section[] }) {
  const container = useRef<HTMLDivElement>(null);
  const jump = (index: number) => {
    const section = container.current?.children[index] as HTMLElement | undefined;
    section?.scrollIntoView();
    section?.focus({ preventScroll: true });
  };
  return (
    <div className="sectioned">
      <nav className="jump" aria-label="本頁段落">
        {items.map((item, index) => (
          <button key={item.label} type="button" onClick={() => jump(index)}>{item.label}</button>
        ))}
      </nav>
      <div className="sections" ref={container}>
        {items.map((item) => (
          <div key={item.label} tabIndex={-1}>{item.body}</div>
        ))}
      </div>
    </div>
  );
}
