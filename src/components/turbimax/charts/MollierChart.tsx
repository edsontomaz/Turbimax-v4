"use client";

import { useState } from "react";

import type { SaturationDome } from "@/services/turbineApi";
import type { MollierPoint } from "@/types/turbine";

interface Props {
  points: MollierPoint[];
  dome: SaturationDome | null;
}

export function MollierChart({ points, dome }: Props) {
  const [hovered, setHovered] = useState<MollierPoint | null>(null);

  if (points.length === 0) return null;

  const width = 700;
  const height = 340;
  const padL = 56;
  const padR = 20;
  const padT = 18;
  const padB = 38;

  const allS = [
    ...points.map((p) => p.s_kj_kgk),
    ...(dome ? dome.x_100.map((p) => p.s) : []),
  ];
  const allH = [
    ...points.map((p) => p.h_kj_kg),
    ...(dome ? dome.x_088.map((p) => p.h) : []),
  ];

  const minS = Math.min(...points.map((p) => p.s_kj_kgk)) - 0.5;
  const maxS = Math.max(...points.map((p) => p.s_kj_kgk)) + 0.5;
  const minH = Math.min(...points.map((p) => p.h_kj_kg), ...allH.filter((h) => h > 1800)) - 120;
  const maxH = Math.max(...points.map((p) => p.h_kj_kg)) + 120;

  void allS;

  const mapX = (s: number) =>
    padL + ((s - minS) / Math.max(maxS - minS, 0.1)) * (width - padL - padR);
  const mapY = (h: number) =>
    height - padB - ((h - minH) / Math.max(maxH - minH, 1)) * (height - padT - padB);

  const toPath = (pts: Array<{ s: number; h: number }>) =>
    pts
      .filter((p) => p.s >= minS - 0.5 && p.s <= maxS + 0.5)
      .map((p, i) => `${i === 0 ? "M" : "L"} ${mapX(p.s).toFixed(1)} ${mapY(p.h).toFixed(1)}`)
      .join(" ");

  const expPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${mapX(p.s_kj_kgk).toFixed(1)} ${mapY(p.h_kj_kg).toFixed(1)}`)
    .join(" ");

  const yTicks = 5;
  const xTicks = 5;

  return (
    <div className="bg-white dark:bg-[#1c2127] border border-gray-300 dark:border-[#303842] rounded-[3px] overflow-hidden flex flex-col">
      <div className="px-3 py-1.5 bg-[#f4f6f8] dark:bg-[#222830] border-b border-gray-300 dark:border-[#303842] flex items-center justify-between">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200">
          Diagrama de Mollier (h–s)
        </h3>
        <span className="text-[10px] text-gray-500 dark:text-gray-400 tabular-nums">
          IAPWS-IF97
        </span>
      </div>

      <div className="p-2 flex-1 flex flex-col justify-between gap-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-90 bg-[#fafbfc] dark:bg-[#14181d] border border-gray-200 dark:border-[#303842] rounded-xs"
        >
          <defs>
            <clipPath id="mollier-plot-clip">
              <rect
                x={padL}
                y={padT}
                width={width - padL - padR}
                height={height - padT - padB}
              />
            </clipPath>
          </defs>

          {/* Grade */}
          {Array.from({ length: yTicks + 1 }).map((_, i) => {
            const hVal = minH + ((maxH - minH) * i) / yTicks;
            const y = mapY(hVal);
            return (
              <g key={`y-${i}`}>
                <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#e2e8f0" strokeOpacity={0.5} />
                <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="10" fill="#64748b">
                  {hVal.toFixed(0)}
                </text>
              </g>
            );
          })}
          {Array.from({ length: xTicks + 1 }).map((_, i) => {
            const sVal = minS + ((maxS - minS) * i) / xTicks;
            const x = mapX(sVal);
            return (
              <g key={`x-${i}`}>
                <line x1={x} y1={padT} x2={x} y2={height - padB} stroke="#e2e8f0" strokeOpacity={0.5} />
                <text x={x} y={height - padB + 14} textAnchor="middle" fontSize="10" fill="#64748b">
                  {sVal.toFixed(2)}
                </text>
              </g>
            );
          })}

          {/* Curvas de saturação, isentrópica e expansão recortadas à área do gráfico */}
          <g clipPath="url(#mollier-plot-clip)">
            {dome && (
              <>
                <path d={toPath(dome.x_100)} fill="none" stroke="#334155" strokeWidth="1.6" />
                <path d={toPath(dome.x_088)} fill="none" stroke="#ef4444" strokeWidth="1.5" strokeDasharray="3 3" />
              </>
            )}

            {/* Linha isentrópica (s = const) a partir da admissão */}
            <line
              x1={mapX(points[0].s_kj_kgk)}
              y1={mapY(points[0].h_kj_kg)}
              x2={mapX(points[0].s_kj_kgk)}
              y2={height - padB}
              stroke="#94a3b8"
              strokeWidth="1.4"
              strokeDasharray="6 4"
            />

            <path d={expPath} fill="none" stroke="#0f4c81" strokeWidth="2.4" />
            {points.map((pt, idx) => (
              <circle
                key={idx}
                cx={mapX(pt.s_kj_kgk)}
                cy={mapY(pt.h_kj_kg)}
                r={hovered?.stage === pt.stage ? 5.5 : 3.5}
                fill="#0f4c81"
                stroke="#ffffff"
                strokeWidth="1.2"
                className="cursor-pointer"
                onMouseEnter={() => setHovered(pt)}
                onMouseLeave={() => setHovered(null)}
              />
            ))}
          </g>

          <text x={width / 2} y={height - 6} textAnchor="middle" fontSize="10" fill="#475569">
            Entropia s [kJ/(kg·K)]
          </text>
          <text
            x={14}
            y={height / 2}
            textAnchor="middle"
            fontSize="10"
            fill="#475569"
            transform={`rotate(-90 14 ${height / 2})`}
          >
            Entalpia h [kJ/kg]
          </text>
        </svg>

        {/* Legenda inferior do Diagrama de Mollier */}
        <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-gray-700 dark:text-gray-300 pt-0.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-5 h-0.5 bg-[#334155] dark:bg-slate-300 inline-block" />
            Saturação (x = 1,00)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-5 border-t-2 border-dashed border-[#ef4444] inline-block" />
            Limite Erosão (x = 0,88)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-5 border-t-2 border-dashed border-[#94a3b8] inline-block" />
            Isentrópica (s = const)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex items-center">
              <span className="w-2 h-0.5 bg-[#0f4c81] inline-block" />
              <span className="w-2 h-2 rounded-full bg-[#0f4c81] inline-block" />
              <span className="w-2 h-0.5 bg-[#0f4c81] inline-block" />
            </span>
            Expansão Real
          </span>
        </div>

        {hovered && (
          <div className="px-2.5 py-1 bg-[#f4f6f8] dark:bg-[#222830] border border-gray-300 dark:border-[#303842] rounded-xs text-[11px] tabular-nums flex flex-wrap gap-3">
            <span className="font-semibold text-[#0f4c81] dark:text-blue-400">
              {hovered.stage === 0 ? "Admissão" : `Estágio ${hovered.stage}`}
            </span>
            <span>P = {hovered.P_bar.toFixed(2)} bar</span>
            <span>h = {hovered.h_kj_kg.toFixed(1)} kJ/kg</span>
            <span>s = {hovered.s_kj_kgk.toFixed(3)} kJ/kg·K</span>
            <span>x = {hovered.x !== null ? hovered.x.toFixed(3) : "Superaq."}</span>
          </div>
        )}
      </div>
    </div>
  );
}
