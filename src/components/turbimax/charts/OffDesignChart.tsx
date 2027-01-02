"use client";

import { stodolaInputs } from "@/lib/turbine/cycleSync";
import { useEffect, useState } from "react";

import {
  simulateOffDesignCurve,
  solveOffDesignStages,
  type StodolaPoint,
} from "@/services/turbineApi";
import type { FullTurbineRequest, StageOffDesignResponse } from "@/types/turbine";

interface Props {
  req: FullTurbineRequest;
  hasSolverData?: boolean;
}

export function OffDesignChart({ req, hasSolverData = true }: Props) {
  const [curve, setCurve] = useState<StodolaPoint[]>([]);
  const [loadPct, setLoadPct] = useState(70);
  const [hoveredPt, setHoveredPt] = useState<StodolaPoint | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number; flipLeft: boolean } | null>(null);
  const [stageOd, setStageOd] = useState<StageOffDesignResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const ready = hasSolverData && req.P_in_pa > req.P_ex_pa && req.P_ex_pa > 0 &&
    req.m_dot_in_kg_s > 0 && req.rpm > 0 && req.T_in_k > 0;
  useEffect(() => {
    setCurve([]);
    setHoveredPt(null);
    setMousePos(null);
    if (!ready) return;
    let active = true;
    const timer = window.setTimeout(() => {
      simulateOffDesignCurve(stodolaInputs(req))
        .then(pts => { if (active) setCurve(pts); })
        .catch(() => { if (active) setCurve([]); });
    }, 150);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [req, ready]);

  // Off-design estágio a estágio com debounce de 150ms ao arrastar o slider
  useEffect(() => {
    setStageOd(null);
    setLoading(false);
    if (!ready) return;
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      solveOffDesignStages({
        design: req,
        rpm_new: req.rpm,
        load_ratio: loadPct / 100,
        P_ex_new_pa: req.P_ex_pa,
        T_in_new_k: req.T_in_k,
      })
        .then((res) => {
          if (active) setStageOd(res);
        })
        .catch(() => {
          if (active) setStageOd(null);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [req, loadPct, ready]);

  if (!hasSolverData) {
    return (
      <div className="bg-surface border border-border rounded-[3px] p-6 text-center text-xs text-neutral-muted">
        Execute o <strong className="text-foreground">Solver</strong> ou clique em{" "}
        <strong className="text-foreground">Gerar Pré-Projeto</strong> para visualizar a curva de
        Stodola-Flügel e a análise Off-Design estágio a estágio.
      </div>
    );
  }

  function runStageOffDesign(pct: number) {
    setLoadPct(pct);
  }

  const width = 680;
  const height = 230;
  const padL = 52;
  const padR = 24;
  const padT = 26;
  const padB = 34;
  const plotBottom = height - padB;

  const maxP = Math.max(...curve.map((c) => c.P_in_bar), 1) * 1.1;
  const mapX = (load: number) => padL + ((load - 30) / 70) * (width - padL - padR);
  const mapY = (p: number) => plotBottom - (p / maxP) * (plotBottom - padT);
  const pathD = curve
    .map(
      (pt, i) =>
        `${i === 0 ? "M" : "L"} ${mapX(pt.load_pct).toFixed(1)} ${mapY(pt.P_in_bar).toFixed(1)}`
    )
    .join(" ");
  const areaD =
    curve.length >= 2
      ? `${pathD} L ${mapX(curve[curve.length - 1].load_pct).toFixed(1)} ${plotBottom.toFixed(1)} L ${mapX(curve[0].load_pct).toFixed(1)} ${plotBottom.toFixed(1)} Z`
      : "";
  const yTicks = 5;

  function handleSvgMouseMove(e: React.MouseEvent<SVGSVGElement>) {
    if (curve.length === 0) return;
    const svg = e.currentTarget;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const svgX = pt.matrixTransform(ctm.inverse()).x;
    if (svgX < padL - 10 || svgX > width - padR + 10) {
      setHoveredPt(null);
      setMousePos(null);
      return;
    }
    let closest = curve[0];
    let best = Infinity;
    for (const item of curve) {
      const d = Math.abs(mapX(item.load_pct) - svgX);
      if (d < best) {
        best = d;
        closest = item;
      }
    }
    const parentRect = svg.parentElement?.getBoundingClientRect();
    if (parentRect) {
      const relX = e.clientX - parentRect.left;
      const relY = e.clientY - parentRect.top;
      setMousePos({
        x: relX,
        y: Math.max(8, relY - 12),
        flipLeft: relX > parentRect.width - 150,
      });
    }
    setHoveredPt(closest);
  }

  return (
    <div className="space-y-3">
      <div className="bg-surface border border-border rounded-sm overflow-hidden">
        <div className="px-3 py-2 bg-surface-2 border-b border-border flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#00579d] dark:bg-[#38bdf8] inline-block" />
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-foreground">
              Lei de Stodola-Flügel — Pressão de Admissão vs. Carga (30%–100%)
            </h3>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="text-neutral-muted">Carga parcial:</span>
            <input
              type="range"
              min={30}
              max={100}
              step={5}
              value={loadPct}
              onChange={(e) => runStageOffDesign(Number(e.target.value))}
            />
            <span className="font-bold tabular-nums w-10 text-right text-primary">{loadPct}%</span>
          </div>
        </div>

        <div className="p-3 relative">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-56 bg-surface rounded-xs cursor-crosshair"
            onMouseMove={handleSvgMouseMove}
            onMouseLeave={() => {
              setHoveredPt(null);
              setMousePos(null);
            }}
          >
            {/* Unidade no topo do eixo Y (padrão WEG Charts) */}
            <text
              x={padL - 8}
              y={13}
              textAnchor="end"
              fontSize="10"
              fontWeight="500"
              className="fill-[#94a3b8] dark:fill-[#94a3b8]"
            >
              bar
            </text>

            {/* Grade horizontal limpa */}
            {Array.from({ length: yTicks + 1 }).map((_, i) => {
              const pVal = (maxP * i) / yTicks;
              const y = mapY(pVal);
              return (
                <g key={`y-${i}`}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={width - padR}
                    y2={y}
                    className="stroke-[#cbd5e1] dark:stroke-[#334155]"
                    strokeOpacity={i === 0 ? 0.9 : 0.55}
                  />
                  <text
                    x={padL - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fontSize="10"
                    className="fill-[#64748b] dark:fill-[#94a3b8] tabular-nums"
                  >
                    {pVal.toFixed(0)}
                  </text>
                </g>
              );
            })}

            {/* Área preenchida custom color (rgba(0, 87, 157, 0.18)) */}
            {areaD && (
              <path
                d={areaD}
                className="fill-[#00579d]/18 dark:fill-[#38bdf8]/20"
              />
            )}

            {/* Crosshair vertical no ponto em hover */}
            {hoveredPt && (
              <line
                x1={mapX(hoveredPt.load_pct)}
                y1={padT}
                x2={mapX(hoveredPt.load_pct)}
                y2={plotBottom}
                className="stroke-[#00579d] dark:stroke-[#38bdf8]"
                strokeOpacity={0.65}
                strokeWidth="1.2"
                strokeDasharray="4 4"
                pointerEvents="none"
              />
            )}

            {/* Linha principal WEG */}
            <path
              d={pathD}
              fill="none"
              className="stroke-[#00579d] dark:stroke-[#38bdf8]"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Pontos */}
            {curve.map((pt) => {
              const isSelected = pt.load_pct === loadPct;
              const isHover = hoveredPt?.load_pct === pt.load_pct;
              return (
                <g
                  key={pt.load_pct}
                  onClick={() => runStageOffDesign(pt.load_pct)}
                  className="cursor-pointer"
                >
                  {(isSelected || isHover) && (
                    <circle
                      cx={mapX(pt.load_pct)}
                      cy={mapY(pt.P_in_bar)}
                      r={8}
                      className={
                        isSelected
                          ? "fill-[#dc2626]/20 dark:fill-[#f87171]/25"
                          : "fill-[#00579d]/20 dark:fill-[#38bdf8]/25"
                      }
                    />
                  )}
                  <circle
                    cx={mapX(pt.load_pct)}
                    cy={mapY(pt.P_in_bar)}
                    r={isSelected ? 5 : isHover ? 4.5 : 3.5}
                    className={
                      isSelected
                        ? "fill-[#dc2626] dark:fill-[#f87171] stroke-white dark:stroke-[#14181d]"
                        : "fill-[#00579d] dark:fill-[#38bdf8] stroke-white dark:stroke-[#14181d]"
                    }
                    strokeWidth="1.4"
                  />
                  <text
                    x={mapX(pt.load_pct)}
                    y={plotBottom + 16}
                    textAnchor="middle"
                    fontSize="10"
                    className="fill-[#64748b] dark:fill-[#94a3b8] tabular-nums"
                  >
                    {pt.load_pct}%
                  </text>
                </g>
              );
            })}
          </svg>

          {hoveredPt && mousePos && (
            <div
              className="pointer-events-none absolute z-20 rounded-xs border border-border bg-surface/95 shadow-md px-2.5 py-1.5 text-[11px] tabular-nums whitespace-nowrap"
              style={{
                left: mousePos.flipLeft ? mousePos.x - 132 : mousePos.x + 14,
                top: mousePos.y,
              }}
            >
              <div className="font-bold text-primary">Carga {hoveredPt.load_pct}%</div>
              <div className="text-foreground">
                P_in: <strong>{hoveredPt.P_in_bar.toFixed(2)} bar</strong>
              </div>
            </div>
          )}
        </div>
      </div>

      {stageOd && (
        <div className="bg-surface border border-border rounded-[3px] overflow-hidden">
          <div className="px-3 py-1.5 bg-surface-2 border-b border-border flex items-center justify-between text-[11px]">
            <span className="font-bold uppercase tracking-wider">
              Off-Design Estágio a Estágio ({Math.round(stageOd.load_ratio * 100)}% carga)
              {loading && (
                <span className="ml-2 font-normal normal-case text-[10px] text-neutral-muted">
                  Atualizando...
                </span>
              )}
            </span>
            <span className={stageOd.negative_reaction_count > 0 ? "text-red-600 font-semibold" : "text-emerald-600"}>
              Reações negativas na raiz: {stageOd.negative_reaction_count}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] tabular-nums">
              <thead className="bg-[#f8f9fa] dark:bg-[#222830] border-b border-border">
                <tr>
                  <th className="py-1.5 px-2 text-left">Est.</th>
                  <th className="py-1.5 px-2 text-center">Seç.</th>
                  <th className="py-1.5 px-2 text-right">P_in (bar)</th>
                  <th className="py-1.5 px-2 text-right">P_out (bar)</th>
                  <th className="py-1.5 px-2 text-right">H₀ (kJ/kg)</th>
                  <th className="py-1.5 px-2 text-right">u/C₀</th>
                  <th className="py-1.5 px-2 text-right">ρ médio</th>
                  <th className="py-1.5 px-2 text-right">ρ raiz</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {stageOd.stages.map((st) => (
                  <tr key={st.stage_global}>
                    <td className="py-1 px-2 font-semibold">E{st.stage_global}</td>
                    <td className="py-1 px-2 text-center">{st.section}</td>
                    <td className="py-1 px-2 text-right">{st.P_in_bar.toFixed(2)}</td>
                    <td className="py-1 px-2 text-right">{st.P_out_bar.toFixed(2)}</td>
                    <td className="py-1 px-2 text-right">{st.H0_new_kj_kg.toFixed(1)}</td>
                    <td className="py-1 px-2 text-right">{st.u_over_c0_new.toFixed(3)}</td>
                    <td className="py-1 px-2 text-right">{st.rho_new.toFixed(3)}</td>
                    <td
                      className={`py-1 px-2 text-right font-semibold ${
                        st.negative_root_reaction ? "text-red-600" : ""
                      }`}
                    >
                      {st.rho_root_new.toFixed(3)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
