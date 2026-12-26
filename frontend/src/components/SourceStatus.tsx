import type { SourceStatus as Status } from "../api";

export function SourceStatus({ status }: { status: Status }) {
  const local = status.active.name === "local";
  return (
    <ul className="source-status">
      {local && (
        <li>
          <span className={`dot ${status.active.connected ? "on" : "off"}`} aria-hidden="true" />
          <span>
            目前來源：{status.active.label}
            <small>{status.active.message}</small>
          </span>
        </li>
      )}
      <li className="reserved">
        <span className="dot off" aria-hidden="true" />
        <span>
          Databricks：已預留介面，尚未連線
          {!local && <small>{status.active.message}</small>}
        </span>
      </li>
    </ul>
  );
}
