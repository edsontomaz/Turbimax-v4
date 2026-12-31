import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { computeExhaustLoss } from "../src/lib/turbine/exhaustLoss";
import { evaluateGlandSeals } from "../src/lib/turbine/glandSeals";
import {
  type NozzleGoverningConfig,
  NozzleGoverningSolver,
} from "../src/lib/turbine/nozzleGoverning";
import { TurbineSolver } from "../src/lib/turbine/solver";
import { SteamProperties } from "../src/lib/turbine/steamProps";

interface PresetJson {
  P_in_pa: number;
  T_in_k: number;
  P_ex_pa: number;
  m_dot_in_kg_s: number;
  rpm: number;
  extractions?: { pressure_pa: number; mass_flow_kg_s: number }[];
  sections_geometry: {
    d_mean_m: number[];
    reaction: number[];
    diameter_mode?: "mean" | "collar";
    alpha1_deg?: number[];
    beta2_deg?: number[];
    delta_tip_m?: number[];
    cascade?: unknown[];
  }[];
  e_partial_first_stage?: number;
  P_chamber_pa?: number | null;
  gland_seals?: {
    name: string;
    d_shaft_m: number;
    n_teeth: number;
    radial_clearance_m: number;
    P_high_pa: number;
    P_low_pa: number;
  }[];
}

function main() {
  const presetsDir = path.resolve(process.cwd(), "presets");
  const files = readdirSync(presetsDir)
    .filter((f) => f.endsWith(".tmx.json"))
    .sort();

  console.log("\n=== SteamSize — Relatório de Calibração (Fase 6) ===\n");
  console.log(
    [
      "Preset".padEnd(20),
      "Potência (MW)".padStart(14),
      "P_câm calc/ref (bar)".padStart(22),
      "T_esc (°C)".padStart(11),
      "Perda Esc (kW)".padStart(15),
      "Gland (kg/s)".padStart(13),
      "Err Bal (%)".padStart(12),
      "Status".padStart(10),
    ].join(" | ")
  );
  console.log("-".repeat(138));

  for (const file of files) {
    const raw: PresetJson = JSON.parse(readFileSync(path.join(presetsDir, file), "utf-8"));
    const res = TurbineSolver.solve_full_turbine({
      P_in: raw.P_in_pa,
      T_in: raw.T_in_k,
      P_ex: raw.P_ex_pa,
      m_dot_in: raw.m_dot_in_kg_s,
      extractions: (raw.extractions ?? []).map((e) => ({
        pressure: e.pressure_pa,
        mass_flow: e.mass_flow_kg_s,
      })),
      rpm: raw.rpm,
      section_diameters: raw.sections_geometry.map((s) => s.d_mean_m),
      section_reactions: raw.sections_geometry.map((s) => s.reaction),
      section_diameter_modes: raw.sections_geometry.map((s) => s.diameter_mode ?? "mean"),
      section_alpha1_deg: raw.sections_geometry.map((s) => s.alpha1_deg ?? null),
      section_beta2_deg: raw.sections_geometry.map((s) => s.beta2_deg ?? null),
      section_delta_tip_m: raw.sections_geometry.map((s) => s.delta_tip_m ?? null),
      section_cascade: raw.sections_geometry.map((s) => (s.cascade as never) ?? null),
      e_partial_first_stage: raw.e_partial_first_stage ?? 1.0,
      P_chamber_pa: raw.P_chamber_pa ?? null,
    });

    const pChamCalcBar = res.sections_channel[0].stages[0].outlet_state.P / 1e5;
    const pChamRefBar = raw.P_chamber_pa ? raw.P_chamber_pa / 1e5 : null;
    const pChamStr =
      pChamRefBar !== null
        ? `${pChamCalcBar.toFixed(2)} / ${pChamRefBar.toFixed(2)}`
        : `${pChamCalcBar.toFixed(2)} / —`;

    const lastSec = res.sections_channel[res.sections_channel.length - 1];
    const lastStage = lastSec.stages[lastSec.stages.length - 1];
    const tExC = lastStage.outlet_state.T - 273.15;
    const c2a = lastStage.c2 * Math.sin((lastStage.alpha2_deg * Math.PI) / 180);
    const mLast = res.macro_balance.sections[res.macro_balance.sections.length - 1].mass_flow;
    const exhaust = computeExhaustLoss({
      c2zMs: c2a,
      massFlowKgS: mLast,
      outletEnthalpyJkg: lastStage.outlet_state.h,
    });
    const inletRef = SteamProperties.from_pt(raw.P_in_pa, raw.T_in_k);
    const gland = raw.gland_seals?.length
      ? evaluateGlandSeals(raw.gland_seals, inletRef)
      : null;

    const maxErrPct = Math.max(
      ...res.sections_channel.map((c) => c.energy_balance_error_pct)
    );
    const pChamErrPct =
      pChamRefBar !== null ? (Math.abs(pChamCalcBar - pChamRefBar) / pChamRefBar) * 100 : 0;
    const ok = maxErrPct < 0.1 && pChamErrPct < 10.0;

    console.log(
      [
        file.padEnd(20),
        res.total_power_mw.toFixed(3).padStart(14),
        pChamStr.padStart(22),
        tExC.toFixed(1).padStart(11),
        exhaust.exhaustLossKw.toFixed(1).padStart(15),
        (gland ? gland.externalLossKgS.toFixed(4) : "—").padStart(13),
        maxErrPct.toFixed(4).padStart(12),
        (ok ? "OK" : "REVISAR").padStart(10),
      ].join(" | ")
    );
  }

  console.log("");

  // --- Tabela TM 35000A (LP-1 a LP-14) ---
  const tmCfg: NozzleGoverningConfig = {
    P_in_design_pa: 42.68e5,
    T_in_design_k: 450.0 + 273.15,
    P_chamber_design_pa: 22.58e5,
    P_ex_design_pa: 2.5e5,
    m_dot_design_kg_s: 188.611 / 3.6,
    valves: [
      { name: "V1", max_flow_kg_s: 67.0 / 3.6, n_nozzles: 26 },
      { name: "V2", max_flow_kg_s: 65.0 / 3.6, n_nozzles: 25 },
      { name: "V3", max_flow_kg_s: 28.0 / 3.6, n_nozzles: 10 },
      { name: "V4", max_flow_kg_s: 28.611 / 3.6, n_nozzles: 12 },
    ],
    d_mean_reg_m: 0.6725,
    rpm: 6000,
    valve_dp_rel_full_open: 0.02,
    eta_reg_design: 0.755,
    eta_downstream_design: 0.892,
    downstream_low_load_knee: 0.24,
    downstream_low_load_min_factor: 0.20,
    downstream_low_load_exponent: 1.35,
    power_train: {
      bearing_loss_kw: 109.0,
      auxiliary_loss_kw: 0.0,
      gearbox_efficiency: 0.987511888,
      generator_efficiency: 0.957,
      safety_margin_pct: 2.05,
      shaft_limit_kw: 48114.0,
    },
  };

  const tpcPoints = [
    ["LP-1",  188.61, 42.68, 450.0, 143.5, 30158, "rel", 0.05],
    ["LP-2",  180.00, 42.68, 450.0, 147.1, 28406, "rel", 0.06],
    ["LP-3",  160.00, 42.68, 450.0, 149.2, 25052, "rel", 0.07],
    ["LP-4",  140.00, 42.68, 450.0, 155.7, 21390, "rel", 0.08],
    ["LP-5",  120.00, 42.68, 450.0, 166.6, 17575, "rel", 0.10],
    ["LP-6",  100.00, 42.68, 450.0, 181.8, 13777, "rel", 0.12],
    ["LP-7",  107.60, 21.59, 312.0, 127.4, 10991, "rel", 0.10],
    ["LP-8",  185.90, 42.68, 460.0, 150.7, 30143, "rel", 0.05],
    ["LP-9",  132.00, 42.68, 450.0, 157.5, 20030, "rel", 0.08],
    ["LP-10",  67.00, 42.68, 450.0, 206.6, 8283,  "rel", 0.15],
    ["LP-11",  37.00, 21.59, 312.0, 171.1, 2452,  "abs", 600.0],
    ["LP-12",  49.00, 42.68, 450.0, 237.2, 5219,  "rel", 0.18],
    ["LP-13",  17.10, 42.68, 450.0, 341.8, 813,   "abs", 400.0],
    ["LP-14",  16.85, 42.68, 460.0, 352.0, 812,   "abs", 400.0],
  ] as const;

  console.log("=== TM 35000A — Validação de Campo TPC (LP-1 a LP-14) ===\n");
  console.log(
    [
      "ID".padEnd(6),
      "Vazão (t/h)".padStart(11),
      "P_int Calc / Ref (kW)".padStart(23),
      "Err P".padStart(10),
      "T_esc Calc / Ref (°C)".padStart(23),
      "ΔT (°C)".padStart(9),
      "Status".padStart(8),
    ].join(" | ")
  );
  console.log("-".repeat(108));

  for (const [id, flowTH, pInBara, tInC, tExRef, pIntRef, tolMode, tolVal] of tpcPoints) {
    const pt = NozzleGoverningSolver.solve_point(
      tmCfg,
      flowTH / 3.6,
      pInBara * 1e5,
      tInC + 273.15,
      tmCfg.P_ex_design_pa
    );
    const dP = pt.power_internal_kw - pIntRef;
    const errPct = (dP / Math.max(pIntRef, 1)) * 100;
    const dT = pt.T_exhaust_c - tExRef;
    const pOk = tolMode === "rel" ? Math.abs(dP) / Math.max(pIntRef, 1) <= tolVal : Math.abs(dP) <= tolVal;
    const tOk = Math.abs(dT) <= 25.0;
    const status = pOk && tOk ? "OK" : "DIVERGE";

    console.log(
      [
        id.padEnd(6),
        flowTH.toFixed(2).padStart(11),
        `${pt.power_internal_kw.toFixed(0)} / ${pIntRef}`.padStart(23),
        (tolMode === "rel" ? `${errPct >= 0 ? "+" : ""}${errPct.toFixed(1)}%` : `${dP >= 0 ? "+" : ""}${dP.toFixed(0)} kW`).padStart(10),
        `${pt.T_exhaust_c.toFixed(1)} / ${tExRef.toFixed(1)}`.padStart(23),
        `${dT >= 0 ? "+" : ""}${dT.toFixed(1)}`.padStart(9),
        status.padStart(8),
      ].join(" | ")
    );
  }
  console.log("");
}

main();
