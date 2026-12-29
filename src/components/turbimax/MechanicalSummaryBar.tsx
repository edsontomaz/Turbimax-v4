"use client";

import { CalculationHelp } from "./CalculationHelp";

import type { SafetyEvaluation, SafetyStatus } from "@/lib/turbine/materials";
import type { AxialThrustResult, ShaftTorsionResult } from "@/lib/turbine/mechanics";

export interface MechanicalSummaryProps {
  axialThrust?: AxialThrustResult;
  shaftTorsion?: ShaftTorsionResult;
  shaftSafety?: SafetyEvaluation;
  bearingMaxThrustN?: number;
}

const STATUS_STYLES: Record<SafetyStatus, string> = {
  ok: "bg-[#d1fae5] text-[#065f46] border-[#a7f3d0]",
  warning: "bg-[#fef3c7] text-[#92400e] border-[#fde68a]",
  fail: "bg-[#ffe4e6] text-[#9f1239] border-[#fecdd3]",
};

const STATUS_LABEL: Record<SafetyStatus, string> = {
  ok: "OK",
  warning: "Atenção",
  fail: "Crítico",
};

function fmtKn(valueN?: number): string {
  if (valueN === undefined || Number.isNaN(valueN)) return "—";
  return `${(valueN / 1000).toFixed(1)} kN`;
}

export function MechanicalSummaryBar({
  axialThrust,
  shaftTorsion,
  shaftSafety,
  bearingMaxThrustN,
}: MechanicalSummaryProps) {
  if (!axialThrust && !shaftTorsion) return null;

  const thrustStatus: SafetyStatus | undefined = axialThrust?.status;

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {/* Card 1 — Empuxo Axial Líquido (Estágios + Pistões) */}
      {axialThrust && (
        <div className="rounded-[3px] border border-gray-300 dark:border-[#303842] bg-white dark:bg-[#1c2127] p-3 text-xs">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200">
              <CalculationHelp label="Empuxo Axial Líquido (Estágios + Pistões)" text={`Estágios (${fmtKn(axialThrust.stagesAxialThrustN)}) + pistões (${fmtKn(axialThrust.balancePistonForceN)}) = ${fmtKn(axialThrust.netThrustN)}. A utilização é o módulo da carga líquida dividido pela capacidade do mancal, em porcentagem.`} />
            </span>
            {thrustStatus && (
              <span
                className={`rounded-xs border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${STATUS_STYLES[thrustStatus]}`}
              >
                {STATUS_LABEL[thrustStatus]}
                {axialThrust.utilizationPct !== undefined
                  ? ` · ${axialThrust.utilizationPct.toFixed(0)}%`
                  : ""}
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <div className="text-[10px] uppercase text-gray-500 dark:text-gray-400">
                Estágios (Σ Rₐ)
              </div>
              <div className="font-mono font-medium text-gray-900 dark:text-gray-100">
                {fmtKn(axialThrust.stagesAxialThrustN)}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-gray-500 dark:text-gray-400">
                Pistões (AK)
              </div>
              <div className="font-mono font-medium text-gray-900 dark:text-gray-100">
                {fmtKn(axialThrust.balancePistonForceN)}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-gray-500 dark:text-gray-400">
                Líquido mancal
              </div>
              <div className="font-mono font-semibold text-gray-900 dark:text-gray-100">
                {fmtKn(axialThrust.netThrustN)}
              </div>
            </div>
          </div>

          {bearingMaxThrustN &&
            bearingMaxThrustN > 0 &&
            axialThrust.utilizationPct !== undefined && (
              <div className="mt-2">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-[#2a323c]">
                  <div
                    className={`h-full transition-all ${
                      thrustStatus === "ok"
                        ? "bg-[#10b981]"
                        : thrustStatus === "warning"
                          ? "bg-[#f59e0b]"
                          : "bg-[#f43f5e]"
                    }`}
                    style={{ width: `${Math.min(axialThrust.utilizationPct, 100)}%` }}
                  />
                </div>
                <div className="mt-1 text-[10px] text-gray-500 dark:text-gray-400">
                  Capacidade do mancal axial: {fmtKn(bearingMaxThrustN)}
                </div>
              </div>
            )}
        </div>
      )}

      {/* Card 2 — Torção do Eixo */}
      {shaftTorsion && (
        <div className="rounded-[3px] border border-gray-300 dark:border-[#303842] bg-white dark:bg-[#1c2127] p-3 text-xs">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200">
              <CalculationHelp label="Torção do Eixo" text="Torque = potência interna ÷ velocidade angular. A tensão nominal é o torque dividido pelo módulo de resistência polar do eixo. A tensão máxima inclui o fator de concentração Kₜ." />
            </span>
            {shaftSafety && (
              <span
                className={`rounded-xs border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${STATUS_STYLES[shaftSafety.status]}`}
              >
                nₛ = {shaftSafety.safetyFactor.toFixed(2)} · {STATUS_LABEL[shaftSafety.status]}
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <div className="text-[10px] uppercase text-gray-500 dark:text-gray-400">Torque</div>
              <div className="font-mono font-medium text-gray-900 dark:text-gray-100">
                {(shaftTorsion.torqueNm / 1000).toFixed(2)} kN·m
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-gray-500 dark:text-gray-400">
                τ₀ nominal
              </div>
              <div className="font-mono font-medium text-gray-900 dark:text-gray-100">
                {shaftTorsion.nominalShearMPa.toFixed(1)} MPa
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-gray-500 dark:text-gray-400">
                τ máx. (com Kₜ)
              </div>
              <div className="font-mono font-semibold text-gray-900 dark:text-gray-100">
                {shaftTorsion.peakShearMPa.toFixed(1)} MPa
              </div>
            </div>
          </div>

          {shaftSafety && (
            <div className="mt-2 text-[10px] text-gray-500 dark:text-gray-400">
              {shaftSafety.materialId} @ {shaftSafety.tempC.toFixed(0)} °C · limite torcional τ₀,₂
              ≈ {shaftSafety.yieldMPa.toFixed(0)} MPa
            </div>
          )}
        </div>
      )}
    </div>
  );
}
