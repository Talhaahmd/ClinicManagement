import { useState } from "react";
import { compact } from "../../services/mockBackend/utils";
import { EmptyState } from "./ui";

export type Series = { name: string; color: string; values: number[] };

/** Grouped bars with a readout for the hovered or focused column. */
export function BarChart({ labels, series, format = String, height = 200 }: { labels: string[]; series: Series[]; format?: (n: number) => string; height?: number }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(0, ...series.flatMap((s) => s.values));
  if (!max) return <EmptyState title="No activity in this period" />;
  const index = active !== null && active < labels.length ? active : null;
  const every = Math.ceil(labels.length / 8);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink/60">
        <p aria-live="polite" className="min-h-4">
          {index === null ? `Peak ${format(max)} · hover or tap a bar` : <><b className="text-ink">{labels[index]}</b> · {series.map((s) => `${s.name} ${format(s.values[index])}`).join(" · ")}</>}
        </p>
        <div className="flex gap-3">{series.map((s) => <span key={s.name} className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />{s.name}</span>)}</div>
      </div>
      <div className="flex gap-2">
        <div className="flex w-9 shrink-0 flex-col justify-between pb-5 text-right text-[10px] text-ink/40" style={{ height }}>
          <span>{compact(max)}</span><span>{compact(max / 2)}</span><span>0</span>
        </div>
        <div className="flex min-w-0 flex-1 items-stretch gap-px sm:gap-1" style={{ height }} onMouseLeave={() => setActive(null)}>
          {labels.map((label, i) => (
            <button key={i} type="button" onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onClick={() => setActive(i)} aria-label={`${label}: ${series.map((s) => `${s.name} ${format(s.values[i])}`).join(", ")}`} className={`relative flex min-w-0 flex-1 flex-col rounded-md ${index === i ? "bg-paper" : ""}`}>
              <span className="flex w-full flex-1 items-end justify-center gap-px border-b border-ink/10">
                {series.map((s) => <span key={s.name} className="max-w-5 flex-1 rounded-t" style={{ height: `${(s.values[i] / max) * 100}%`, background: s.color, minHeight: s.values[i] ? 3 : 0 }} />)}
              </span>
              <span className="h-5 pt-1">{i % every === 0 && <span className="absolute left-1/2 -translate-x-1/2 text-[10px] whitespace-nowrap text-ink/45">{label}</span>}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function BreakdownBars({ items, format = String }: { items: { label: string; value: number }[]; format?: (n: number) => string }) {
  const max = Math.max(0, ...items.map((i) => i.value));
  const total = items.reduce((t, i) => t + i.value, 0);
  if (!total) return <EmptyState title="Nothing to show for this period" />;
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.label}>
          <div className="flex justify-between gap-3 text-xs">
            <span className="truncate font-medium">{item.label}</span>
            <span className="shrink-0 tabular-nums text-ink/60">{format(item.value)} · {Math.round((item.value / total) * 100)}%</span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-paper"><div className="h-2 rounded-full bg-ink" style={{ width: `${(item.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
