"use client";

interface Props {
  label: string;
  value: number;
  unit?: string;
  step?: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}

export function NumericField({
  label,
  value,
  unit,
  step = 1,
  min,
  max,
  onChange,
}: Props) {
  return (
    <div className="flex items-center justify-between gap-2 py-1">
      <label className="text-[11px] font-medium text-neutral truncate">
        {label}
      </label>
      <div className="flex items-center border border-border bg-surface-2 rounded-[3px] focus-within:border-[#0f4c81] dark:focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-[#0f4c81]/30 overflow-hidden w-32 shrink-0">
        <input
          type="number"
          step={step}
          min={min}
          max={max}
          value={Number.isFinite(value) && value !== 0 ? value : ""}
          placeholder="—"
          onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))}
          className="w-full px-2 py-1 text-right text-[12px] tabular-nums text-foreground bg-transparent outline-none"
        />
        {unit && (
          <span className="px-1.5 py-1 text-[10px] font-medium text-neutral-muted bg-surface-2 border-l border-border select-none">
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}
