import type { ReactNode } from "react";
import type { Level } from "../api";
import type { AsyncState } from "../useApi";

export function PageHeader({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header className="page-header">
      <h1>{title}</h1>
      <p>{children}</p>
    </header>
  );
}

export function Panel({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {note && <p className="panel-note">{note}</p>}
      {children}
    </section>
  );
}

export function Async<T>({ state, children }: { state: AsyncState<T>; children: (data: T) => ReactNode }) {
  if (state.error) {
    return (
      <div className="callout warning" role="alert">
        <strong>無法載入</strong>
        <p>{state.error}</p>
      </div>
    );
  }
  if (!state.data) return <Loading text="載入中" />;
  return <div aria-busy={state.loading}>{children(state.data)}</div>;
}

export function Loading({ text }: { text: string }) {
  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden="true" />
      {text}
    </div>
  );
}

const LEVEL_ICON: Record<Level, string> = { warning: "⚠", neutral: "○", supportive: "✓" };

export function Callout({ level, title, children }: { level: Level; title: string; children: ReactNode }) {
  return (
    <div className={`callout ${level}`}>
      <strong>
        <span aria-hidden="true">{LEVEL_ICON[level]}</span> {title}
      </strong>
      <p>{children}</p>
    </div>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <fieldset className="segmented">
      <legend>{label}</legend>
      <div>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function DataTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>{head.map((cell) => <th key={cell}>{cell}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>{row.map((cell, index) => <td key={head[index]}>{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function TableDetails(props: { head: string[]; rows: (string | number)[][] }) {
  return (
    <details>
      <summary>查看數值表</summary>
      <DataTable {...props} />
    </details>
  );
}
