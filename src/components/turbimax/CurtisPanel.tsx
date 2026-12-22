"use client";

import { useState } from "react";

import { solveCurtisStage } from "@/services/turbineApi";
import type { CurtisStageRequest, CurtisStageResponse } from "@/types/turbine";

import { AlertIcon, PlayIcon } from "./Icons";

const DEFAULT_CURTIS: CurtisStageRequest = {
  P_in_pa: 8.8e6,
  T_in_k: 535 + 273.15,
  P_out_pa: 5.2e6,
  mass_flow_kg_s: 60,
  rpm: 3000,
  d_mean_m: 1.0,
  e_partial: 0.55,
  alpha1_deg: 14,
  beta2_deg: 20,
  alpha1_prime_deg: 22,
  beta2_prime_deg: 30,
};

export function CurtisPanel() {
  const [req, setReq] = useState<CurtisStageRequest>(DEFAULT_CURTIS);
  const [res, setRes] = useState<CurtisStageResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRun() {
    setLoading(true);
    setError(null);
    try {
      setRes(await solveCurtisStage(req));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao calcular Roda Curtis");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="bg-white dark:bg-[#1c2127] border border-gray-300 dark:border-[#303842] rounded-[3px] overflow-hidden">
        <div className="px-3 py-1.5 bg-[#f4f6f8] dark:bg-[#222830] border-b border-gray-300 dark:border-[#303842] flex items-center justify-between">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200">
            Estágio Regulador Roda Curtis (2 Coroas de Velocidade — Eqs. 2.60–2.67)
          </h3>
          <button
            onClick={handleRun}
            disabled={loading}
            className="inline-flex items-center gap-1.5 bg-[#0f4c81] hover:bg-[#145e9e] disabled:opacity-50 text-white font-semibold px-3 py-1 rounded-[3px] text-[11px] cursor-pointer"
          >
            <PlayIcon className="w-3 h-3" />
            {loading ? "Calculando..." : "Calcular Curtis"}
          </button>
        </div>

        <div className="p-3 grid grid-cols-2 md:grid-cols-6 gap-3 text-[11px]">
          <label className="text-gray-700 dark:text-gray-300 font-medium flex flex-col gap-1">
            P_in (bar)
            <input
              type="number"
              value={req.P_in_pa / 1e5}
              onChange={(e) => setReq({ ...req, P_in_pa: Number(e.target.value) * 1e5 })}
              className="bg-white dark:bg-[#14181d] border border-gray-300 dark:border-[#36404d] rounded-[3px] px-2 py-1 text-right tabular-nums text-gray-900 dark:text-gray-100"
            />
          </label>
          <label className="text-gray-700 dark:text-gray-300 font-medium flex flex-col gap-1">
            T_in (°C)
            <input
              type="number"
              value={Number((req.T_in_k - 273.15).toFixed(1))}
              onChange={(e) => setReq({ ...req, T_in_k: Number(e.target.value) + 273.15 })}
              className="bg-white dark:bg-[#14181d] border border-gray-300 dark:border-[#36404d] rounded-[3px] px-2 py-1 text-right tabular-nums text-gray-900 dark:text-gray-100"
            />
          </label>
          <label className="text-gray-700 dark:text-gray-300 font-medium flex flex-col gap-1">
            P_câmara (bar)
            <input
              type="number"
              value={req.P_out_pa / 1e5}
              onChange={(e) => setReq({ ...req, P_out_pa: Number(e.target.value) * 1e5 })}
              className="bg-white dark:bg-[#14181d] border border-gray-300 dark:border-[#36404d] rounded-[3px] px-2 py-1 text-right tabular-nums text-gray-900 dark:text-gray-100"
            />
          </label>
          <label className="text-gray-700 dark:text-gray-300 font-medium flex flex-col gap-1">
            Vazão (kg/s)
            <input
              type="number"
              value={req.mass_flow_kg_s}
              onChange={(e) => setReq({ ...req, mass_flow_kg_s: Number(e.target.value) })}
              className="bg-white dark:bg-[#14181d] border border-gray-300 dark:border-[#36404d] rounded-[3px] px-2 py-1 text-right tabular-nums text-gray-900 dark:text-gray-100"
            />
          </label>
          <label className="text-gray-700 dark:text-gray-300 font-medium flex flex-col gap-1">
            Dm (mm)
            <input
              type="number"
              step={1}
              min={0}
              value={Number((req.d_mean_m * 1000).toFixed(2))}
              onChange={(e) => {
                const v = Number(e.target.value);
                setReq({ ...req, d_mean_m: Number.isFinite(v) ? v / 1000 : 0 });
              }}
              className="bg-white dark:bg-[#14181d] border border-gray-300 dark:border-[#36404d] rounded-[3px] px-2 py-1 text-right tabular-nums text-gray-900 dark:text-gray-100"
            />
          </label>
          <label className="text-gray-700 dark:text-gray-300 font-medium flex flex-col gap-1">
            Parcialidade (e)
            <input
              type="number"
              step="0.05"
              min="0.1"
              max="1"
              value={req.e_partial}
              onChange={(e) => setReq({ ...req, e_partial: Number(e.target.value) })}
              className="bg-white dark:bg-[#14181d] border border-gray-300 dark:border-[#36404d] rounded-[3px] px-2 py-1 text-right tabular-nums text-gray-900 dark:text-gray-100"
            />
          </label>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-red-800 dark:text-red-200 px-3 py-2 rounded-[3px] text-xs font-medium">
          {error}
        </div>
      )}

      {res && (
        <>
          <div className="bg-white dark:bg-[#1c2127] border border-gray-300 dark:border-[#303842] rounded-[3px] grid grid-cols-2 md:grid-cols-5 divide-x divide-gray-200 dark:divide-[#303842]">
            <div className="px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold">
                Potência Curtis
              </div>
              <div className="text-[15px] font-bold tabular-nums text-[#0f4c81] dark:text-blue-400 mt-0.5">
                {(res.power_kw / 1000).toFixed(2)} MW
              </div>
            </div>
            <div className="px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold">
                u / C₀ (Ótimo 0,22–0,25)
              </div>
              <div className="text-[15px] font-bold tabular-nums text-gray-900 dark:text-gray-100 mt-0.5">
                {res.u_over_c0.toFixed(3)}
              </div>
            </div>
            <div className="px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold">
                η_oi / η_palh
              </div>
              <div className="text-[15px] font-bold tabular-nums text-gray-900 dark:text-gray-100 mt-0.5">
                {(res.eta_oi * 100).toFixed(1)}% / {(res.eta_blading * 100).toFixed(1)}%
              </div>
            </div>
            <div className="px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold">
                Trabalho (1ª / 2ª Coroa)
              </div>
              <div className="text-[13px] font-bold tabular-nums text-gray-900 dark:text-gray-100 mt-1">
                {res.Lu_row1_kj_kg.toFixed(1)} / {res.Lu_row2_kj_kg.toFixed(1)} kJ/kg
              </div>
            </div>
            <div className="px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold">
                Alturas l₁ / l₂&apos;
              </div>
              <div className="text-[15px] font-bold tabular-nums text-gray-900 dark:text-gray-100 mt-0.5">
                {res.l1_mm.toFixed(1)} / {res.l2_prime_mm.toFixed(1)} mm
              </div>
            </div>
          </div>

          {res.alerts.length > 0 && (
            <div className="bg-[#fffbeb] dark:bg-[#451a03]/40 border border-[#f59e0b] border-l-4 rounded-[3px] p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-[#92400e] dark:text-[#fcd34d] font-bold text-xs uppercase tracking-wide">
                <AlertIcon className="w-4 h-4 text-[#d97706] dark:text-[#fbbf24]" /> Alertas Roda
                Curtis
              </div>
              <ul className="space-y-0.5 text-[11px] text-[#78350f] dark:text-[#fde68a] tabular-nums">
                {res.alerts.map((a, i) => (
                  <li key={i}>• {a}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
