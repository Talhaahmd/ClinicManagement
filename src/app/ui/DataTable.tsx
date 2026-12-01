import { useEffect, useState, type ReactNode } from "react";
import { useDb } from "../../services/mockBackend/database";
import { Btn, EmptyState } from "./ui";

export type Column<T> = { header: string; cell: (row: T) => ReactNode; sort?: (row: T) => string | number; align?: "right" };

/** Sortable, paginated table; renders as cards below the large breakpoint. */
export function DataTable<T extends { id: string }>({
  rows, columns, onRowClick, empty, initialSort, resetKey = "", label,
}: {
  rows: T[]; columns: Column<T>[]; onRowClick?: (row: T) => void; empty: ReactNode;
  initialSort?: { column: string; desc?: boolean }; resetKey?: string; label: string;
}) {
  const pageSize = useDb().settings.account.pageSize;
  const [sort, setSort] = useState(initialSort ?? null);
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [resetKey]);

  if (!rows.length) return <>{empty}</>;

  const by = columns.find((c) => c.header === sort?.column)?.sort;
  const sorted = by
    ? [...rows].sort((a, b) => {
        const x = by(a), y = by(b);
        const order = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true });
        return sort?.desc ? -order : order;
      })
    : rows;
  const pages = Math.ceil(sorted.length / pageSize);
  const current = Math.min(page, pages - 1);
  const visible = sorted.slice(current * pageSize, (current + 1) * pageSize);
  const toggle = (column: string) => setSort((s) => ({ column, desc: s?.column === column ? !s.desc : false }));
  const rowProps = (row: T) =>
    onRowClick
      ? {
          tabIndex: 0,
          onClick: (e: React.MouseEvent) => !(e.target as Element).closest("button,a,select,input") && onRowClick(row),
          onKeyDown: (e: React.KeyboardEvent) => e.key === "Enter" && e.target === e.currentTarget && onRowClick(row),
        }
      : {};

  return (
    <div>
      <div className="hidden overflow-x-auto xl:block">
        <table className="w-full text-left text-[13px]" aria-label={label}>
          <thead>
            <tr className="border-b border-ink/10 text-[11px] text-ink/50">
              {columns.map((c) => (
                <th key={c.header} aria-sort={sort?.column === c.header ? (sort.desc ? "descending" : "ascending") : undefined} className={`px-2 py-2.5 font-medium ${c.align === "right" ? "text-right" : ""}`}>
                  {c.sort ? (
                    <button type="button" onClick={() => toggle(c.header)} className="font-medium hover:text-ink">
                      {c.header} <span aria-hidden="true">{sort?.column === c.header ? (sort.desc ? "↓" : "↑") : "↕"}</span>
                    </button>
                  ) : c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.id} {...rowProps(row)} className={`border-b border-ink/6 ${onRowClick ? "cursor-pointer hover:bg-paper/70" : ""}`}>
                {columns.map((c) => (
                  <td key={c.header} className={`px-2 py-2.5 align-middle ${c.align === "right" ? "text-right tabular-nums" : ""}`}>{c.cell(row)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="xl:hidden">
        {columns.some((c) => c.sort) && (
          <label className="mb-2 flex items-center gap-2 text-xs text-ink/55">
            Sort by
            <select
              className="rounded-lg bg-paper px-2 py-1.5 text-ink"
              value={sort ? `${sort.column}|${sort.desc ? 1 : 0}` : ""}
              onChange={(e) => { const [column, desc] = e.target.value.split("|"); setSort(column ? { column, desc: desc === "1" } : null); }}
            >
              <option value="">Default</option>
              {columns.filter((c) => c.sort).flatMap((c) => [
                <option key={c.header} value={`${c.header}|0`}>{c.header} ↑</option>,
                <option key={`${c.header}d`} value={`${c.header}|1`}>{c.header} ↓</option>,
              ])}
            </select>
          </label>
        )}
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {visible.map((row) => (
            <li key={row.id} {...rowProps(row)} className={`min-w-0 rounded-2xl border border-ink/10 p-3 ${onRowClick ? "cursor-pointer hover:border-ink/35" : ""}`}>
              <dl className="space-y-1.5">
                {columns.map((c) => (
                  <div key={c.header} className="flex min-w-0 items-center justify-between gap-3 text-[13px]">
                    <dt className="shrink-0 text-[11px] text-ink/45">{c.header}</dt>
                    <dd className="min-w-0 break-words text-right">{c.cell(row)}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink/55">
        <p>{current * pageSize + 1}–{Math.min((current + 1) * pageSize, sorted.length)} of {sorted.length}</p>
        {pages > 1 && (
          <div className="flex items-center gap-2">
            <Btn small disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</Btn>
            <span>Page {current + 1} of {pages}</span>
            <Btn small disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</Btn>
          </div>
        )}
      </div>
    </div>
  );
}

export const NoMatches = () => <EmptyState title="No matching results" text="Try a different search or clear the filters." />;
