import type { FullTurbineRequest, StageSummaryOut, ValveResults } from "@/types/turbine";
import { valveTargetTH } from "./cycleSync";

type FlowRow = { flow_t_h: number };
export type { ValveResults };
const finite = (v?: number | null) => typeof v === "number" && Number.isFinite(v) ? v : null;

export function flowBalance(rows: readonly FlowRow[], targetTotalFlowTH?: number) {
  if (!targetTotalFlowTH || !Number.isFinite(targetTotalFlowTH) || targetTotalFlowTH <= 0 ||
      !rows.length || rows.some(v => !Number.isFinite(v.flow_t_h) || v.flow_t_h < 0)) return null;
  const sumValveFlowTH = rows.reduce((sum, v) => sum + v.flow_t_h, 0);
  const deltaFlowTH = Number((sumValveFlowTH - targetTotalFlowTH).toFixed(10));
  const deficitPct = -deltaFlowTH * 100 / targetTotalFlowTH;
  return {
    targetTotalFlowTH, sumValveFlowTH, deltaFlowTH, deficitPct,
    outsideTolerance: Math.abs(deficitPct) > 2 + 1e-10,
    missingFlowTH: Math.max(0, -deltaFlowTH),
    oversized: deficitPct < -10 - 1e-10,
  };
}

function valve(req: FullTurbineRequest, group: "hp" | "lp", results?: ValveResults) {
  const rows = req.valveSizingState?.[group]?.valves;
  if (!rows?.length || (group === "lp" && !req.extractions.length)) return null;
  const balance = flowBalance(rows, valveTargetTH(req, group === "hp" ? "HP" : "LP"));
  if (!balance) return null;
  const dp = finite(results?.[group]?.weighted_dp_rel);
  return {
    count: rows.length, installed: balance.sumValveFlowTH, target: balance.targetTotalFlowTH,
    delta: balance.deltaFlowTH, deltaPct: -balance.deficitPct,
    dpPct: dp == null ? null : finite(dp * 100),
    velocity: finite(results?.[group]?.max_velocity_m_s),
    status: !balance.outsideTolerance ? "OK" : balance.deficitPct > 0 ? "Déficit" : "Excesso",
  };
}

export function computeValveComparison(base: FullTurbineRequest, current: FullTurbineRequest,
  baseResults?: ValveResults, currentResults?: ValveResults) {
  return (["hp", "lp"] as const).map(group => {
    const before = valve(base, group, baseResults);
    const after = valve(current, group, currentResults);
    const pressureAlert = before?.dpPct != null && after?.dpPct != null &&
      after.dpPct - before.dpPct >= 1 - 1e-10;
    return {group: group === "hp" ? "AP" : "BP", before, after, pressureAlert,
      deficitAlert: after?.status === "Déficit"};
  });
}

function life(stage?: StageSummaryOut) {
  const b = stage?.bladeStress;
  const temp = finite(b?.safety?.tempC ?? stage?.T_out_c);
  const hot = temp != null && temp >= 350;
  const factor = finite(b?.fatigue?.goodmanSafetyFactor);
  return {
    temp, stress: finite(b?.combinedStressMPa), safety: finite(b?.safety?.safetyFactor),
    creepLifeHours: hot ? finite(b?.creep?.ruptureHours) : null,
    larsonMillerP: hot ? finite(b?.creep?.larsonMillerP) : null,
    governingMode: b?.governingMode ?? null,
    goodmanRatio: factor != null && factor > 0 ? finite(1 / factor) : null,
    hcfStatus: b?.fatigue?.status ?? null, stressStatus: b?.safety?.status ?? b?.creep?.status ?? null,
  };
}

export function computeLifeComparison(base: StageSummaryOut[], current: StageSummaryOut[]) {
  const left = new Map(base.map(s => [s.stage_global, s]));
  const right = new Map(current.map(s => [s.stage_global, s]));
  const severity = {ok: 0, warning: 1, fail: 2};
  return Array.from(new Set([...left.keys(), ...right.keys()])).sort((a,b) => a-b).map(stage => {
    const before = life(left.get(stage));
    const after = life(right.get(stage));
    const stressDeltaPct = before.stress && after.stress != null
      ? finite(100 * (after.stress - before.stress) / before.stress) : null;
    const lifeAlert = before.creepLifeHours != null && before.creepLifeHours > 0 &&
      after.creepLifeHours != null && after.creepLifeHours <= before.creepLifeHours * 0.8;
    const statusAlert = (["stressStatus", "hcfStatus"] as const).some(key => {
      const a = before[key], b = after[key];
      return b != null && severity[b] > (a == null ? 0 : severity[a]);
    });
    return {stage, before, after, stressDeltaPct, lifeAlert, statusAlert};
  });
}
