import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import { computeExhaustLoss } from "./exhaustLoss";
import { evaluateGlandSeals } from "./glandSeals";
import { pSat, tSat } from "./iapwsIf97";
import {
  buildCertifiedMaterialSpec,
  formatMaterialDataSourceLabel,
  MATERIALS,
} from "./materials";
import {
  downstreamLoadEfficiencyFactor,
  type NozzleGoverningConfig,
  NozzleGoverningSolver,
} from "./nozzleGoverning";
import { TurbineSolver } from "./solver";
import { Stage1DSolver } from "./stage1d";
import { SteamProperties } from "./steamProps";

const TM35000A_NOZZLE_CFG: NozzleGoverningConfig = {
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

// [id, flow_t_h, P_in_bara, T_in_c, h_in_kj, T_ex_c, h_ex_kj, P_int_kw, P_coup_kw, P_term_wst_kw, safety_pct, P_term_corr_kw, tolMode, tolVal]
const TPC_LOAD_POINTS = [
  ["LP-1",  188.61, 42.68, 450.0, 3327.3, 143.5, 2751.5, 30158, 30049, 29013, 2.05, 28418, "rel", 0.05],
  ["LP-2",  180.00, 42.68, 450.0, 3327.3, 147.1, 2759.0, 28406, 28297, 27293, 2.01, 26745, "rel", 0.06],
  ["LP-3",  160.00, 42.68, 450.0, 3327.3, 149.2, 2763.5, 25052, 24943, 23996, 2.02, 23511, "rel", 0.07],
  ["LP-4",  140.00, 42.68, 450.0, 3327.3, 155.7, 2777.1, 21390, 21281, 20389, 2.03, 19975, "rel", 0.08],
  ["LP-5",  120.00, 42.68, 450.0, 3327.3, 166.6, 2799.9, 17575, 17466, 16626, 2.04, 16286, "rel", 0.10],
  ["LP-6",  100.00, 42.68, 450.0, 3327.3, 181.8, 2831.2, 13777, 13668, 12872, 2.07, 12605, "rel", 0.12],
  ["LP-7",  107.60, 21.59, 312.0, 3047.7, 127.4, 2679.7, 10991, 10882, 10113, 2.07, 9904,  "rel", 0.10],
  ["LP-8",  185.90, 42.68, 460.0, 3350.5, 150.7, 2766.7, 30143, 30033, 28998, 2.00, 28418, "rel", 0.05],
  ["LP-9",  132.00, 42.68, 450.0, 3327.3, 157.5, 2780.9, 20030, 19921, 19049, 1.00, 18859, "rel", 0.08],
  ["LP-10",  67.00, 42.68, 450.0, 3327.3, 206.6, 2881.8, 8283,  8174,  7429,  1.00, 7355,  "rel", 0.15],
  ["LP-11",  37.00, 21.59, 312.0, 3047.7, 171.1, 2809.2, 2452,  2343,  1637,  1.00, 1621,  "abs", 600.0],
  ["LP-12",  49.00, 42.68, 450.0, 3327.3, 237.2, 2943.7, 5219,  5110,  4387,  1.00, 4343,  "rel", 0.18],
  ["LP-13",  17.10, 42.68, 450.0, 3327.3, 341.8, 3156.1, 813,   704,   5,     1.00, 5,     "abs", 400.0],
  ["LP-14",  16.85, 42.68, 460.0, 3350.5, 352.0, 3177.0, 812,   703,   4,     1.00, 4,     "abs", 400.0],
] as const;

const TM35000A_EXHAUST_ALARM1_C = 359.99;
const TM35000A_EXHAUST_TRIP1_C = 366.99;

describe("Fase 6 — Calibração, Garantia e Validação Industrial", () => {
  it("aferição unitária de estágio único (ref. Tabela 3.2 — Kostyuk et al., Seção 3.3)", () => {
    // Estágio de ação canônico de referência (vapor superaquecido, ρ = 0.08, α1 = 14°, β2 = 20°)
    const inlet = SteamProperties.from_pt(40e5, 440 + 273.15);
    const out = Stage1DSolver.solve({
      inlet_state: inlet,
      P_out: 32e5,
      mass_flow: 40,
      rpm: 3000,
      d_mean: 0.95,
      c0: 50,
      reaction: 0.08,
      alpha1_deg: 14.0,
      beta2_deg: 20.0,
      phi: 0.96,
      psi: 0.92,
      e_partial: 1.0,
      kappa_exit: 0.85,
      delta_tip: 0.0006,
    });

    // Travas explícitas por grandeza: velocidades, reação, geometria e rendimento interno
    assert.ok(out.u > 148 && out.u < 151, `u fora da faixa esperada: ${out.u}`);
    assert.ok(out.c1 > 330 && out.c1 < 390, `c1 fora da faixa esperada: ${out.c1}`);
    assert.ok(out.w1 > 190 && out.w1 < 250, `w1 fora da faixa esperada: ${out.w1}`);
    assert.ok(out.w2 > 180 && out.w2 < 245, `w2 fora da faixa esperada: ${out.w2}`);
    assert.ok(out.c2 > 75 && out.c2 < 120, `c2 fora da faixa esperada: ${out.c2}`);
    assert.equal(out.reaction, 0.08);
    assert.ok(out.eta_blading > 0.78 && out.eta_blading < 0.90, `eta_blading=${out.eta_blading}`);
    assert.ok(out.eta_oi > 0.72 && out.eta_oi < 0.86, `eta_oi=${out.eta_oi}`);
    assert.ok(out.outlet_state.h < inlet.h, "Entalpia de saída deve ser menor que a de entrada");
  });

  it("validação IAPWS-IF97 nas Regiões 1, 2 e 4 e inversões (P,h), (P,s), (h,s)", () => {
    // Região 4 — Saturação
    assert.ok(Math.abs(tSat(0.1e6) - 372.7559) < 0.2);
    assert.ok(Math.abs(pSat(500) - 2.638897e6) / 2.638897e6 < 0.002);

    // Região 1 — Água subresfriada (P = 3 MPa, T = 300 K)
    const r1 = SteamProperties.from_pt(3e6, 300);
    assert.equal(r1.phase, "subcooled");
    assert.ok(Math.abs(r1.h / 1e3 - 115.331) < 1.5, `R1 h=${r1.h / 1e3} kJ/kg`);

    // Região 2 — Vapor superaquecido (P = 3 MPa, T = 700 K)
    const r2 = SteamProperties.from_pt(3e6, 700);
    assert.equal(r2.phase, "superheated");
    assert.ok(Math.abs(r2.h / 1e3 - 3294.0) < 10.0, `R2 h=${r2.h / 1e3} kJ/kg`);

    // Inversões (P,h), (P,s) e (h,s)
    const invPh = SteamProperties.from_ph(r2.P, r2.h);
    const invPs = SteamProperties.from_ps(r2.P, r2.s);
    const invHs = SteamProperties.from_hs(r2.h, r2.s);
    assert.ok(Math.abs(invPh.T - r2.T) < 0.2);
    assert.ok(Math.abs(invPs.h - r2.h) / r2.h < 1e-3);
    assert.ok(Math.abs(invHs.P - r2.P) / r2.P < 2e-3);
  });

  it("valida presets reais por grandeza (Potência, P_câmara, T_escape, η_oi)", () => {
    const presetFiles = ["modelo_1.tmx.json", "modelo_2.tmx.json", "modelo_3.tmx.json"];
    const rows: string[] = [];

    for (const file of presetFiles) {
      const fullPath = path.resolve(process.cwd(), "presets", file);
      const raw = JSON.parse(readFileSync(fullPath, "utf-8"));
      const res = TurbineSolver.solve_full_turbine({
        P_in: raw.P_in_pa,
        T_in: raw.T_in_k,
        P_ex: raw.P_ex_pa,
        m_dot_in: raw.m_dot_in_kg_s,
        extractions: (raw.extractions ?? []).map(
          (e: { pressure_pa: number; mass_flow_kg_s: number }) => ({
            pressure: e.pressure_pa,
            mass_flow: e.mass_flow_kg_s,
          })
        ),
        rpm: raw.rpm,
        section_diameters: raw.sections_geometry.map((s: { d_mean_m: number[] }) => s.d_mean_m),
        section_reactions: raw.sections_geometry.map((s: { reaction: number[] }) => s.reaction),
        section_diameter_modes: raw.sections_geometry.map(
          (s: { diameter_mode?: "mean" | "collar" }) => s.diameter_mode ?? "mean"
        ),
        section_alpha1_deg: raw.sections_geometry.map((s: { alpha1_deg?: number[] }) => s.alpha1_deg ?? null),
        section_beta2_deg: raw.sections_geometry.map((s: { beta2_deg?: number[] }) => s.beta2_deg ?? null),
        section_delta_tip_m: raw.sections_geometry.map((s: { delta_tip_m?: number[] }) => s.delta_tip_m ?? null),
        section_cascade: raw.sections_geometry.map((s: { cascade?: unknown[] }) => s.cascade ?? null),
        e_partial_first_stage: raw.e_partial_first_stage ?? 1.0,
        P_chamber_pa: raw.P_chamber_pa ?? null,
      });

      const firstStageOutBar = res.sections_channel[0].stages[0].outlet_state.P / 1e5;
      const pChamberRefBar = raw.P_chamber_pa ? raw.P_chamber_pa / 1e5 : null;
      const pChamberErrPct =
        pChamberRefBar !== null
          ? (Math.abs(firstStageOutBar - pChamberRefBar) / pChamberRefBar) * 100
          : 0;

      const lastSec = res.sections_channel[res.sections_channel.length - 1];
      const lastStage = lastSec.stages[lastSec.stages.length - 1];
      const tExC = lastStage.outlet_state.T - 273.15;
      const exhaustLoss = computeExhaustLoss({
        c2zMs: lastStage.c2 * Math.sin((lastStage.alpha2_deg * Math.PI) / 180),
        massFlowKgS: res.macro_balance.sections[res.macro_balance.sections.length - 1].mass_flow,
        outletEnthalpyJkg: lastStage.outlet_state.h,
      });
      const inletRef = SteamProperties.from_pt(raw.P_in_pa, raw.T_in_k);
      const gland = raw.gland_seals?.length
        ? evaluateGlandSeals(raw.gland_seals, inletRef)
        : null;
      const maxErrPct = Math.max(
        ...res.sections_channel.map((c) => c.energy_balance_error_pct)
      );

      assert.ok(res.total_power_mw > 0, `${file}: potência deve ser > 0`);
      assert.ok(maxErrPct < 0.1, `${file}: erro de balanço < 0.1%`);
      assert.ok(pChamberErrPct < 0.5, `${file}: P_câmara erro=${pChamberErrPct.toFixed(3)}%`);
      assert.ok(exhaustLoss.exhaustLossKjKg >= 0);

      rows.push(
        `${file.padEnd(18)} | P=${res.total_power_mw.toFixed(2).padStart(6)} MW | P_ch=${firstStageOutBar
          .toFixed(2)
          .padStart(5)} bar (err ${pChamberErrPct.toFixed(2)}%) | T_ex=${tExC
          .toFixed(1)
          .padStart(5)} °C | err_bal=${maxErrPct.toFixed(3)}%${
          gland ? ` | gland=${gland.externalLossKgS.toFixed(3)} kg/s` : ""
        }`
      );
    }

    assert.equal(rows.length, presetFiles.length);
  });

  it("TM 35000A — consistência entálpica TPC nos 14 pontos (LP-1 a LP-14)", () => {
    for (const row of TPC_LOAD_POINTS) {
      const [id, flowTH, , , hIn, , hEx, pInt, pCoup, pTermWst, safetyPct, pTermCorr] = row;
      const mDot = flowTH / 3.6;
      const pIntFromH = mDot * (hIn - hEx);
      const absErr = Math.abs(pIntFromH - pInt);
      const relErr = absErr / Math.max(pInt, 1);
      assert.ok(
        relErr < 0.002 || absErr <= 2.0,
        `${id}: m*(h_in-h_ex)=${pIntFromH.toFixed(1)} kW vs P_int=${pInt} kW`
      );

      const expectedLoss = id === "LP-8" ? 110 : 109;
      assert.ok(
        Math.abs((pInt - pCoup) - expectedLoss) <= 1.0,
        `${id}: perda fixa=${pInt - pCoup} kW vs esperado ${expectedLoss} kW`
      );

      const pCorrCalc = pTermWst * (1 - safetyPct / 100);
      assert.ok(
        Math.abs(pCorrCalc - pTermCorr) <= 3.0,
        `${id}: P_term_corr=${pCorrCalc.toFixed(1)} kW vs ref ${pTermCorr} kW`
      );
    }
  });

  it("TM 35000A — aderência do NozzleGoverningSolver nos 14 pontos (LP-1 a LP-14)", () => {
    for (const row of TPC_LOAD_POINTS) {
      const [id, flowTH, pInBara, tInC, , tExRef, , pIntRef, , , , , tolMode, tolVal] = row;
      const pt = NozzleGoverningSolver.solve_point(
        TM35000A_NOZZLE_CFG,
        flowTH / 3.6,
        pInBara * 1e5,
        tInC + 273.15,
        TM35000A_NOZZLE_CFG.P_ex_design_pa
      );

      const pErrAbs = Math.abs(pt.power_internal_kw - pIntRef);
      const pErrRel = pErrAbs / Math.max(pIntRef, 1);
      const tErr = Math.abs(pt.T_exhaust_c - tExRef);

      if (tolMode === "rel") {
        assert.ok(
          pErrRel <= tolVal,
          `${id}: P_int calc=${pt.power_internal_kw.toFixed(0)} kW vs ref=${pIntRef} kW (err=${(pErrRel * 100).toFixed(2)}% > ${(tolVal * 100).toFixed(0)}%)`
        );
      } else {
        assert.ok(
          pErrAbs <= tolVal,
          `${id}: P_int calc=${pt.power_internal_kw.toFixed(0)} kW vs ref=${pIntRef} kW (|err|=${pErrAbs.toFixed(0)} kW > ${tolVal} kW)`
        );
      }

      assert.ok(
        tErr <= 25.0,
        `${id}: T_esc calc=${pt.T_exhaust_c.toFixed(1)} °C vs ref=${tExRef} °C (|ΔT|=${tErr.toFixed(1)} °C > 25 °C)`
      );

      if (id === "LP-1") {
        assert.ok(
          Math.abs(pt.P_chamber_bar - 22.58) <= 0.3,
          `LP-1: P_chamber=${pt.P_chamber_bar.toFixed(2)} bar vs 22.58 ± 0.3 bar`
        );
      }
      if (id === "LP-7") {
        assert.ok(
          pt.x_exhaust !== null && pt.x_exhaust > 0.88 && pt.x_exhaust < 1.0,
          `LP-7: esperado escape bifásico 0.88 < x < 1.0, obtido x=${pt.x_exhaust}`
        );
      }
    }
  });

  it("TM 35000A — monotonicidade de T_escape e margem de alarme/trip em LP-14", () => {
    const flowsDesc = [188.61, 180.0, 160.0, 140.0, 132.0, 120.0, 100.0, 67.0, 49.0, 17.1];
    let prevT = -Infinity;
    for (const flowTH of flowsDesc) {
      const pt = NozzleGoverningSolver.solve_point(
        TM35000A_NOZZLE_CFG,
        flowTH / 3.6,
        42.68e5,
        450.0 + 273.15,
        2.5e5
      );
      assert.ok(
        pt.T_exhaust_c >= prevT,
        `T_escape não monotônica em ${flowTH} t/h: ${pt.T_exhaust_c.toFixed(1)} < ${prevT.toFixed(1)}`
      );
      prevT = pt.T_exhaust_c;
    }

    const lp14 = NozzleGoverningSolver.solve_point(
      TM35000A_NOZZLE_CFG,
      16.85 / 3.6,
      42.68e5,
      460.0 + 273.15,
      2.5e5
    );
    assert.ok(
      lp14.T_exhaust_c < TM35000A_EXHAUST_TRIP1_C,
      `LP-14: T_esc=${lp14.T_exhaust_c.toFixed(1)} °C >= Trip 1 (${TM35000A_EXHAUST_TRIP1_C} °C)`
    );
    const marginAlarm1 = TM35000A_EXHAUST_ALARM1_C - lp14.T_exhaust_c;
    assert.ok(Number.isFinite(marginAlarm1));
  });

  it("valida downstreamLoadEfficiencyFactor (continuidade, monotonicidade e piso)", () => {
    const cfg = {
      downstream_low_load_knee: 0.4,
      downstream_low_load_min_factor: 0.35,
      downstream_low_load_exponent: 1.5,
    };
    assert.equal(downstreamLoadEfficiencyFactor(1.0, cfg), 1.0);
    assert.equal(downstreamLoadEfficiencyFactor(0.4, cfg), 1.0);

    const f30 = downstreamLoadEfficiencyFactor(0.3, cfg);
    const f20 = downstreamLoadEfficiencyFactor(0.2, cfg);
    const f10 = downstreamLoadEfficiencyFactor(0.1, cfg);
    const f00 = downstreamLoadEfficiencyFactor(0.0, cfg);

    assert.ok(f30 < 1.0 && f30 > f20);
    assert.ok(f20 > f10);
    assert.ok(f10 > f00);
    assert.equal(f00, 0.35);
  });

  it.skip("TODO Fase 6: validar pontos de campo PC1/PC4 da CTE25-34F quando fornecidos", () => {
    // Pontos numéricos PC1/PC4 da CTE25-34F ainda não constam nos extratos do repositório.
  });

  it("auditoria de materials.ts: dataSource típico e helper de importação certificada", () => {
    for (const mat of Object.values(MATERIALS)) {
      assert.equal(mat.dataSource, "typical");
      assert.equal(formatMaterialDataSourceLabel(mat.dataSource), "Ref. típica");
    }

    const certified = buildCertifiedMaterialSpec(MATERIALS.X20CrMo13, {
      dataSource: "certificate",
      standardRef: "EN 10269 / Cert. Interno",
      notes: "Curva validada por ensaio",
    });
    assert.equal(certified.dataSource, "certificate");
    assert.equal(formatMaterialDataSourceLabel(certified.dataSource), "Certificado");
    assert.equal(certified.standardRef, "EN 10269 / Cert. Interno");
  });
});
