"use client";

import { CalculationHelp } from "./CalculationHelp";

import type { SafetyEvaluation, SafetyStatus } from "@/lib/turbine/materials";
import {
  computeAxialThrustSuggestion,
  computeShaftTorsionSuggestion,
  type AxialThrustResult,
  type ShaftTorsionResult,
} from "@/lib/turbine/mechanics";

export interface MechanicalSummaryProps {
  axialThrust?: AxialThrustResult;
  shaftTorsion?: ShaftTorsionResult;
  shaftSafety?: SafetyEvaluation;
  bearingMaxThrustN?: number;
}

const STATUS_STYLES: Record<SafetyStatus, string> = {
  ok: "bg-[#def7ec] text-[#03543f] border-transparent dark:bg-[#22C55E26] dark:text-[#4ade80] rounded-full px-2.5",
  warning: "bg-[#fef3c7] text-[#92400e] border-transparent dark:bg-[#f59e0b26] dark:text-[#fbbf24] rounded-full px-2.5",
  fail: "bg-[#fee2e2] text-[#991b1b] border-transparent dark:bg-[#EF444426] dark:text-[#f87171] rounded-full px-2.5",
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
        <div className="rounded-[3px] border border-border bg-surface p-3 text-xs">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-foreground">
              <CalculationHelp label="Empuxo Axial Líquido (Estágios + Pistões)" text={`Estágios (${fmtKn(axialThrust.stagesAxialThrustN)}) + pistões (${fmtKn(axialThrust.balancePistonForceN)}) = ${fmtKn(axialThrust.netThrustN)}. A utilização é o módulo da carga líquida dividido pela capacidade do mancal, em porcentagem.`} />
            </span>
            {thrustStatus && (
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${STATUS_STYLES[thrustStatus]}`}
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
              <div className="text-[10px] uppercase text-neutral-muted">
                Estágios (Σ Rₐ)
              </div>
              <div className="font-mono font-medium text-foreground">
                {fmtKn(axialThrust.stagesAxialThrustN)}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-neutral-muted">
                Pistões (AK)
              </div>
              <div className="font-mono font-medium text-foreground">
                {fmtKn(axialThrust.balancePistonForceN)}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-neutral-muted">
                Líquido mancal
              </div>
              <div className="font-mono font-semibold text-foreground">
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
                <div className="mt-1 text-[10px] text-neutral-muted">
                  Capacidade do mancal axial: {fmtKn(bearingMaxThrustN)}
                </div>
              </div>
            )}

          {thrustStatus &&
            thrustStatus !== "ok" &&
            bearingMaxThrustN != null &&
            bearingMaxThrustN > 0 &&
            (() => {
              const sug = computeAxialThrustSuggestion({
                netThrustKN: axialThrust.netThrustN / 1000,
                thrustCapacityKN: bearingMaxThrustN / 1000,
              });
              if (!sug) return null;
              return (
                <div className="mt-2 rounded-xs border border-[#f59e0b]/40 bg-[#fffbeb] dark:bg-[#451a03]/30 px-2.5 py-1.5 text-[11px] text-[#92400e] dark:text-[#fcd34d]">
                  {sug.message}
                </div>
              );
            })()}
        </div>
      )}

      {/* Card 2 — Torção do Eixo */}
      {shaftTorsion && (
        <div className="rounded-[3px] border border-border bg-surface p-3 text-xs">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-foreground">
              <CalculationHelp label="Torção do Eixo" text="Torque = potência interna ÷ velocidade angular. A tensão nominal é o torque dividido pelo módulo de resistência polar do eixo. A tensão máxima inclui o fator de concentração Kₜ." />
            </span>
            {shaftSafety && (
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${STATUS_STYLES[shaftSafety.status]}`}
              >
                nₛ = {shaftSafety.safetyFactor.toFixed(2)} · {STATUS_LABEL[shaftSafety.status]}
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <div className="text-[10px] uppercase text-neutral-muted">Torque</div>
              <div className="font-mono font-medium text-foreground">
                {(shaftTorsion.torqueNm / 1000).toFixed(2)} kN·m
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-neutral-muted">
                τ₀ nominal
              </div>
              <div className="font-mono font-medium text-foreground">
                {shaftTorsion.nominalShearMPa.toFixed(1)} MPa
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-neutral-muted">
                τ máx. (com Kₜ)
              </div>
              <div className="font-mono font-semibold text-foreground">
                {shaftTorsion.peakShearMPa.toFixed(1)} MPa
              </div>
            </div>
          </div>

          {shaftSafety && (
            <div className="mt-2 text-[10px] text-neutral-muted">
              {shaftSafety.materialId} @ {shaftSafety.tempC.toFixed(0)} °C · limite torcional τ₀,₂
              ≈ {shaftSafety.yieldMPa.toFixed(0)} MPa
            </div>
          )}

          {shaftSafety &&
            shaftSafety.status !== "ok" &&
            (() => {
              const sug = computeShaftTorsionSuggestion({
                safetyFactor: shaftSafety.safetyFactor,
              });
              if (!sug) return null;
              return (
                <div className="mt-2 rounded-xs border border-[#f59e0b]/40 bg-[#fffbeb] dark:bg-[#451a03]/30 px-2.5 py-1.5 text-[11px] text-[#92400e] dark:text-[#fcd34d]">
                  {sug.message}
                </div>
              );
            })()}
        </div>
      )}
    </div>
  );
}
