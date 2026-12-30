"use client";

import type { StageSummaryOut } from "@/types/turbine";

interface Props {
  stage: StageSummaryOut | null;
}

export function VelocityTriangles({ stage }: Props) {
  if (!stage) return null;

  const u = stage.u_m_s;
  const beta1 = (stage.beta1_deg * Math.PI) / 180;
  const alpha2 = (stage.alpha2_deg * Math.PI) / 180;

  const w1a = stage.w1_m_s * Math.sin(beta1);
  const w1u = stage.w1_m_s * Math.cos(beta1);
  const c1u = w1u + u;

  const c2a = stage.c2_m_s * Math.sin(alpha2);
  const c2u = stage.c2_m_s * Math.cos(alpha2);

  const maxV = Math.max(c1u, u + c2u, w1a, c2a, 100);
  const scale = 195 / maxV;
  const ox = 240;
  const oy = 24;

  const pC1 = { x: ox - c1u * scale, y: oy + w1a * scale };
  const pW1 = { x: ox - w1u * scale, y: oy + w1a * scale };
  const pC2 = { x: ox + c2u * scale, y: oy + c2a * scale };
  const pW2 = { x: ox + (c2u + u) * scale, y: oy + c2a * scale };

  return (
    <div className="bg-surface border border-border rounded-[3px] overflow-hidden">
      <div className="px-3 py-1.5 bg-surface-2 border-b border-border flex items-center justify-between">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-foreground">
          Triângulos de Velocidades — Estágio {stage.stage_global}
        </h3>
        <span className="text-[10px] text-neutral-muted tabular-nums">
          u = {u.toFixed(1)} m/s | u/C₀ = {stage.u_over_c0.toFixed(3)} | M₁ ={" "}
          {stage.mach1.toFixed(2)}
        </span>
      </div>
      <div className="p-2">
        <svg
          viewBox="0 0 480 155"
          className="w-full h-44 bg-surface-2 border border-border rounded-xs"
        >
          <line
            x1={ox}
            y1={oy}
            x2={pC1.x}
            y2={pC1.y}
            className="stroke-[#00579d] dark:stroke-[#60a5fa]"
            strokeWidth="2.2"
          />
          <line
            x1={ox}
            y1={oy}
            x2={pW1.x}
            y2={pW1.y}
            className="stroke-[#047857] dark:stroke-[#34d399]"
            strokeWidth="2.2"
          />
          <line
            x1={pC1.x}
            y1={pC1.y}
            x2={pW1.x}
            y2={pW1.y}
            className="stroke-[#b45309] dark:stroke-[#fbbf24]"
            strokeWidth="1.8"
          />

          <line
            x1={ox}
            y1={oy}
            x2={pC2.x}
            y2={pC2.y}
            className="stroke-[#6d28d9] dark:stroke-[#c084fc]"
            strokeWidth="2.2"
          />
          <line
            x1={ox}
            y1={oy}
            x2={pW2.x}
            y2={pW2.y}
            className="stroke-[#c2410c] dark:stroke-[#fb923c]"
            strokeWidth="2.2"
          />
          <line
            x1={pC2.x}
            y1={pC2.y}
            x2={pW2.x}
            y2={pW2.y}
            className="stroke-[#b45309] dark:stroke-[#fbbf24]"
            strokeWidth="1.8"
          />

          <text
            x={pC1.x - 4}
            y={pC1.y + 15}
            textAnchor="end"
            className="fill-[#00579d] dark:fill-[#60a5fa]"
            fontSize="11"
            fontWeight="600"
          >
            c₁ ({stage.c1_m_s.toFixed(0)})
          </text>
          <text
            x={pW1.x + 4}
            y={pW1.y + 15}
            textAnchor="start"
            className="fill-[#047857] dark:fill-[#34d399]"
            fontSize="11"
            fontWeight="600"
          >
            w₁ ({stage.w1_m_s.toFixed(0)})
          </text>
          <text
            x={pC2.x - 10}
            y={pC2.y + 15}
            textAnchor="end"
            className="fill-[#6d28d9] dark:fill-[#c084fc]"
            fontSize="11"
            fontWeight="600"
          >
            c₂ ({stage.c2_m_s.toFixed(0)})
          </text>
          <text
            x={pW2.x + 4}
            y={pW2.y + 15}
            textAnchor="start"
            className="fill-[#c2410c] dark:fill-[#fb923c]"
            fontSize="11"
            fontWeight="600"
          >
            w₂ ({stage.w2_m_s.toFixed(0)})
          </text>
        </svg>
      </div>
    </div>
  );
}
