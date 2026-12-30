"use client";

import type { StageSummaryOut } from "@/types/turbine";

interface Props {
  stages: StageSummaryOut[];
  selectedStage: number | null;
  onSelectStage: (stageGlobal: number) => void;
}

export function MeridionalProfile({ stages, selectedStage, onSelectStage }: Props) {
  if (stages.length === 0) return null;

  const width = 640;
  const height = 220;
  const padX = 48;
  const padY = 22;

  const radii = stages.map((st) => {
    const rm = (st.d_mean_m * 1000) / 2;
    const rawHub = rm - st.l2_mm / 2;
    const isImpossible = rawHub <= 0;
    return {
      stage: st.stage_global,
      rHub: Math.max(0, rawHub),
      rTip: rm + st.l2_mm / 2,
      rMean: rm,
      hasAlert: isImpossible || st.l2_mm / (st.d_mean_m * 1000) > 0.25 || st.l2_mm < 12,
    };
  });

  const maxR = Math.max(...radii.map((r) => r.rTip)) * 1.1;
  const minR = Math.max(0, Math.min(...radii.map((r) => r.rHub)) * 0.75);
  const stepX = (width - 2 * padX) / Math.max(stages.length, 1);

  const mapY = (r: number) =>
    height - padY - ((r - minR) / Math.max(maxR - minR, 1)) * (height - 2 * padY);

  const tipPath = radii
    .map((r, i) => `${i === 0 ? "M" : "L"} ${padX + i * stepX + stepX / 2} ${mapY(r.rTip)}`)
    .join(" ");
  const hubPath = radii
    .map((r, i) => `${i === 0 ? "M" : "L"} ${padX + i * stepX + stepX / 2} ${mapY(r.rHub)}`)
    .join(" ");

  return (
    <div className="bg-surface border border-border rounded-[3px] overflow-hidden">
      <div className="px-3 py-1.5 bg-surface-2 border-b border-border flex items-center justify-between">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-foreground">
          Perfil Meridional do Canal (Clique no estágio)
        </h3>
        <span className="text-[10px] text-neutral-muted tabular-nums">
          Vermelho: l₂/Dm &gt; 0,25 ou l₂ &lt; 12 mm
        </span>
      </div>
      <div className="p-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-48 bg-surface-2 border border-border rounded-xs"
        >
          <line
            x1={padX / 2}
            y1={height - padY + 8}
            x2={width - padX / 2}
            y2={height - padY + 8}
            className="stroke-[#94a3b8] dark:stroke-[#64748b]"
            strokeDasharray="6 4"
          />
          <path
            d={tipPath}
            fill="none"
            className="stroke-[#475569] dark:stroke-[#cbd5e1]"
            strokeWidth="1.75"
          />
          <path
            d={hubPath}
            fill="none"
            className="stroke-[#475569] dark:stroke-[#cbd5e1]"
            strokeWidth="1.75"
          />

          {radii.map((r, i) => {
            const cx = padX + i * stepX + stepX / 2;
            const yTip = mapY(r.rTip);
            const yHub = mapY(r.rHub);
            const isSelected = selectedStage === r.stage;
            const rectColorClass = r.hasAlert
              ? "fill-[#dc2626] dark:fill-[#f87171] stroke-[#991b1b] dark:stroke-[#fca5a5]"
              : isSelected
                ? "fill-[#00579d] dark:fill-[#38bdf8] stroke-[#0a365c] dark:stroke-[#bae6fd]"
                : "fill-[#94a3b8] dark:fill-[#64748b] stroke-[#475569] dark:stroke-[#cbd5e1]";
            const textColorClass = isSelected
              ? "fill-[#00579d] dark:fill-[#60a5fa]"
              : "fill-[#64748b] dark:fill-[#cbd5e1]";

            return (
              <g key={r.stage} onClick={() => onSelectStage(r.stage)} className="cursor-pointer">
                <rect
                  x={cx - Math.min(stepX * 0.28, 16)}
                  y={yTip}
                  width={Math.min(stepX * 0.56, 32)}
                  height={Math.max(yHub - yTip, 4)}
                  rx={1.5}
                  className={rectColorClass}
                  fillOpacity={isSelected ? 0.95 : 0.85}
                  strokeWidth={isSelected ? 1.75 : 1}
                />
                <text
                  x={cx}
                  y={height - 5}
                  textAnchor="middle"
                  className={textColorClass}
                  fontWeight={isSelected ? "700" : "500"}
                  fontSize="11"
                >
                  E{r.stage}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
