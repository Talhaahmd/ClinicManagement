import { RANGE_PRESETS, rangeFor, type Preset, type Range } from "../../services/mockBackend/reportService";
import { DatePicker, Tabs } from "./ui";

export function RangeFilter({ value, onChange, today }: { value: Range; onChange: (r: Range) => void; today: string }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <Tabs<Preset> label="Date range" tabs={RANGE_PRESETS} value={value.preset} onChange={(p) => onChange(rangeFor(p, today, p === "Custom" ? { ...value, ...(value.preset === "All Time" ? { from: "", to: "" } : {}) } : undefined))} />
      {value.preset === "Custom" && (
        <div className="flex items-center gap-2 text-xs">
          <DatePicker aria-label="From date" value={value.from} max={value.to} onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value, to: e.target.value > value.to ? e.target.value : value.to })} />
          to
          <DatePicker aria-label="To date" value={value.to} min={value.from} onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value, from: e.target.value < value.from ? e.target.value : value.from })} />
        </div>
      )}
    </div>
  );
}
