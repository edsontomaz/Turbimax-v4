"use client";

import { useState } from "react";

import type { SaturationDome } from "@/services/turbineApi";
import type { MollierPoint } from "@/types/turbine";

interface Props {
  points: MollierPoint[];
  dome: SaturationDome | null;
}

const WEG_COLORS = {
  expansion: "#00579d",
  expansionLight: "#0078d4",
  saturation: "#334155",
  erosion: "#dc2626",
  isentropic: "#94a3b8",
} as const;

export function MollierChart({ points, dome }: Props) {
  const [hovered, setHovered] = useState<MollierPoint | null>(null);
  const [visibleSeries, setVisibleSeries] = useState({
    expansion: true,
    saturation: true,
    erosion: true,
    isentropic: true,
  });

  if (points.length === 0) return null;

  const width = 700;
  const height = 340;
  const padL = 58;
  const padR = 22;
  const padT = 20;
  const padB = 40;
  const plotBottom = height - padB;

  const allH = [
    ...points.map((p) => p.h_kj_kg),
    ...(dome ? dome.x_088.map((p) => p.h) : []),
  ];

  const minS = Math.min(...points.map((p) => p.s_kj_kgk)) - 0.5;
  const maxS = Math.max(...points.map((p) => p.s_kj_kgk)) + 0.5;
  const minH = Math.min(...points.map((p) => p.h_kj_kg), ...allH.filter((h) => h > 1800)) - 120;
  const maxH = Math.max(...points.map((p) => p.h_kj_kg)) + 120;

  const mapX = (s: number) =>
    padL + ((s - minS) / Math.max(maxS - minS, 0.1)) * (width - padL - padR);
  const mapY = (h: number) =>
    plotBottom - ((h - minH) / Math.max(maxH - minH, 1)) * (plotBottom - padT);

  const toPath = (pts: Array<{ s: number; h: number }>) =>
    pts
      .filter((p) => p.s >= minS - 0.5 && p.s <= maxS + 0.5)
      .map((p, i) => `${i === 0 ? "M" : "L"} ${mapX(p.s).toFixed(1)} ${mapY(p.h).toFixed(1)}`)
      .join(" ");

  const toAreaPath = (pts: Array<{ s: number; h: number }>) => {
    const filtered = pts.filter((p) => p.s >= minS - 0.5 && p.s <= maxS + 0.5);
    if (filtered.length < 2) return "";
    const line = filtered
      .map((p, i) => `${i === 0 ? "M" : "L"} ${mapX(p.s).toFixed(1)} ${mapY(p.h).toFixed(1)}`)
      .join(" ");
    const lastX = mapX(filtered[filtered.length - 1].s).toFixed(1);
    const firstX = mapX(filtered[0].s).toFixed(1);
    return `${line} L ${lastX} ${plotBottom.toFixed(1)} L ${firstX} ${plotBottom.toFixed(1)} Z`;
  };

  const expPath = points
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"} ${mapX(p.s_kj_kgk).toFixed(1)} ${mapY(p.h_kj_kg).toFixed(1)}`
    )
    .join(" ");

  const expAreaPath =
    points.length >= 2
      ? `${expPath} L ${mapX(points[points.length - 1].s_kj_kgk).toFixed(1)} ${plotBottom.toFixed(1)} L ${mapX(points[0].s_kj_kgk).toFixed(1)} ${plotBottom.toFixed(1)} Z`
      : "";

  const yTicks = 5;
  const xTicks = 5;

  function toggleSeries(key: keyof typeof visibleSeries) {
    setVisibleSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function handleSvgMouseMove(e: React.MouseEvent<SVGSVGElement>) {
    const svg = e.currentTarget;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const svgPt = pt.matrixTransform(ctm.inverse());
    const svgX = svgPt.x;
    const svgY = svgPt.y;

    if (svgX < padL - 8 || svgX > width - padR + 8 || svgY < padT - 8 || svgY > plotBottom + 8) {
      setHovered(null);
      return;
    }

    let closest = points[0];
    let bestDist = Infinity;
    for (const pt of points) {
      const dx = mapX(pt.s_kj_kgk) - svgX;
      const dy = mapY(pt.h_kj_kg) - svgY;
      const dist = dx * dx + dy * dy * 0.25;
      if (dist < bestDist) {
        bestDist = dist;
        closest = pt;
      }
    }
    setHovered(closest);
  }

  return (
    <div className="self-start bg-surface border border-border rounded-sm overflow-hidden flex flex-col">
      <div className="px-3 py-2 bg-surface-2 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className="w-2 h-2 rounded-full inline-block"
            style={{ backgroundColor: WEG_COLORS.expansion }}
          />
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-foreground">
            Diagrama de Mollier (h–s)
          </h3>
        </div>
        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-xs bg-surface-2 border border-border text-neutral tabular-nums">
          IAPWS-IF97
        </span>
      </div>

      <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
        <div className="relative">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-90 bg-surface-2 rounded-xs cursor-crosshair"
            onMouseMove={handleSvgMouseMove}
            onMouseLeave={() => setHovered(null)}
          >
            <defs>
              <clipPath id="mollier-plot-clip">
                <rect
                  x={padL}
                  y={padT}
                  width={width - padL - padR}
                  height={plotBottom - padT}
                />
              </clipPath>

              {/* Gradiente WEG Line/Area Custom Color — Expansão Real */}
              <linearGradient id="weg-mollier-exp-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={WEG_COLORS.expansion} stopOpacity={0.32} />
                <stop offset="75%" stopColor={WEG_COLORS.expansionLight} stopOpacity={0.08} />
                <stop offset="100%" stopColor={WEG_COLORS.expansionLight} stopOpacity={0.0} />
              </linearGradient>

              {/* Gradiente suave zona de erosão (x < 0,88) */}
              <linearGradient id="weg-mollier-erosion-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={WEG_COLORS.erosion} stopOpacity={0.14} />
                <stop offset="100%" stopColor={WEG_COLORS.erosion} stopOpacity={0.01} />
              </linearGradient>
            </defs>

            {/* Grade horizontal suave (padrão WEG Charts) */}
            {Array.from({ length: yTicks + 1 }).map((_, i) => {
              const hVal = minH + ((maxH - minH) * i) / yTicks;
              const y = mapY(hVal);
              return (
                <g key={`y-${i}`}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={width - padR}
                    y2={y}
                    stroke="#cbd5e1"
                    strokeOpacity={i === 0 ? 0.85 : 0.45}
                    strokeDasharray={i === 0 ? undefined : "3 3"}
                  />
                  <text
                    x={padL - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fontSize="10"
                    fill="#64748b"
                    className="tabular-nums"
                  >
                    {hVal.toFixed(0)}
                  </text>
                </g>
              );
            })}

            {/* Ticks do eixo X */}
            {Array.from({ length: xTicks + 1 }).map((_, i) => {
              const sVal = minS + ((maxS - minS) * i) / xTicks;
              const x = mapX(sVal);
              return (
                <g key={`x-${i}`}>
                  <line
                    x1={x}
                    y1={plotBottom}
                    x2={x}
                    y2={plotBottom + 4}
                    stroke="#cbd5e1"
                    strokeOpacity={0.85}
                  />
                  <text
                    x={x}
                    y={plotBottom + 16}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#64748b"
                    className="tabular-nums"
                  >
                    {sVal.toFixed(2)}
                  </text>
                </g>
              );
            })}

            {/* Curvas e áreas recortadas à área útil */}
            <g clipPath="url(#mollier-plot-clip)">
              {dome && visibleSeries.erosion && (
                <>
                  <path
                    d={toAreaPath(dome.x_088)}
                    fill="url(#weg-mollier-erosion-area)"
                  />
                  <path
                    d={toPath(dome.x_088)}
                    fill="none"
                    stroke={WEG_COLORS.erosion}
                    strokeWidth="1.6"
                    strokeDasharray="4 3"
                  />
                </>
              )}

              {dome && visibleSeries.saturation && (
                <path
                  d={toPath(dome.x_100)}
                  fill="none"
                  stroke={WEG_COLORS.saturation}
                  strokeWidth="1.75"
                />
              )}

              {/* Linha isentrópica (s = const) */}
              {visibleSeries.isentropic && (
                <line
                  x1={mapX(points[0].s_kj_kgk)}
                  y1={mapY(points[0].h_kj_kg)}
                  x2={mapX(points[0].s_kj_kgk)}
                  y2={plotBottom}
                  stroke={WEG_COLORS.isentropic}
                  strokeWidth="1.4"
                  strokeDasharray="5 4"
                />
              )}

              {/* Crosshair vertical no ponto em hover */}
              {hovered && (
                <line
                  x1={mapX(hovered.s_kj_kgk)}
                  y1={padT}
                  x2={mapX(hovered.s_kj_kgk)}
                  y2={plotBottom}
                  stroke={WEG_COLORS.expansion}
                  strokeOpacity={0.75}
                  strokeWidth="1.4"
                  strokeDasharray="4 4"
                  pointerEvents="none"
                />
              )}

              {/* Área + Linha da Expansão Real (WEG Custom Color) */}
              {visibleSeries.expansion && (
                <>
                  {expAreaPath && (
                    <path d={expAreaPath} fill="url(#weg-mollier-exp-area)" />
                  )}
                  <path
                    d={expPath}
                    fill="none"
                    stroke={WEG_COLORS.expansion}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {points.map((pt, idx) => {
                    const isActive = hovered?.stage === pt.stage;
                    return (
                      <g key={idx}>
                        {isActive && (
                          <circle
                            cx={mapX(pt.s_kj_kgk)}
                            cy={mapY(pt.h_kj_kg)}
                            r={9}
                            fill={WEG_COLORS.expansion}
                            fillOpacity={0.18}
                          />
                        )}
                        <circle
                          cx={mapX(pt.s_kj_kgk)}
                          cy={mapY(pt.h_kj_kg)}
                          r={isActive ? 5 : 3.5}
                          fill={isActive ? "#ffffff" : WEG_COLORS.expansion}
                          stroke={isActive ? WEG_COLORS.expansion : "#ffffff"}
                          strokeWidth={isActive ? "2.2" : "1.4"}
                          className="cursor-pointer transition-all"
                          onMouseEnter={() => setHovered(pt)}
                          onMouseLeave={() => setHovered(null)}
                        />
                      </g>
                    );
                  })}
                </>
              )}
            </g>

            {/* Rótulos dos eixos */}
            <text
              x={padL + (width - padL - padR) / 2}
              y={height - 6}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="500"
              fill="#475569"
            >
              Entropia específica s [kJ/(kg·K)]
            </text>
            <text
              x={15}
              y={padT + (plotBottom - padT) / 2}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="500"
              fill="#475569"
              transform={`rotate(-90 15 ${padT + (plotBottom - padT) / 2})`}
            >
              Entalpia h [kJ/kg]
            </text>
          </svg>

          {/* Tooltip flutuante estilo WEG Charts */}
          {hovered && (
            <div className="pointer-events-none absolute top-2 right-3 rounded-sm border border-border bg-surface/95 shadow-md px-3 py-2 text-[11px] tabular-nums space-y-0.5">
              <div className="font-bold text-primary">
                {hovered.stage === 0 ? "Admissão" : `Estágio ${hovered.stage}`}
              </div>
              <div className="grid grid-cols-2 gap-x-3 text-foreground">
                <span>P: <strong>{hovered.P_bar.toFixed(2)} bar</strong></span>
                <span>h: <strong>{hovered.h_kj_kg.toFixed(1)} kJ/kg</strong></span>
                <span>s: <strong>{hovered.s_kj_kgk.toFixed(3)} kJ/kg·K</strong></span>
                <span>
                  x: <strong>{hovered.x !== null ? hovered.x.toFixed(3) : "Superaq."}</strong>
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Legenda interativa estilo WEG Design System */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1 border-t border-border text-[11px]">
          <button
            type="button"
            onClick={() => toggleSeries("expansion")}
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border transition-opacity cursor-pointer ${
              visibleSeries.expansion
                ? "border-border bg-surface-2 text-foreground"
                : "border-transparent opacity-40 text-gray-500"
            }`}
          >
            <span
              className="w-2.5 h-2.5 rounded-full inline-block"
              style={{ backgroundColor: WEG_COLORS.expansion }}
            />
            Expansão Real
          </button>

          <button
            type="button"
            onClick={() => toggleSeries("saturation")}
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border transition-opacity cursor-pointer ${
              visibleSeries.saturation
                ? "border-border bg-surface-2 text-foreground"
                : "border-transparent opacity-40 text-gray-500"
            }`}
          >
            <span
              className="w-2.5 h-2.5 rounded-full inline-block"
              style={{ backgroundColor: WEG_COLORS.saturation }}
            />
            Saturação (x = 1,00)
          </button>

          <button
            type="button"
            onClick={() => toggleSeries("erosion")}
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border transition-opacity cursor-pointer ${
              visibleSeries.erosion
                ? "border-border bg-surface-2 text-foreground"
                : "border-transparent opacity-40 text-gray-500"
            }`}
          >
            <span
              className="w-2.5 h-2.5 rounded-full inline-block"
              style={{ backgroundColor: WEG_COLORS.erosion }}
            />
            Limite Erosão (x = 0,88)
          </button>

          <button
            type="button"
            onClick={() => toggleSeries("isentropic")}
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border transition-opacity cursor-pointer ${
              visibleSeries.isentropic
                ? "border-border bg-surface-2 text-foreground"
                : "border-transparent opacity-40 text-gray-500"
            }`}
          >
            <span
              className="w-2.5 h-2.5 rounded-full inline-block"
              style={{ backgroundColor: WEG_COLORS.isentropic }}
            />
            Isentrópica (s = const)
          </button>
        </div>
      </div>
    </div>
  );
}
