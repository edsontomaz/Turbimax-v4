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
    <div className="bg-white dark:bg-[#1c2127] border border-gray-300 dark:border-[#303842] rounded-[3px] overflow-hidden">
      <div className="px-3 py-1.5 bg-[#f4f6f8] dark:bg-[#222830] border-b border-gray-300 dark:border-[#303842] flex items-center justify-between">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200">
          Perfil Meridional do Canal (Clique no estágio)
        </h3>
        <span className="text-[10px] text-gray-500 dark:text-gray-400 tabular-nums">
          Vermelho: l₂/Dm &gt; 0,25 ou l₂ &lt; 12 mm
        </span>
      </div>
      <div className="p-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-48 bg-[#fafbfc] dark:bg-[#14181d] border border-gray-200 dark:border-[#303842] rounded-xs"
        >
          <line
            x1={padX / 2}
            y1={height - padY + 8}
            x2={width - padX / 2}
            y2={height - padY + 8}
            stroke="#94a3b8"
            strokeDasharray="6 4"
          />
          <path d={tipPath} fill="none" stroke="#475569" strokeWidth="1.75" />
          <path d={hubPath} fill="none" stroke="#475569" strokeWidth="1.75" />

          {radii.map((r, i) => {
            const cx = padX + i * stepX + stepX / 2;
            const yTip = mapY(r.rTip);
            const yHub = mapY(r.rHub);
            const isSelected = selectedStage === r.stage;
            const fill = r.hasAlert ? "#dc2626" : isSelected ? "#0f4c81" : "#94a3b8";

            return (
              <g key={r.stage} onClick={() => onSelectStage(r.stage)} className="cursor-pointer">
                <rect
                  x={cx - Math.min(stepX * 0.28, 16)}
                  y={yTip}
                  width={Math.min(stepX * 0.56, 32)}
                  height={Math.max(yHub - yTip, 4)}
                  rx={1.5}
                  fill={fill}
                  fillOpacity={isSelected ? 0.95 : 0.8}
                  stroke={isSelected ? "#0a365c" : "#475569"}
                  strokeWidth={isSelected ? 1.75 : 1}
                />
                <text
                  x={cx}
                  y={height - 5}
                  textAnchor="middle"
                  fill={isSelected ? "#0f4c81" : "#64748b"}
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
