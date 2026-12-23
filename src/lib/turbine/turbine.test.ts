import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import { CurtisStageSolver } from "./curtisStage";
import { CycleBalance } from "./cycleBalance";
import { FIXATIONS_TB, getFixationTB } from "./fixations";
import { FIXATIONS_HG, getFixationHG } from "./fixationsHG";
import { pSat, tSat } from "./iapwsIf97";
import { evaluateSafetyFactor, interpolateMaterialAtTemp } from "./materials";
import {
  computeNetAxialThrust,
  computeShaftTorsion,
  computeStageAeroForces,
  evaluateBladeRootStressFromCatalog,
  evaluateHG20RootDetails,
  evaluateTBRootDetails,
  resolveStageCatalog,
} from "./mechanics";
import { NozzleGoverningSolver } from "./nozzleGoverning";
import { getProfile20R60, PROFILES_20R60 } from "./profiles20R60";
import { PROFILE_25A115 } from "./profiles25A115";
import {
  computeCombinedRootStressMPa,
  getSerieASectionProperties,
} from "./sectionProperties";
import { TurbineSolver } from "./solver";
import { SteamProperties } from "./steamProps";
import { ValveSizing } from "./valveSizing";

describe("IAPWS-IF97 & SteamProperties", () => {
  it("valida pressão e temperatura de saturação (Região 4)", () => {
    // 100 °C (373.15 K) -> ~1.01418 bar
    const p100 = pSat(373.15);
    assert.ok(Math.abs(p100 / 1e5 - 1.01418) < 0.005, `pSat(373.15K) = ${p100}`);

    // 10 bar (1 MPa) -> ~453.03 K (179.88 °C)
    const t10 = tSat(1.0e6);
    assert.ok(Math.abs(t10 - 453.03) < 0.1, `tSat(1MPa) = ${t10}`);
  });

  it("valida vapor superaquecido (Região 2) e inversões (P,h), (P,s), (h,s)", () => {
    // Ponto oficial IAPWS-IF97 Tabela 15: P = 0.35 MPa, T = 500 K (ou 3 MPa, 700 K)
    const st = SteamProperties.from_pt(3.0e6, 700.0);
    assert.equal(st.phase, "superheated");
    assert.ok(Math.abs(st.h / 1e3 - 3294.0) < 15.0, `h = ${st.h / 1e3} kJ/kg`);

    const stPh = SteamProperties.from_ph(st.P, st.h);
    assert.ok(Math.abs(stPh.T - st.T) < 0.05, `from_ph T diff = ${Math.abs(stPh.T - st.T)}`);

    const stPs = SteamProperties.from_ps(st.P, st.s);
    assert.ok(Math.abs(stPs.h - st.h) < 50.0, `from_ps h diff = ${Math.abs(stPs.h - st.h)}`);

    const stHs = SteamProperties.from_hs(st.h, st.s);
    assert.ok(
      Math.abs(stHs.P - st.P) / st.P < 1e-3,
      `from_hs P rel diff = ${Math.abs(stHs.P - st.P) / st.P}`
    );
  });

  it("gera curva de saturação x=1.00 e limite de erosão x=0.88", () => {
    const dome = SteamProperties.saturation_curves();
    assert.ok(dome.x_100.length > 30);
    assert.equal(dome.x_100.length, dome.x_088.length);
  });
});

describe("Presets Reais (Modelo 1 e Modelo 2)", () => {
  for (const filename of ["modelo_1.tmx.json", "modelo_2.tmx.json"]) {
    it(`resolve ${filename} com fechamento de energia < 0.1%`, () => {
      const raw = readFileSync(path.join(process.cwd(), "presets", filename), "utf-8");
      const req = JSON.parse(raw);
      const res = TurbineSolver.solve_full_turbine({
        P_in: req.P_in_pa,
        T_in: req.T_in_k,
        P_ex: req.P_ex_pa,
        m_dot_in: req.m_dot_in_kg_s,
        extractions: req.extractions.map((e: { pressure_pa: number; mass_flow_kg_s: number }) => ({
          pressure: e.pressure_pa,
          mass_flow: e.mass_flow_kg_s,
        })),
        rpm: req.rpm,
        section_diameters: req.sections_geometry.map((s: { d_mean_m: number[] }) => s.d_mean_m),
        section_reactions: req.sections_geometry.map((s: { reaction: number[] }) => s.reaction),
        e_partial_first_stage: req.e_partial_first_stage,
        P_chamber_pa: req.P_chamber_pa ?? null,
      });

      assert.ok(res.total_power_mw > 1.0, `Potência inválida: ${res.total_power_mw}`);
      const maxErr = Math.max(...res.sections_channel.map((c) => c.energy_balance_error_pct));
      assert.ok(maxErr < 0.1, `Erro de balanço energético elevado: ${maxErr}%`);
    });
  }
});

describe("Roda Curtis, Regulação por Bocais e Válvulas", () => {
  it("fecha balanço energético interno da Roda Curtis (< 0.01%)", () => {
    const inlet = SteamProperties.from_pt(8.8e6, 535 + 273.15);
    const out = CurtisStageSolver.solve({
      inlet_state: inlet,
      P_out: 5.2e6,
      mass_flow: 60,
      rpm: 3000,
      d_mean: 1.0,
      e_partial: 0.55,
    });
    assert.ok(out.power_kw > 0);
    assert.ok(out.energy_closure_error_pct < 0.01);
  });

  it("simula abertura sequencial V1–V4 no NozzleGoverningSolver", () => {
    const cfg = {
      P_in_design_pa: 4.268e6,
      T_in_design_k: 723.15,
      P_chamber_design_pa: 2.258e6,
      P_ex_design_pa: 2.5e5,
      m_dot_design_kg_s: 52.39,
      valves: [
        { name: "V1", max_flow_kg_s: 18, n_nozzles: 14 },
        { name: "V2", max_flow_kg_s: 14, n_nozzles: 11 },
        { name: "V3", max_flow_kg_s: 12, n_nozzles: 9 },
        { name: "V4", max_flow_kg_s: 10, n_nozzles: 8 },
      ],
      d_mean_reg_m: 0.6725,
      rpm: 6000,
    };
    const low = NozzleGoverningSolver.solve_point(cfg, 15.0);
    const high = NozzleGoverningSolver.solve_point(cfg, 50.0);
    assert.ok(high.P_chamber_bar > low.P_chamber_bar);
    assert.ok(high.power_internal_kw > low.power_internal_kw);
  });

  it("dimensiona válvula de sede dupla com 2 cones sequenciais", () => {
    const sz = ValveSizing.size_valve({
      name: "V1",
      flow_kg_s: 16.0,
      P_in_pa: 4.268e6,
      T_in_k: 723.15,
      seat_type: "double",
      cones: [
        { l_cone_m: 0.012, alpha_cone_deg: 20 },
        { l_cone_m: 0.018, alpha_cone_deg: 35 },
      ],
    });
    assert.ok(sz.d1_mm > 0);
    assert.ok(sz.recommended_stroke_mm >= sz.min_full_open_lift_mm);
    assert.equal(sz.evaluation.cone_count, 2);
  });

  it("calcula balanço de ciclo 0D com extração", () => {
    const bal = CycleBalance.solve(6.9e6, 758.15, 7200, 16.67, [
      { pressure: 2.4e6, mass_flow: 7.7 },
    ]);
    assert.equal(bal.sections.length, 2);
    assert.ok(bal.total_internal_power_mw > 0);
  });

  it("consulta catálogo de fixação TB por número e código", () => {
    assert.equal(FIXATIONS_TB.length, 22);
    const tb16 = getFixationTB(16);
    assert.equal(tb16.B1, 9.6);
    assert.equal(tb16.L1, 17.2);

    const tb80 = getFixationTB("tb80");
    assert.equal(tb80.size, 80);
    assert.equal(tb80.B2, 59.0);

    assert.throws(() => getFixationTB("TB999"), /Tamanho TB não encontrado/);
  });

  it("consulta catálogo de perfil 20R60 (12 tamanhos: 16..100)", () => {
    assert.equal(PROFILES_20R60.length, 12);
    const p16 = getProfile20R60(16);
    assert.equal(p16.B1, 10.6);
    assert.equal(p16.NTp, 18.0);

    const p100 = getProfile20R60(100);
    assert.equal(p100.fillets, 10);
    assert.equal(p100.H1, 42.5);

    assert.throws(() => getProfile20R60(12.5), /Tamanho 20R60 não encontrado/);

    const resolvedTb = resolveStageCatalog({ type: "TB", size: 25 });
    assert.equal(resolvedTb.fixationTB?.L1, 27.1);

    const resolved20 = resolveStageCatalog({ type: "20R60", size: 20 });
    assert.equal(resolved20.profile20R60?.B1, 13.2);

    assert.equal(FIXATIONS_HG.length, 1);
    assert.equal(getFixationHG("HG20").totalHeight, 24);
    assert.throws(() => getFixationHG("HG99"), /Tamanho HG não encontrado/);

    assert.equal(PROFILE_25A115.points.length, 16);
    assert.equal(PROFILE_25A115.arcs.length, 16);
    const resolved25 = resolveStageCatalog({ type: "25A115", size: 25, fixationHG: 20 });
    assert.equal(resolved25.fixationHG?.neckWidth, 11);
    assert.equal(resolved25.airfoil?.areaMm2, 167.63);

    const resolved20A = resolveStageCatalog({ type: "20A115", size: 20, fixationHG: 20 });
    assert.equal(resolved20A.fixationHG?.baseWidth, 20);

    assert.deepEqual(resolveStageCatalog(null), {});
  });

  it("calcula força centrífuga e tensões para 25A115 / HG-20", () => {
    const res = evaluateBladeRootStressFromCatalog({
      dMeanM: 0.5,
      bladeHeightM: 0.055,
      rpm: 6000,
      profileRef: { type: "25A115", size: 25, fixationHG: 20 },
      rootAxialWidthMm: 22,
    });

    assert.ok(res && res.usedCatalog);
    assert.equal(res.airfoilCode, "25A115");
    assert.equal(res.fixationCode, "HG-20");
    assert.ok(res.centrifugalForceN > 0);
    assert.ok((res.airfoilRootStressMPa ?? 0) > 0);
    assert.ok((res.neckStressMPa ?? 0) > 0);
  });

  it("avalia materiais, propriedades de seção 25A115, forças aero, empuxo, torção e pés HG-20/TB", () => {
    const mat = interpolateMaterialAtTemp("X20CrMo13", 300);
    assert.ok(mat.yieldMPa > 450 && mat.yieldMPa < 530);

    const sf = evaluateSafetyFactor({
      materialId: "X20CrMo13",
      tempC: 400,
      stressMPa: 200,
    });
    assert.equal(sf.status, "ok");
    assert.ok(sf.safetyFactor > 2.0);

    const sec = getSerieASectionProperties("25A115");
    assert.ok(sec.areaMm2 > 140 && sec.areaMm2 < 200);
    assert.ok(sec.iMaxMm4 > sec.iMinMm4);
    assert.ok(sec.wMinMm3 > 0);

    const aero = computeStageAeroForces({
      massFlowKgS: 50,
      c1MS: 380,
      alpha1Deg: 15,
      c2MS: 120,
      alpha2Deg: 80,
      p1StaticPa: 3.0e6,
      p2StaticPa: 2.8e6,
      annulusAreaM2: 0.12,
      bladeCount: 80,
    });
    assert.ok(aero.tangentialTotalN > 0);
    assert.ok((aero.tangentialPerBladeN ?? 0) > 0);

    const combined = computeCombinedRootStressMPa({
      centrifugalStressMPa: 120,
      tangentialForcePerBladeN: aero.tangentialPerBladeN ?? 0,
      axialForcePerBladeN: aero.axialPerBladeN ?? 0,
      bladeHeightM: 0.055,
      section: sec,
    });
    assert.ok(combined.combinedStressMPa > 120);

    const thrust = computeNetAxialThrust({
      stageAxialForcesN: [80000, 50000],
      balancePiston: {
        diameterM: 0.336,
        shaftDiameterM: 0.207,
        pHighPa: 2.258e6,
        pLowPa: 0.25e6,
      },
      bearingMaxThrustN: 120000,
    });
    assert.equal(thrust.status, "ok");

    const torsion = computeShaftTorsion({
      powerWatts: 15e6,
      rpm: 6000,
      shaftDiameterMm: 200,
    });
    assert.ok(torsion.torqueNm > 20000);
    assert.ok(torsion.nominalShearMPa > 0);

    const hgRoot = evaluateHG20RootDetails({
      centrifugalForceN: 25000,
      hg: getFixationHG(20),
      rootAxialWidthMm: 22,
    });
    assert.equal(hgRoot.fixationCode, "HG-20");
    assert.ok(hgRoot.bearingStressMPa > 0 && hgRoot.shearStressMPa > 0);

    const tbRoot = evaluateTBRootDetails({
      centrifugalForceN: 25000,
      tb: getFixationTB(25),
    });
    assert.equal(tbRoot.fixationCode, "TB25");
    assert.ok(tbRoot.bearingStressMPa > 0 && tbRoot.shearStressMPa > 0);
  });
});
