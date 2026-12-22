"use client";

import { useEffect, useState } from "react";

import {
  simulateOffDesignCurve,
  solveOffDesignStages,
  type StodolaPoint,
} from "@/services/turbineApi";
import type { FullTurbineRequest, StageOffDesignResponse } from "@/types/turbine";

interface Props {
  req: FullTurbineRequest;
}

export function OffDesignChart({ req }: Props) {
  const [curve, setCurve] = useState<StodolaPoint[]>([]);
  const [loadPct, setLoadPct] = useState(70);
  const [stageOd, setStageOd] = useState<StageOffDesignResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!req.P_in_pa || !req.m_dot_in_kg_s) {
      setCurve([]);
      setStageOd(null);
      return;
    }
    let active = true;
    simulateOffDesignCurve({
      m_dot_design: req.m_dot_in_kg_s,
      P_in_design: req.P_in_pa,
      P_out_design: req.P_ex_pa,
      P_out_new: req.P_ex_pa,
      T_in_design: req.T_in_k,
      T_in_new: req.T_in_k,
    })
      .then((pts) => {
        if (active) setCurve(pts);
      })
      .catch(() => {});

    setLoading(true);
    solveOffDesignStages({
      design: req,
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

    return () => {
      active = false;
    };
  }, [req, loadPct]);

  function runStageOffDesign(pct: number) {
    setLoadPct(pct);
  }

  const width = 640;
  const height = 210;
  const padL = 50;
  const padR = 20;
  const padT = 16;
  const padB = 34;

  const maxP = Math.max(...curve.map((c) => c.P_in_bar), 1) * 1.1;
  const mapX = (load: number) => padL + ((load - 30) / 70) * (width - padL - padR);
  const mapY = (p: number) => height - padB - (p / maxP) * (height - padT - padB);
  const pathD = curve
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${mapX(pt.load_pct).toFixed(1)} ${mapY(pt.P_in_bar).toFixed(1)}`)
    .join(" ");

  return (
    <div className="space-y-3">
      <div className="bg-white dark:bg-[#1c2127] border border-gray-300 dark:border-[#303842] rounded-[3px] overflow-hidden">
        <div className="px-3 py-1.5 bg-[#f4f6f8] dark:bg-[#222830] border-b border-gray-300 dark:border-[#303842] flex items-center justify-between">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200">
            Lei de Stodola-Flügel — Pressão de Admissão vs. Carga (30%–100%)
          </h3>
          <div className="flex items-center gap-2 text-[11px]">
            <span>Carga parcial:</span>
            <input
              type="range"
              min={30}
              max={100}
              step={5}
              value={loadPct}
              onChange={(e) => runStageOffDesign(Number(e.target.value))}
            />
            <span className="font-bold tabular-nums w-10 text-right">{loadPct}%</span>
          </div>
        </div>

        <div className="p-2">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-48 bg-[#fafbfc] dark:bg-[#14181d] border border-gray-200 dark:border-[#303842] rounded-xs"
          >
            <path d={pathD} fill="none" stroke="#0f4c81" strokeWidth="2.4" />
            {curve.map((pt) => (
              <g key={pt.load_pct}>
                <circle
                  cx={mapX(pt.load_pct)}
                  cy={mapY(pt.P_in_bar)}
                  r={pt.load_pct === loadPct ? 5.5 : 3.5}
                  fill={pt.load_pct === loadPct ? "#dc2626" : "#0f4c81"}
                />
                <text
                  x={mapX(pt.load_pct)}
                  y={height - 10}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#64748b"
                >
                  {pt.load_pct}%
                </text>
              </g>
            ))}
          </svg>
        </div>
      </div>

      {loading && <p className="text-xs text-gray-500">Calculando off-design por estágio...</p>}

      {stageOd && (
        <div className="bg-white dark:bg-[#1c2127] border border-gray-300 dark:border-[#303842] rounded-[3px] overflow-hidden">
          <div className="px-3 py-1.5 bg-[#f4f6f8] dark:bg-[#222830] border-b border-gray-300 dark:border-[#303842] flex items-center justify-between text-[11px]">
            <span className="font-bold uppercase tracking-wider">
              Off-Design Estágio a Estágio ({Math.round(stageOd.load_ratio * 100)}% carga)
            </span>
            <span className={stageOd.negative_reaction_count > 0 ? "text-red-600 font-semibold" : "text-emerald-600"}>
              Reações negativas na raiz: {stageOd.negative_reaction_count}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] tabular-nums">
              <thead className="bg-[#f8f9fa] dark:bg-[#222830] border-b border-gray-200 dark:border-[#303842]">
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
              <tbody className="divide-y divide-gray-200 dark:divide-[#303842]">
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
