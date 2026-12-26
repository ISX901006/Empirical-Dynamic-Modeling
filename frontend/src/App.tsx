import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { SourceStatus } from "./components/SourceStatus";
import { Async } from "./components/ui";
import { Baseline } from "./pages/Baseline";
import { Eda } from "./pages/Eda";
import { EdmLab } from "./pages/EdmLab";
import { Knowledge } from "./pages/Knowledge";
import { Methods } from "./pages/Methods";
import { Nonlinear } from "./pages/Nonlinear";
import { Overview } from "./pages/Overview";
import { Pipeline } from "./pages/Pipeline";
import { Presentation } from "./Presentation";
import { useApi } from "./useApi";

const PAGES = [
  { id: "overview", label: "總覽" },
  { id: "pipeline", label: "資料管線" },
  { id: "eda", label: "資料探索 EDA" },
  { id: "baseline", label: "基準模型" },
  { id: "edm", label: "EDM 實驗室" },
  { id: "nonlinear", label: "非線性建模" },
  { id: "methods", label: "方法與限制" },
  { id: "knowledge", label: "專業知識科普" },
] as const;
type PageId = (typeof PAGES)[number]["id"];

const currentPage = (): PageId =>
  PAGES.find((page) => `#${page.id}` === window.location.hash)?.id ?? "overview";

export function App() {
  const [page, setPage] = useState<PageId>(currentPage);
  const [presenting, setPresenting] = useState(false);
  const status = useApi("status", api.status);
  const stopPresenting = useCallback(() => setPresenting(false), []);

  useEffect(() => {
    const onHash = () => {
      setPage(currentPage());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  return (
    <div className="shell">
      <div className="sidebar">
        <p className="brand">蚊群動態 EDM Pilot<small>台南 → AMCD</small></p>
        <nav aria-label="主要頁面">
          {PAGES.map(({ id, label }) => (
            <a key={id} href={`#${id}`} aria-current={page === id ? "page" : undefined}>{label}</a>
          ))}
        </nav>
        <button type="button" className="present" onClick={() => setPresenting(true)}>簡報模式</button>
        <div className="sidebar-status">
          <Async state={status}>{(data) => <SourceStatus status={data} />}</Async>
        </div>
      </div>
      <main>
        {page === "overview" && <Overview status={status} />}
        {page === "pipeline" && <Pipeline />}
        {page === "eda" && <Eda />}
        {page === "edm" && <EdmLab />}
        {page === "baseline" && <Baseline />}
        {page === "nonlinear" && <Nonlinear />}
        {page === "methods" && <Methods />}
        {page === "knowledge" && <Knowledge />}
      </main>
      {presenting && <Presentation onClose={stopPresenting} />}
    </div>
  );
}
