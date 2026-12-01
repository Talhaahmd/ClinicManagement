import { WEEKDAYS, type DaySchedule } from "../../services/mockBackend/types";
import { Btn, Input } from "../ui/ui";

export function ScheduleEditor({ value, onChange }: { value: DaySchedule[]; onChange: (v: DaySchedule[]) => void }) {
  const update = (i: number, patch: Partial<DaySchedule>) => onChange(value.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const copyFirst = () => {
    const source = value.find((d) => d.on);
    if (source) onChange(value.map((d) => (d.on ? { ...source } : d)));
  };
  return (
    <div className="space-y-1.5">
      {value.map((d, i) => (
        <fieldset key={WEEKDAYS[i]} className="rounded-2xl border border-ink/10 p-3">
          <legend className="sr-only">{WEEKDAYS[i]}</legend>
          <label className="flex items-center gap-2 text-[13px] font-semibold">
            <input type="checkbox" className="h-4 w-4 accent-ink" checked={d.on} onChange={(e) => update(i, { on: e.target.checked })} />
            {WEEKDAYS[i]}
            {!d.on && <span className="ml-auto text-xs font-normal text-ink/45">Off</span>}
          </label>
          {d.on && (
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {([["start", "Start"], ["end", "End"], ["breakStart", "Break from"], ["breakEnd", "Break to"]] as const).map(([key, label]) => (
                <label key={key} className="min-w-0 text-[11px] text-ink/55">
                  {label}
                  <Input type="time" aria-label={`${WEEKDAYS[i]} ${label}`} value={d[key]} onChange={(e) => update(i, { [key]: e.target.value })} />
                </label>
              ))}
            </div>
          )}
        </fieldset>
      ))}
      <Btn small onClick={copyFirst}>Copy first working day’s hours to all working days</Btn>
    </div>
  );
}
