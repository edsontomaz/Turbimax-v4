import { injectorAdmission, evaluateInjectorRingPreliminary } from "./injector";
import assert from "node:assert/strict";
import {
  exportParametricProfileToDxf,
  generateParametricAirfoilPoints,
  generateParametricProfile,
  optimizeCascadeParameters,
} from "./parametricProfile";
import {
  rankRotorProfileAndRootForStage,
  rankStatorProfileForStage,
} from "./profileOptimizer";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import { computeCampbellDiagram, computeCampbellSuggestion } from "./campbell";
import {
  computeAllowableCreepStressMPa,
  estimateCreepRuptureHours,
  evaluateGoverningAllowable,
} from "./creep";
import { CurtisStageSolver } from "./curtisStage";
import { CycleBalance } from "./cycleBalance";
import { computeExhaustLoss } from "./exhaustLoss";
import { evaluateGoodmanFatigue } from "./fatigue";
import { evaluateGlandSeals } from "./glandSeals";
import {
  exportAssembledCascadeToDxf,
  exportProfileToCsv,
  exportProfileToDxf,
} from "./exportCad";
import { FIXATIONS_TB, getFixationTB } from "./fixations";
import { FIXATIONS_HG, getFixationHG } from "./fixationsHG";
import { FIXATION_TB25_32A115 } from "./fixationsTB25";
import { FIXATION_TB32_36A115 } from "./fixationsTB32";
import { FIXATION_TB40_50A127 } from "./fixationsTB40";
import { pSat, tSat } from "./iapwsIf97";
import {
  computeCascadeProfileAndSecondaryLoss,
  reynoldsLossFactor,
  StageLosses,
} from "./losses";
import { evaluateSafetyFactor, interpolateMaterialAtTemp } from "./materials";
import {
  computeAxialThrustSuggestion,
  computeBladeRootStressSuggestion,
  computeNetAxialThrust,
  computeRotorInertia,
  computeShaftTorsion,
  computeShaftTorsionSuggestion,
  computeStageAeroForces,
  evaluateBladeRootStressFromCatalog,
  evaluateHG20RootDetails,
  evaluateShroudStress,
  evaluateTB25RootDetails,
  evaluateTB32RootDetails,
  evaluateTB40RootDetails,
  evaluateTBRootDetails,
  resolveStageCatalog,
} from "./mechanics";
import {
  computeRotorDynamicsSuggestion,
  evaluateRotorDynamics,
  evaluateThermalClearance,
} from "./rotorDynamics";
import { NozzleGoverningSolver } from "./nozzleGoverning";
import { estimatePreliminaryAlpha1Deg, generatePreliminaryDesign, inferPreliminaryArchitecture } from "./preliminaryDesign";
import { computeRadialEquilibrium } from "./radialEquilibrium";
import { getProfile20R60, PROFILES_20R60 } from "./profiles20R60";
import { PROFILE_25A115 } from "./profiles25A115";
import { PROFILE_32A115 } from "./profiles32A115";
import { PROFILE_36A115 } from "./profiles36A115";
import { PROFILE_50A127 } from "./profiles50A127";
import {
  computeCombinedRootStressMPa,
  getSerieASectionProperties,
} from "./sectionProperties";
import { TurbineSolver } from "./solver";
import { computeCascadeDerivedParams, resolveAnnulusFromArea, Stage1DSolver } from "./stage1d";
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

  it("calcula o arco do injetor e desconta divisórias uma única vez", () => {
    const full = injectorAdmission([{ nozzle_count: 73, pitch_mm: 24.8 }], 0.671);
    assert.ok(Math.abs(full.e - 0.859) < 0.001);
    const parts = [{ nozzle_count: 30, pitch_mm: 24.8, divider_width_mm: 5 },
      { nozzle_count: 43, pitch_mm: 24.8 }];
    const split = injectorAdmission(parts, 0.671);
    assert.equal(split.activeEdges, 4);
    assert.ok(Math.abs(split.activeArcMm - (73 * 24.8 - 5)) < 1e-8);
    assert.throws(() => injectorAdmission([{ nozzle_count: 1, pitch_mm: 10, divider_width_mm: 11 }], 0.671));
    assert.throws(() => injectorAdmission(parts, 0.1));
    const input = { inlet_state: SteamProperties.from_pt(40e5, 713.15),
      P_out: 32e5, mass_flow: 40, rpm: 3000, d_mean: 0.671, e_partial: split.e };
    const legacy = Stage1DSolver.solve(input);
    assert.deepEqual(Stage1DSolver.solve({ ...input, injector_segments: [] }), legacy);
    const segmented = Stage1DSolver.solve({ ...input, e_partial: 1, injector_segments: parts });
    assert.equal(segmented.l1_mm, legacy.l1_mm);
    assert.ok(segmented.eta_oi < legacy.eta_oi);
  });

  it("estima força e tensão de membrana no anel injetor", () => {
    const check = (wall_mm: number) => evaluateInjectorRingPreliminary({
      wall_mm, radial_height_mm: 40, material_id: "X20CrMo13",
    }, 0.671, 4268000, 2258000, 450);
    assert.equal(check(12).deltaPa, 2010000);
    assert.ok(Math.abs(check(12).axialN - 2010000 * Math.PI * 0.671 * 0.04) < 1e-6);
    assert.equal(check(12).status, "ok");
    assert.equal(check(2).status, "warning");
    assert.equal(check(1).status, "fail");
    assert.throws(() => check(0));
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
    const split = { ...cfg, injector_segments: cfg.valves.map(v => ({
      valve_label: v.name, nozzle_count: v.n_nozzles, pitch_mm: 24.8,
    })).reverse() };
    const one = NozzleGoverningSolver.solve_point(split, 15);
    const four = NozzleGoverningSolver.solve_point(split, 50);
    assert.equal(one.admission?.activeEdges, 2);
    assert.equal(four.admission?.activeEdges, 8);
    assert.ok(one.admission!.e < four.admission!.e);
    assert.ok(one.power_reg_kw < low.power_reg_kw);
    assert.deepEqual(NozzleGoverningSolver.solve_point({ ...cfg, injector_segments: [] }, 15), low);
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

    assert.equal(FIXATIONS_HG.length, 2);
    assert.equal(getFixationHG("HG16").totalHeight, 19);
    assert.equal(getFixationHG("HG16").neckWidth, 9);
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

    const res16 = evaluateBladeRootStressFromCatalog({
      dMeanM: 0.5,
      bladeHeightM: 0.055,
      rpm: 6000,
      profileRef: { type: "25A115", size: 25, fixationHG: 16 },
      rootAxialWidthMm: 16,
    });
    assert.ok(res16 && res16.usedCatalog);
    assert.equal(res16.fixationCode, "HG-16");
    assert.ok((res16.neckStressMPa ?? 0) > (res.neckStressMPa ?? 0));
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

    const tb25 = evaluateTB25RootDetails({
      centrifugalForceN: 30000,
      tb25: FIXATION_TB25_32A115,
      rootAxialWidthMm: 25,
    });
    assert.equal(tb25.fixationCode, "TB25");
    assert.ok(tb25.neck1StressMPa > 0 && tb25.neck2StressMPa > 0);
    assert.equal(tb25.governingTensileStressMPa, Math.max(tb25.neck1StressMPa, tb25.neck2StressMPa));
    assert.ok(tb25.bearingStressMPa > 0 && tb25.shearStressMPa > 0);
  });

  it("calcula análise modal e Diagrama de Campbell para 25A115", () => {
    const sec = getSerieASectionProperties("25A115");
    const campbell = computeCampbellDiagram({
      stageName: "E1",
      bladeHeightM: 0.055,
      dMeanM: 0.6725,
      nominalRpm: 6000,
      materialId: "X22CrMoV12-1",
      tempC: 420,
      section: sec,
      nozzleCount: 73,
    });

    assert.equal(campbell.stageName, "E1");
    assert.ok(campbell.f1MinStaticHz > 0);
    assert.ok(campbell.f1MaxStaticHz > campbell.f1MinStaticHz);
    assert.ok(campbell.f1MinNominalHz > campbell.f1MinStaticHz);
    assert.equal(campbell.curve.length, 25);
    assert.equal(campbell.risksAtNominal.length, 14); // 6 EO + 1 NPF x 2 modos
  });

  it("valida perfil 36A115 e fixação TB32 (catálogo, seção e tensões)", () => {
    assert.equal(PROFILE_36A115.points.length, 16);
    assert.equal(PROFILE_36A115.arcs.length, 16);
    assert.equal(PROFILE_36A115.areaMm2, 348.6);

    const sec36 = getSerieASectionProperties("36A115");
    assert.ok(sec36.areaMm2 > 300 && sec36.iMaxMm4 > sec36.iMinMm4);

    const tb32 = evaluateTB32RootDetails({
      centrifugalForceN: 45000,
      tb32: FIXATION_TB32_36A115,
      rootAxialWidthMm: 32,
    });
    assert.equal(tb32.fixationCode, "TB32");
    assert.ok(tb32.neck1StressMPa > 0 && tb32.neck2StressMPa > 0);
    assert.equal(tb32.governingTensileStressMPa, Math.max(tb32.neck1StressMPa, tb32.neck2StressMPa));
    assert.ok(tb32.bearingStressMPa > 0 && tb32.shearStressMPa > 0);

    const stress = evaluateBladeRootStressFromCatalog({
      dMeanM: 0.72,
      bladeHeightM: 0.085,
      rpm: 6000,
      profileRef: { type: "36A115", size: 36, fixationTB32: 32 },
      rootAxialWidthMm: 32,
    });
    assert.ok(stress && stress.usedCatalog);
    assert.equal(stress.airfoilCode, "36A115");
    assert.equal(stress.fixationCode, "TB32");
    assert.ok((stress.airfoilRootStressMPa ?? 0) > 0);
    assert.ok((stress.neckStressMPa ?? 0) > 0);
  });

  it("valida perfil 50A127 (fechamento R18) e fixação TB40", () => {
    assert.equal(PROFILE_50A127.points.length, 20);
    assert.equal(PROFILE_50A127.arcs.length, 19);
    assert.equal(PROFILE_50A127.closingArcId, "R18");

    const sec50 = getSerieASectionProperties("50A127");
    assert.ok(sec50.areaMm2 > 400 && sec50.iMaxMm4 > sec50.iMinMm4);

    const tb40 = evaluateTB40RootDetails({
      centrifugalForceN: 70000,
      tb40: FIXATION_TB40_50A127,
      rootAxialWidthMm: 40,
    });
    assert.equal(tb40.fixationCode, "TB40");
    assert.ok(tb40.neck1StressMPa > 0 && tb40.neck2StressMPa > 0);
    assert.equal(tb40.governingTensileStressMPa, Math.max(tb40.neck1StressMPa, tb40.neck2StressMPa));
    assert.ok(tb40.bearingStressMPa > 0 && tb40.shearStressMPa > 0);

    const stress = evaluateBladeRootStressFromCatalog({
      dMeanM: 0.85,
      bladeHeightM: 0.12,
      rpm: 6000,
      profileRef: { type: "50A127", size: 50, fixationTB40: 40 },
      rootAxialWidthMm: 40,
    });
    assert.ok(stress && stress.usedCatalog);
    assert.equal(stress.airfoilCode, "50A127");
    assert.equal(stress.fixationCode, "TB40");
    assert.ok((stress.airfoilRootStressMPa ?? 0) > 0);
    assert.ok((stress.neckStressMPa ?? 0) > 0);
  });

  it("valida perfil 32A115 com TB25 e HG-20", () => {
    assert.equal(PROFILE_32A115.points.length, 16);
    assert.equal(PROFILE_32A115.arcs.length, 16);
    assert.equal(PROFILE_32A115.areaMm2, 275.4);

    const sec32 = getSerieASectionProperties("32A115");
    assert.ok(sec32.areaMm2 > 240 && sec32.iMaxMm4 > sec32.iMinMm4);

    const stressTB25 = evaluateBladeRootStressFromCatalog({
      dMeanM: 0.65,
      bladeHeightM: 0.075,
      rpm: 6000,
      profileRef: { type: "32A115", size: 32, fixationTB25: 25 },
      rootAxialWidthMm: 25,
    });
    assert.ok(stressTB25 && stressTB25.usedCatalog);
    assert.equal(stressTB25.airfoilCode, "32A115");
    assert.equal(stressTB25.fixationCode, "TB25");
    assert.ok((stressTB25.airfoilRootStressMPa ?? 0) > 0);
    assert.ok((stressTB25.neckStressMPa ?? 0) > 0);
  });

  it("resolve geometria anular por diâmetro médio (Dm) e por colar (Dc)", () => {
    const areaM2 = Math.PI * 0.65 * 0.05; // Dm=0.65m, h=0.05m -> Dc=0.60m
    const byMean = resolveAnnulusFromArea({ areaM2, diameterM: 0.65, mode: "mean" });
    assert.ok(Math.abs(byMean.bladeHeightM - 0.05) < 1e-9);
    assert.ok(Math.abs(byMean.dCollarM - 0.6) < 1e-9);

    const byCollar = resolveAnnulusFromArea({ areaM2, diameterM: 0.6, mode: "collar" });
    assert.ok(Math.abs(byCollar.bladeHeightM - 0.05) < 1e-9);
    assert.ok(Math.abs(byCollar.dMeanM - 0.65) < 1e-9);
    assert.ok(Math.abs(byCollar.dTipM - 0.7) < 1e-9);
  });

  it("aproxima os 7 estágios do Modelo 2 e respeita a carcaça fixa", () => {
    const preset = JSON.parse(readFileSync(path.join(process.cwd(), "presets", "modelo_2.tmx.json"), "utf8"));
    assert.equal(inferPreliminaryArchitecture(preset.sections_geometry), "action");
    const realZ = preset.sections_geometry[0].d_mean_m.length;
    assert.equal(realZ, 7);
    const input = { ...preset, architecture: "action" };
    const action = generatePreliminaryDesign(input);
    const reaction = generatePreliminaryDesign({ ...input, architecture: "reaction" });
    for (const result of [action, reaction]) {
      assert.ok(Math.abs(result.summary.totalStages - realZ) <= 1);
      assert.ok(result.sections_geometry[0].d_mean_m.every(d => Math.PI * d * preset.rpm / 60 <= 280.02));
    }
    assert.ok(reaction.warnings.some(w => w.includes("incompatível")));
    const fixed = generatePreliminaryDesign({ ...input, fixedStagesPerSection: [realZ] });
    assert.equal(fixed.summary.totalStages, 7);
    assert.equal(fixed.sections_geometry[0].cascade?.[0]?.stator_role, "injector_segment");
    assert.ok(fixed.sections_geometry[0].cascade?.slice(1).every(c => c?.stator_role === "diaphragm"));
    assert.equal(fixed.sections_geometry[0].cascade?.length, 7);
    const higherRatio = generatePreliminaryDesign({ ...input, uOverC0Target: 0.55 });
    assert.ok(higherRatio.summary.totalStages > action.summary.totalStages);
    const faster = generatePreliminaryDesign({ ...input, referenceAxialVelocityMs: 200 });
    assert.ok(faster.summary.totalStages > action.summary.totalStages);
    assert.throws(() => generatePreliminaryDesign({ ...input, fixedStagesPerSection: [0] }));
    assert.throws(() => generatePreliminaryDesign({ ...input, referenceAxialVelocityMs: 0 }));
  });

  const preliminaryInput = {
    P_in_pa: 65e5, T_in_k: 758.15, P_ex_pa: 2.5e5,
    m_dot_in_kg_s: 20, rpm: 6000, architecture: "action" as const,
  };

  it("estima Z₂ pelo Dm e pela corda do rotor sem inventar Z₁", () => {
    for (const architecture of ["action", "curtis_action", "reaction"] as const) {
      const result = generatePreliminaryDesign({ ...preliminaryInput, architecture });
      const ratio = architecture === "reaction" ? 0.65 : 0.70;
      for (const sec of result.sections_geometry) {
        sec.d_mean_m.forEach((dm, i) => {
          const row = sec.cascade![i]!;
          const z = row.blade_count_rotor!;
          assert.ok(Number.isInteger(z) && z >= 20);
          assert.equal(z, Math.max(20, Math.round(Math.PI * dm * 1000 / (ratio * row.chord_axial_mm!))));
          assert.equal(row.blade_count_nozzle, undefined);
        });
      }
    }
  });

  it("prioriza os segmentos em E1 e aplica admissão parcial apenas no primeiro estágio global", () => {
    const input = {
      ...preliminaryInput, e_partial_first_stage: 0.6,
      extractions: [{ pressure_pa: 12e5, mass_flow_kg_s: 3 }],
      fixedStagesPerSection: [2, 2],
    };
    const injector_segments = [12, 12, 6, 6].map(nozzle_count => ({ nozzle_count }));
    for (const statorProfiles of [[], [{ code: "S", chord_mm: 30, pitch_mm: 17 }]]) {
      const result = generatePreliminaryDesign({ ...input, injector_segments, statorProfiles });
      assert.equal(result.sections_geometry[0].cascade![0]?.blade_count_nozzle, 36);
      const next = result.sections_geometry[1];
      assert.equal(next.cascade![0]?.blade_count_nozzle,
        statorProfiles.length ? Math.round(Math.PI * next.d_mean_m[0] * 1000 / 17) : undefined);
    }
    for (const pitch_mm of [undefined, 17]) {
      const statorProfiles = [{ code: "S", chord_mm: 30, pitch_mm }];
      const result = generatePreliminaryDesign({ ...input, statorProfiles });
      result.sections_geometry.forEach((sec, section) => {
        sec.d_mean_m.forEach((dm, i) => {
          const e = section === 0 && i === 0 ? 0.6 : 1;
          assert.equal(sec.cascade![i]?.blade_count_nozzle,
            Math.round(e * Math.PI * dm * 1000 / (pitch_mm ?? 21)));
        });
      });
    }
  });

  it("infere a arquitetura pela reação média de todos os estágios", () => {
    assert.equal(inferPreliminaryArchitecture([{ reaction: [0.35] }]), "reaction");
    assert.equal(inferPreliminaryArchitecture([{ reaction: [0.5] }, { reaction: [0.25, 0.25] }]), "action");
    assert.equal(inferPreliminaryArchitecture([]), "action");
  });

  it("atribui o elemento fixo por arquitetura e reserva o injetor ao primeiro estágio global", () => {
    for (const architecture of ["action", "curtis_action", "reaction"] as const) {
      for (const e_partial_first_stage of [1, 0.8]) {
        const result = generatePreliminaryDesign({
          ...preliminaryInput, architecture, e_partial_first_stage,
          extractions: [{ pressure_pa: 12e5, mass_flow_kg_s: 3 }],
          fixedStagesPerSection: [2, 2],
        });
        const regular = architecture === "reaction" ? "reverser_ring" : "diaphragm";
        const first = architecture === "curtis_action" || e_partial_first_stage < 1
          ? "injector_segment" : regular;
        assert.deepEqual(result.sections_geometry.flatMap(s => s.cascade!.map(c => c?.stator_role)),
          [first, regular, regular, regular]);
      }
    }
  });

  it("estima α1 finito e crescente de Curtis a reação", () => {
    for (const uOverC0 of [0.48, NaN, Infinity, -100, 100]) {
      const curtis = estimatePreliminaryAlpha1Deg({ architecture: "curtis_action", reaction: 0.05, uOverC0 });
      const action = estimatePreliminaryAlpha1Deg({ architecture: "action", reaction: 0.15, uOverC0 });
      const reaction = estimatePreliminaryAlpha1Deg({ architecture: "reaction", reaction: 0.5, uOverC0 });
      assert.ok(curtis >= 12 && curtis <= 16 && action >= 14 && action <= 20);
      assert.ok(reaction >= 18 && reaction <= 26 && curtis < action && action < reaction);
    }
  });

  it("seleciona estatores por porte e ângulo sem alterar o rotor", () => {
    const baseline = generatePreliminaryDesign(preliminaryInput);
    const result = generatePreliminaryDesign({
      ...preliminaryInput,
      statorProfiles: [
        { code: "grande", chord_mm: 300, outlet_angle_deg: 17 },
        { code: "desviado", chord_mm: 30, outlet_angle_deg: 40 },
        { code: "E30", chord_mm: 30, outlet_angle_deg: 17, trailing_edge_mm: 0.6 },
      ],
    });
    assert.equal(result.summary.assignedStatorStages, result.summary.totalStages);
    for (const [i, sec] of result.sections_geometry.entries()) {
      assert.equal(sec.alpha1_deg?.length, sec.d_mean_m.length);
      for (const [j, row] of sec.cascade!.entries()) {
        assert.equal(row?.stator_profile_code, "E30");
        assert.equal(row?.stator_chord_axial_mm, 30);
        assert.equal(row?.trailing_edge_mm, 0.6);
        const rotor = baseline.sections_geometry[i].cascade![j];
        assert.equal(row?.chord_axial_mm, rotor?.chord_axial_mm);
        assert.equal(row?.inlet_blade_angle_deg, rotor?.inlet_blade_angle_deg);
      }
    }
  });

  it("mantém α1 sem catálogo e avisa uma única vez", () => {
    for (const statorProfiles of [undefined, []]) {
      const result = generatePreliminaryDesign({ ...preliminaryInput, statorProfiles });
      assert.equal(result.warnings.filter(w => w.includes("component_type")).length, 1);
      for (const sec of result.sections_geometry) {
        assert.ok(sec.alpha1_deg?.every(Number.isFinite));
        assert.ok(sec.cascade?.every(row => row?.stator_profile_code === undefined));
      }
    }
  });

  it("gera pré-projeto automático (ação, reação, curtis+ação, tensão centrífuga e válvulas AP/BP)", () => {
    // 1. Contrapressão sem extração (action e reaction)
    const backAction = generatePreliminaryDesign({
      P_in_pa: 65e5,
      T_in_k: 485 + 273.15,
      P_ex_pa: 2.5e5,
      m_dot_in_kg_s: 20,
      rpm: 6000,
      architecture: "action",
      valveMaxDpRel: 0.04,
    });
    assert.equal(backAction.sections_geometry.length, 1);
    assert.ok(backAction.sections_geometry[0].d_mean_m.length >= 1);
    assert.ok(backAction.suggestedValves?.hp);
    assert.equal(backAction.suggestedValves?.lp, undefined);
    assert.ok(backAction.suggestedValves!.hp.weightedDpRel <= 0.045);

    const backReact = generatePreliminaryDesign({
      P_in_pa: 65e5,
      T_in_k: 485 + 273.15,
      P_ex_pa: 2.5e5,
      m_dot_in_kg_s: 20,
      rpm: 6000,
      architecture: "reaction",
    });
    assert.equal(backReact.sections_geometry.length, 1);
    assert.ok(backReact.sections_geometry[0].reaction[0] >= 0.45);

    // 2. Com 1 extração (curtis_action -> gera válvulas AP e BP)
    const withExt = generatePreliminaryDesign({
      P_in_pa: 65e5,
      T_in_k: 485 + 273.15,
      P_ex_pa: 0.1e5,
      m_dot_in_kg_s: 30,
      rpm: 6000,
      extractions: [{ pressure_pa: 12e5, mass_flow_kg_s: 12 }],
      architecture: "curtis_action",
    });
    assert.equal(withExt.sections_geometry.length, 2);
    assert.ok(withExt.suggestedValves?.hp);
    assert.ok(withExt.suggestedValves?.lp);
    assert.ok(Math.abs(withExt.suggestedValves!.lp!.totalFlowKgS - 18) < 1e-6);
    assert.ok(withExt.suggestedValves!.lp!.pipeNozzle);
    assert.equal(withExt.suggestedValves!.lp!.pipeNozzle!.name, "Bocal Admissão BP");
    assert.ok(withExt.suggestedValves!.lp!.pipeNozzle!.inner_diameter_mm >= 50);

    // 2b. Seleção automática de perfil, pé (fixação) e ângulo β1sk por estágio
    for (const sec of withExt.sections_geometry) {
      assert.equal(sec.profile_ref?.length, sec.d_mean_m.length);
      assert.equal(sec.root_axial_width_mm?.length, sec.d_mean_m.length);
      assert.equal(sec.cascade?.length, sec.d_mean_m.length);
      for (let i = 0; i < sec.d_mean_m.length; i++) {
        const pref = sec.profile_ref![i];
        assert.ok(pref !== null);
        const resolved = resolveStageCatalog(pref);
        assert.ok(resolved !== null, `Perfil ${JSON.stringify(pref)} não resolvido no catálogo`);
        const beta1 = sec.cascade![i]?.inlet_blade_angle_deg;
        assert.ok(
          beta1 != null && Number.isFinite(beta1) && beta1 >= 15 && beta1 <= 135,
          `β1sk fora da faixa física: ${beta1}`
        );
      }
    }
    const firstHpSize = withExt.sections_geometry[0].profile_ref![0] && "size" in withExt.sections_geometry[0].profile_ref![0]!
      ? withExt.sections_geometry[0].profile_ref![0]!.size
      : 0;
    const lastLpSec = withExt.sections_geometry[withExt.sections_geometry.length - 1];
    const lastLpRef = lastLpSec.profile_ref![lastLpSec.profile_ref!.length - 1];
    const lastLpSize = lastLpRef && "size" in lastLpRef ? lastLpRef.size : 0;
    assert.ok(
      lastLpSize >= firstHpSize,
      `Esperado porte final BP (${lastLpSize}) >= porte inicial AP (${firstHpSize})`
    );

    // 3. Alta tensão centrífuga + efeito proporcional de taperFactorK
    const highStressFull = generatePreliminaryDesign({
      P_in_pa: 65e5,
      T_in_k: 485 + 273.15,
      P_ex_pa: 0.08e5,
      m_dot_in_kg_s: 55,
      rpm: 12000,
      architecture: "action",
      maxCentrifugalStressMPa: 120,
      taperFactorK: 1.0,
    });
    const highStressTaper = generatePreliminaryDesign({
      P_in_pa: 65e5,
      T_in_k: 485 + 273.15,
      P_ex_pa: 0.08e5,
      m_dot_in_kg_s: 55,
      rpm: 12000,
      architecture: "action",
      maxCentrifugalStressMPa: 120,
      taperFactorK: 0.55,
    });
    assert.equal(highStressFull.summary.stressStatus, "fail");
    assert.ok(highStressFull.warnings.some((w) => w.includes("CRÍTICO")));
    assert.ok(
      highStressTaper.summary.maxEstimatedStressMPa <
        highStressFull.summary.maxEstimatedStressMPa
    );

    // 4. Modo Ø colar (Dc constante na seção)
    const collarDesign = generatePreliminaryDesign({
      P_in_pa: 65e5,
      T_in_k: 485 + 273.15,
      P_ex_pa: 2.5e5,
      m_dot_in_kg_s: 20,
      rpm: 6000,
      architecture: "action",
      diameterMode: "collar",
    });
    assert.equal(collarDesign.sections_geometry[0].diameter_mode, "collar");
    const dcs = collarDesign.sections_geometry[0].d_mean_m;
    assert.ok(dcs.length >= 2);
    assert.ok(dcs.every((d) => d === dcs[0]));
  });

  it("calcula α1 via O1/t1, perda de bordo de fuga ζ_kr e mantém retrocompatibilidade sem cascata", () => {
    const derived = computeCascadeDerivedParams({
      d_mean_m: 0.7,
      blade_height_m: 0.08,
      cascade: {
        chord_axial_mm: 40,
        blade_count_nozzle: 60,
        throat_mm: 9.0,
        trailing_edge_mm: 0.9,
      },
    });
    const expectedPitchMm = (Math.PI * 700) / 60;
    const expectedAlpha1 = (Math.asin(9.0 / expectedPitchMm) * 180) / Math.PI;
    assert.ok(derived.effective_alpha1_deg !== null);
    assert.ok(Math.abs(derived.effective_alpha1_deg! - expectedAlpha1) < 1e-6);
    assert.ok(Math.abs((derived.relative_trailing_edge ?? 0) - 0.1) < 1e-6);

    const lossThin = StageLosses.cascade_loss_breakdown({
      zeta_profile: 0.035,
      chord_b: 0.04,
      blade_height_l: 0.08,
      throat_o: 0.009,
      trailing_edge_m: 0.0005,
    });
    const lossThick = StageLosses.cascade_loss_breakdown({
      zeta_profile: 0.035,
      chord_b: 0.04,
      blade_height_l: 0.08,
      throat_o: 0.009,
      trailing_edge_m: 0.0015,
    });
    assert.ok(lossThick.zeta_trailing_edge > lossThin.zeta_trailing_edge);
    assert.ok(lossThick.velocity_coeff < lossThin.velocity_coeff);

    // Retrocompatibilidade: sem campos de cascata, resultado idêntico ao solver sem section_cascade
    const base = TurbineSolver.solve_full_turbine({
      P_in: 42e5,
      T_in: 440 + 273.15,
      P_ex: 1.5e5,
      m_dot_in: 18,
      extractions: [],
      rpm: 6000,
      section_diameters: [[0.65, 0.68, 0.72]],
      section_reactions: [[0.1, 0.15, 0.2]],
    });
    const withEmptyCascade = TurbineSolver.solve_full_turbine({
      P_in: 42e5,
      T_in: 440 + 273.15,
      P_ex: 1.5e5,
      m_dot_in: 18,
      extractions: [],
      rpm: 6000,
      section_diameters: [[0.65, 0.68, 0.72]],
      section_reactions: [[0.1, 0.15, 0.2]],
      section_cascade: [[null, null, null]],
    });
    assert.equal(base.total_power_mw, withEmptyCascade.total_power_mw);
  });

  it("avalia equilíbrio radial (vórtice livre) em 3 planos e alerta reação negativa na raiz", () => {
    const eq = computeRadialEquilibrium({
      d_mean_m: 0.8,
      blade_height_m: 0.28, // l2/Dm = 0.35 > 0.25
      rpm: 3600,
      reaction_mean: 0.25,
      c1_m_s: 420,
      alpha1_deg: 16,
      w2_m_s: 360,
      beta2_deg: 24,
      sound_speed_1_m_s: 450,
    });

    // Vórtice livre: c1u * r = const
    const c1uR_root = eq.root.c1u_m_s * eq.root.radius_m;
    const c1uR_mean = eq.mean.c1u_m_s * eq.mean.radius_m;
    const c1uR_tip = eq.tip.c1u_m_s * eq.tip.radius_m;
    assert.ok(Math.abs(c1uR_root - c1uR_mean) < 1e-6);
    assert.ok(Math.abs(c1uR_tip - c1uR_mean) < 1e-6);

    // Monotonicidade de reação: ρ_raiz < ρ_médio < ρ_ponta
    assert.ok(eq.root.reaction < eq.mean.reaction);
    assert.ok(eq.mean.reaction < eq.tip.reaction);

    // Com ρ_m = 0.25 e l/Dm = 0.35, rm/rk = 0.4/0.26 = 1.538 => ρ_raiz < 0
    assert.ok(eq.root.reaction < 0);
    assert.ok(eq.warnings.some((w) => w.includes("Reação negativa na raiz")));
  });

  it("valida fluência Larson-Miller, transição escoamento->fluência, fadiga Goodman e drumSteps", () => {
    // 1. Monotonicidade de Larson-Miller (T ou σ maior => t_r menor)
    const trLowT = estimateCreepRuptureHours({
      materialId: "X20CrMo13",
      tempC: 450,
      stressMPa: 180,
    })!;
    const trHighT = estimateCreepRuptureHours({
      materialId: "X20CrMo13",
      tempC: 520,
      stressMPa: 180,
    })!;
    const trHighS = estimateCreepRuptureHours({
      materialId: "X20CrMo13",
      tempC: 450,
      stressMPa: 260,
    })!;
    assert.ok(trHighT < trLowT);
    assert.ok(trHighS < trLowT);

    // 2. Transição escoamento -> fluência
    const govLowT = evaluateGoverningAllowable({
      materialId: "X20CrMo13",
      tempC: 200,
      stressMPa: 150,
      designLifeHours: 100_000,
    });
    const govHighT = evaluateGoverningAllowable({
      materialId: "X20CrMo13",
      tempC: 500,
      stressMPa: 150,
      designLifeHours: 100_000,
    });
    assert.equal(govLowT.governingMode, "yield");
    assert.equal(govHighT.governingMode, "creep");
    assert.ok(govHighT.effectiveAllowableMPa < govHighT.allowableYieldMPa);
    assert.ok(
      (computeAllowableCreepStressMPa({
        materialId: "X20CrMo13",
        tempC: 500,
        designLifeHours: 200_000,
      }) ?? 0) <
        (computeAllowableCreepStressMPa({
          materialId: "X20CrMo13",
          tempC: 500,
          designLifeHours: 100_000,
        }) ?? 0)
    );

    // 3. Critério de Goodman (HCF)
    const fatBase = evaluateGoodmanFatigue({
      steadyStressMPa: 180,
      bendingStressMPa: 60,
      stimulusFactor: 0.15,
      materialId: "X20CrMo13",
      tempC: 400,
    });
    const fatHighBend = evaluateGoodmanFatigue({
      steadyStressMPa: 180,
      bendingStressMPa: 140,
      stimulusFactor: 0.15,
      materialId: "X20CrMo13",
      tempC: 400,
    });
    const fatHighStim = evaluateGoodmanFatigue({
      steadyStressMPa: 180,
      bendingStressMPa: 60,
      stimulusFactor: 0.45,
      materialId: "X20CrMo13",
      tempC: 400,
    });
    assert.ok(fatHighBend.goodmanSafetyFactor < fatBase.goodmanSafetyFactor);
    assert.ok(fatHighStim.goodmanSafetyFactor < fatBase.goodmanSafetyFactor);

    // 4. Empuxo axial com drumSteps vs. sem drumSteps
    const thrustBase = computeNetAxialThrust({
      stageAxialForcesN: [15_000, 12_000],
      bearingMaxThrustN: 120_000,
    });
    const thrustWithStep = computeNetAxialThrust({
      stageAxialForcesN: [15_000, 12_000],
      drumSteps: [
        { label: "Degrau AP", dOuterM: 0.4, dInnerM: 0.3, pressurePa: 10e5, direction: 1 },
      ],
      bearingMaxThrustN: 120_000,
    });
    const expectedStepN = 10e5 * (Math.PI / 4) * (0.4 ** 2 - 0.3 ** 2);
    assert.equal(thrustBase.drumStepsThrustN, undefined);
    assert.ok(Math.abs((thrustWithStep.drumStepsThrustN ?? 0) - expectedStepN) < 1e-3);
    assert.ok(
      Math.abs(thrustWithStep.netThrustN - (thrustBase.netThrustN + expectedStepN)) < 1e-3
    );
  });

  it("valida Fase 4: acoplamento ΔP/P0 em NozzleGoverning, perda de escape e selagens de eixo", () => {
    // 1. NozzleGoverning: reduzir valve_dp_rel_full_open aumenta P pós-válvula e altera T_ch
    const baseCfg = {
      P_in_design_pa: 42.68e5,
      T_in_design_k: 450 + 273.15,
      P_chamber_design_pa: 22.58e5,
      P_ex_design_pa: 2.5e5,
      m_dot_design_kg_s: 50,
      valves: [
        { name: "V1", max_flow_kg_s: 20, n_nozzles: 14 },
        { name: "V2", max_flow_kg_s: 20, n_nozzles: 14 },
        { name: "V3", max_flow_kg_s: 10, n_nozzles: 8 },
      ],
      d_mean_reg_m: 0.67,
      rpm: 6000,
    };
    const ptDefault = NozzleGoverningSolver.solve_point(
      { ...baseCfg, valve_dp_rel_full_open: 0.03 },
      35
    );
    const ptRealDp = NozzleGoverningSolver.solve_point(
      { ...baseCfg, valve_dp_rel_full_open: 0.0163 },
      35
    );
    assert.ok(
      ptRealDp.valves_state[0].P_after_valve_bar >
        ptDefault.valves_state[0].P_after_valve_bar
    );
    // Mistura térmica na câmara varia em carga parcial
    const ptPartLoad = NozzleGoverningSolver.solve_point(
      { ...baseCfg, valve_dp_rel_full_open: 0.0163 },
      15
    );
    assert.ok(Math.abs(ptPartLoad.T_chamber_c - ptRealDp.T_chamber_c) > 0.1);

    // 2. ExhaustLoss: monotonicidade com c2z e interpolação em curve_points
    const exLow = computeExhaustLoss({
      c2zMs: 120,
      massFlowKgS: 20,
      outletEnthalpyJkg: 2_500_000,
      config: { enabled: true, diffuser_recovery_efficiency: 0.3 },
    });
    const exHigh = computeExhaustLoss({
      c2zMs: 220,
      massFlowKgS: 20,
      outletEnthalpyJkg: 2_500_000,
      config: { enabled: true, diffuser_recovery_efficiency: 0.3 },
    });
    assert.ok(exHigh.exhaustLossKjKg > exLow.exhaustLossKjKg);
    assert.ok(exHigh.effectiveOutletEnthalpyJkg > 2_500_000);

    const exCurve = computeExhaustLoss({
      c2zMs: 150,
      massFlowKgS: 20,
      outletEnthalpyJkg: 2_500_000,
      config: {
        enabled: true,
        curve_points: [
          { c2zMs: 100, lossKjKg: 10 },
          { c2zMs: 200, lossKjKg: 30 },
        ],
      },
    });
    assert.ok(Math.abs(exCurve.exhaustLossKjKg - 20) < 1e-6);

    // 3. GlandSeals: vazão > 0 e separação perda externa vs. reinjeção
    const inletRef = SteamProperties.from_pt(42.68e5, 450 + 273.15);
    const gland = evaluateGlandSeals(
      [
        {
          name: "Selagem AP",
          d_shaft_m: 0.22,
          n_teeth: 24,
          radial_clearance_m: 0.0004,
          P_high_pa: 22e5,
          P_low_pa: 1.2e5,
        },
        {
          name: "Selagem Intermediária",
          d_shaft_m: 0.22,
          n_teeth: 16,
          radial_clearance_m: 0.0004,
          P_high_pa: 12e5,
          P_low_pa: 3e5,
          return_stage_index: 4,
        },
      ],
      inletRef
    );
    assert.ok(gland.totalLeakageKgS > 0);
    assert.ok(gland.externalLossKgS > 0);
    assert.ok((gland.reinjectionByStage[4] ?? 0) > 0);
    assert.ok(
      Math.abs(
        gland.externalLossKgS + (gland.reinjectionByStage[4] ?? 0) - gland.totalLeakageKgS
      ) < 1e-9
    );
  });

  it("valida Fase 5B: Reynolds, deflexão/geometria e umidade enhanced vs. baumann", () => {
    // 1. Monotonicidade de reynoldsLossFactor
    const fLow = reynoldsLossFactor({ re: 5e4 });
    const fRef = reynoldsLossFactor({ re: 2e5 });
    const fHigh = reynoldsLossFactor({ re: 2e6 });
    assert.ok(fLow > fRef);
    assert.equal(fRef, 1.0);
    assert.ok(fHigh <= fRef);

    // 2. Deflexão e altura relativa (Δβ maior ou l̄ menor eleva perda)
    const baseLoss = computeCascadeProfileAndSecondaryLoss({
      zeta_profile_base: 0.04,
      chord_b: 0.04,
      blade_height_l: 0.08,
      deflection_deg: 65,
      reynolds_number: 2e5,
    });
    const highDefl = computeCascadeProfileAndSecondaryLoss({
      zeta_profile_base: 0.04,
      chord_b: 0.04,
      blade_height_l: 0.08,
      deflection_deg: 115,
      reynolds_number: 2e5,
    });
    const shortBlade = computeCascadeProfileAndSecondaryLoss({
      zeta_profile_base: 0.04,
      chord_b: 0.04,
      blade_height_l: 0.03,
      deflection_deg: 65,
      reynolds_number: 2e5,
    });
    assert.ok(highDefl.zeta_friction > baseLoss.zeta_friction);
    assert.ok(highDefl.zeta_secondary > baseLoss.zeta_secondary);
    assert.ok(shortBlade.zeta_secondary > baseLoss.zeta_secondary);

    // 3. Umidade enhanced: igual a baumann em x >= 0.95 e maior em x = 0.88
    const w96Baumann = StageLosses.wetness_loss(0.96, 0.96, 0.85, "baumann");
    const w96Enh = StageLosses.wetness_loss(0.96, 0.96, 0.85, "enhanced");
    assert.equal(w96Enh, w96Baumann);

    const w88Baumann = StageLosses.wetness_loss(0.88, 0.88, 0.85, "baumann");
    const w88Enh = StageLosses.wetness_loss(0.88, 0.88, 0.85, "enhanced");
    assert.ok(w88Enh > w88Baumann);
  });

  it("valida Fase 7: altura fixa h, bandagem/espigas, folgas térmicas, dinâmica do rotor, GD² e DXF", () => {
    // 1. Altura fixa h (modo verificação)
    const inlet = SteamProperties.from_pt(40e5, 440 + 273.15);
    const autoStage = Stage1DSolver.solve({
      inlet_state: inlet,
      P_out: 32e5,
      mass_flow: 40,
      rpm: 3000,
      d_mean: 0.95,
    });
    const fixedStage = Stage1DSolver.solve({
      inlet_state: inlet,
      P_out: 32e5,
      mass_flow: 40,
      rpm: 3000,
      d_mean: 0.95,
      fixed_blade_height_m: 0.05,
    });
    assert.equal(autoStage.heightMode, "auto");
    assert.equal(fixedStage.heightMode, "fixed");
    assert.ok(Math.abs(fixedStage.l2_mm - 50.0) < 1e-6);
    assert.notEqual(fixedStage.c2z_m_s, autoStage.c2z_m_s);

    // 2. Bandagem (ShroudSpec) e cisalhamento em espiga (inversamente proporcional a d²)
    const shSmall = evaluateShroudStress({
      shroud: { thickness_mm: 4, width_mm: 28, pitch_mm: 25, n_tenons_per_blade: 1, tenon_diameter_mm: 6 },
      dMeanM: 0.7,
      bladeHeightM: 0.08,
      rpm: 6000,
    });
    const shLarge = evaluateShroudStress({
      shroud: { thickness_mm: 4, width_mm: 28, pitch_mm: 25, n_tenons_per_blade: 1, tenon_diameter_mm: 12 },
      dMeanM: 0.7,
      bladeHeightM: 0.08,
      rpm: 6000,
    });
    assert.ok(shSmall.shroudCentrifugalForceN > 0);
    assert.ok(shSmall.tenonShearStressMPa! > 0);
    assert.ok(Math.abs(shSmall.tenonShearStressMPa! / shLarge.tenonShearStressMPa! - 4.0) < 1e-6);

    // 3. Folgas térmicas (aquecimento diferencial maior reduz δ_hot; alerta se δ_hot <= 0)
    const tcOk = evaluateThermalClearance({
      coldClearanceMm: 0.6,
      characteristicLengthMm: 400,
      rotorTempC: 420,
      casingTempC: 400,
    });
    const tcRub = evaluateThermalClearance({
      coldClearanceMm: 0.2,
      characteristicLengthMm: 400,
      rotorTempC: 480,
      casingTempC: 400,
    });
    assert.ok(tcRub.hotClearanceMm < tcOk.hotClearanceMm);
    assert.ok(tcRub.hotClearanceMm <= 0);
    assert.equal(tcRub.status, "critical");
    assert.ok(tcRub.alert?.includes("CRÍTICO"));

    // 4. Dinâmica do rotor (Nc1 diminui ao aumentar vão L ou massas) e GD² = 4J exato
    const dynShort = evaluateRotorDynamics({
      bearingSpanM: 1.2,
      shaftDiameterM: 0.22,
      nominalRpm: 6000,
      disks: [{ massKg: 120, axialPosM: 0.6, outerDiameterM: 0.65 }],
    });
    const dynLong = evaluateRotorDynamics({
      bearingSpanM: 1.8,
      shaftDiameterM: 0.22,
      nominalRpm: 6000,
      disks: [{ massKg: 120, axialPosM: 0.9, outerDiameterM: 0.65 }],
    });
    assert.ok(dynLong.firstLateralCriticalRpm < dynShort.firstLateralCriticalRpm);

    const inertia = computeRotorInertia({
      bearingSpanM: 1.5,
      shaftDiameterM: 0.2,
      stages: [
        { dMeanM: 0.6, bladeHeightM: 0.06, axialPosM: 0.5 },
        { dMeanM: 0.7, bladeHeightM: 0.1, axialPosM: 1.0 },
      ],
    });
    assert.ok(inertia.rotorMassKg > 0);
    assert.ok(Math.abs(inertia.gd2KgM2 - 4.0 * inertia.polarInertiaKgM2) < 1e-9);

    // 5. Exportação CSV e DXF (HEADER, ENTITIES, EOF)
    const dxf = exportProfileToDxf({
      code: "TEST-25A",
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 2 },
        { x: 20, y: 0 },
      ],
      arcs: [{ r: 5, cx: 10, cy: 1 }],
    });
    assert.ok(dxf.includes("HEADER"));
    assert.ok(dxf.includes("ENTITIES"));
    assert.ok(dxf.includes("LINE"));
    assert.ok(dxf.includes("ARC"));
    assert.ok(dxf.includes("EOF"));

    const csv = exportProfileToCsv({
      code: "TEST-25A",
      points: [{ x: 0, y: 0 }, { x: 10, y: 2 }],
    });
    assert.ok(csv.includes("POINT,1,0.0000,0.0000"));
  });

  it("exporta cascata montada em DXF R12 (layers STATOR/ROTOR/REF, escala com count, sem NaN)", () => {
    const sampleProfile = {
      code: "P-TEST",
      points: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 15, y: 5 },
        { id: 3, x: 30, y: 0 },
        { id: 4, x: 15, y: -2 },
      ],
      arcs: [{ id: "R1", r: 4, cx: 15, cy: 1, startAngleDeg: 0, endAngleDeg: 180 }],
    };

    const dxf1 = exportAssembledCascadeToDxf({
      stageLabel: "E1",
      stator: { profile: sampleProfile, count: 1, pitchMm: 28, staggerDeg: 12 },
      rotor: { profile: sampleProfile, count: 1, pitchMm: 26, staggerDeg: -10, mirrorY: true },
      axialGapMm: 5,
      includeReferenceLines: true,
      statorThroatMm: 9.5,
    });
    const dxf3 = exportAssembledCascadeToDxf({
      stageLabel: "E1",
      stator: { profile: sampleProfile, count: 3, pitchMm: 28, staggerDeg: 12 },
      rotor: { profile: sampleProfile, count: 3, pitchMm: 26, staggerDeg: -10, mirrorY: true },
      axialGapMm: 5,
      includeReferenceLines: true,
      statorThroatMm: 9.5,
    });

    for (const dxf of [dxf1, dxf3]) {
      assert.ok(dxf.includes("HEADER"));
      assert.ok(dxf.includes("TABLES"));
      assert.ok(dxf.includes("ENTITIES"));
      assert.ok(dxf.includes("EOF"));
      assert.ok(dxf.includes("\nSTATOR\n"));
      assert.ok(dxf.includes("\nROTOR\n"));
      assert.ok(dxf.includes("\nREF\n"));
      assert.ok(!dxf.includes("NaN"));
      assert.ok(!dxf.includes("Infinity"));
    }

    const countLayerEntities = (dxf: string, layer: string) =>
      (dxf.match(new RegExp(`\n8\n${layer}\n`, "g")) ?? []).length;

    assert.equal(countLayerEntities(dxf3, "STATOR"), 3 * countLayerEntities(dxf1, "STATOR"));
    assert.equal(countLayerEntities(dxf3, "ROTOR"), 3 * countLayerEntities(dxf1, "ROTOR"));
  });
});


describe("Sugestões quantitativas de dinâmica do rotor", () => {
  it("gera sugestão quantitativa coerente quando Nc1 está em faixa de atenção/crítica (6000 rpm vs 6722 rpm)", () => {
    const sug = computeRotorDynamicsSuggestion({
      nominalRpm: 6000,
      nc1Rpm: 6722,
    });
    assert.ok(sug !== null);
    assert.equal(sug!.targetRigidNc1Rpm, 7500);
    assert.equal(sug!.targetFlexibleNc1Rpm, 4200);
    assert.ok(
      Number.isFinite(sug!.spanReductionPct) &&
        sug!.spanReductionPct > 4 &&
        sug!.spanReductionPct < 7
    );
    assert.ok(
      Number.isFinite(sug!.shaftDiameterIncreasePct) &&
        sug!.shaftDiameterIncreasePct > 4 &&
        sug!.shaftDiameterIncreasePct < 7
    );
    assert.ok(sug!.summaryText.includes("7500 rpm"));
    assert.equal(
      computeRotorDynamicsSuggestion({ nominalRpm: 6000, nc1Rpm: 7600 }),
      null
    );
  });
});


describe("Distribuição de bocais (Boc. / n_nozzles) no Pré-Projeto Automático", () => {
  it("distribui Z1 de E1 entre 1, 2, 3 e 4 válvulas AP com soma exata e igual a injector_segments", () => {
    for (const valveCountHP of [1, 2, 3, 4] as const) {
      const prelim = generatePreliminaryDesign({
        P_in_pa: 42.68e5,
        T_in_k: 450 + 273.15,
        P_ex_pa: 2.5e5,
        m_dot_in_kg_s: 52.39,
        rpm: 6000,
        architecture: "action",
        valveCountHP,
      });

      const hpValves = prelim.suggestedValves?.hp.valves ?? [];
      assert.equal(hpValves.length, valveCountHP);

      const counts = hpValves.map((v) => v.recommended_geometry.n_nozzles ?? 0);
      for (const c of counts) {
        assert.ok(Number.isInteger(c) && c >= 1, `Esperado inteiro >= 1, obtido ${c}`);
      }

      const z1E1 = prelim.sections_geometry[0].cascade?.[0]?.blade_count_nozzle ?? null;
      const sumCounts = counts.reduce((acc, c) => acc + c, 0);
      if (z1E1 != null) {
        assert.equal(sumCounts, z1E1);
      }

      const segCounts = (prelim.injector_segments ?? []).map((s) => s.nozzle_count);
      assert.deepEqual(segCounts, counts);
    }
  });
});


describe("Ranqueamento automático de perfis por rendimento (profileOptimizer)", () => {
  const mkAirfoil = (
    id: number,
    code: string,
    componentType: "rotor" | "stator",
    chordMm: number,
    teMm: number,
    areaMm2: number,
    weightKgPerM: number
  ) => ({
    id,
    code,
    fullDesignation: code,
    kind: "parametric" as const,
    componentType,
    areaMm2,
    weightKgPerM,
    points: null,
    arcs: null,
    extraSpecs: { componentType, axialChordMm: chordMm, trailingEdgeMm: teMm },
  });

  const hg20 = {
    id: 1,
    code: "HG-20",
    family: "HG" as const,
    topWidthMm: 20,
    neck1WidthMm: 8,
    neck2WidthMm: null,
    totalHeightMm: 16,
    flankAngleDeg: null,
    grooveRoughnessRmaxUm: null,
    dimensions: null,
  };

  const tb32 = {
    id: 2,
    code: "TB32",
    family: "TB" as const,
    topWidthMm: 32,
    neck1WidthMm: 18,
    neck2WidthMm: 16,
    totalHeightMm: 28,
    flankAngleDeg: null,
    grooveRoughnessRmaxUm: null,
    dimensions: null,
  };

  it("escolhe o perfil de menor perda total (ζ) quando dois perfis passam mecanicamente", () => {
    const afThin = mkAirfoil(1, "25A-THIN", "rotor", 25, 0.4, 180, 1.4);
    const afThick = mkAirfoil(2, "25A-THICK", "rotor", 25, 2.2, 180, 1.4);

    const res = rankRotorProfileAndRootForStage(
      {
        dMeanM: 0.6,
        bladeHeightM: 0.05,
        rpm: 6000,
        tempC: 350,
        bladeMaterialId: "X20CrMo13",
        flowVelocityMs: 250,
        kinematicViscosity: 1.5e-6,
        alpha1Deg: 14,
        beta1Deg: 30,
        beta2Deg: 20,
        reaction: 0.1,
        minSafetyFactor: 1.5,
      },
      [afThick, afThin],
      [hg20, tb32]
    );

    assert.equal(res.winner?.airfoilCode, "25A-THIN");
    assert.equal(res.winner?.rootCode, "HG-20"); // mais compacto quando carga permite
    assert.equal(res.winner?.status, "ok");
  });

  it("seleciona próximo perfil viável se o mais eficiente falhar em FS_min, e migra de HG-20 para TB32 sob alta carga", () => {
    const afLightFail = mkAirfoil(1, "20A-FRAGILE", "rotor", 20, 0.3, 40, 2.8);
    const afStrong = mkAirfoil(2, "36A-STRONG", "rotor", 36, 1.2, 600, 1.8);

    const res = rankRotorProfileAndRootForStage(
      {
        dMeanM: 0.85,
        bladeHeightM: 0.16,
        rpm: 8000,
        tempC: 450,
        bladeMaterialId: "X20CrMo13",
        flowVelocityMs: 260,
        kinematicViscosity: 1.5e-6,
        alpha1Deg: 16,
        beta1Deg: 35,
        beta2Deg: 22,
        reaction: 0.15,
        minSafetyFactor: 1.5,
      },
      [afLightFail, afStrong],
      [hg20, tb32]
    );

    assert.equal(res.winner?.airfoilCode, "36A-STRONG");
    assert.equal(res.winner?.rootCode, "TB32");
  });

  it("ranqueia perfis de estator pela menor perda total (ζ)", () => {
    const st1 = mkAirfoil(10, "17UE40", "stator", 40, 0.5, 220, 1.7);
    const st2 = mkAirfoil(11, "17UE50-THICK", "stator", 50, 3.0, 260, 2.0);

    const res = rankStatorProfileForStage(
      {
        dMeanM: 0.65,
        bladeHeightM: 0.06,
        rpm: 6000,
        tempC: 380,
        bladeMaterialId: "X20CrMo13",
        flowVelocityMs: 320,
        kinematicViscosity: 1.5e-6,
        alpha1Deg: 15,
        beta1Deg: 30,
        beta2Deg: 20,
        reaction: 0.1,
      },
      [st2, st1]
    );

    assert.equal(res.winner?.airfoilCode, "17UE40");
    assert.equal(res.topCandidates.length, 2);
  });
});

describe("Gerador Paramétrico de Perfis (parametricProfile)", () => {
  const sampleInput = {
    componentType: "rotor" as const,
    dMeanM: 0.6725,
    bladeHeightM: 0.045,
    inletAngleDeg: 38,
    outletAngleDeg: 24,
    flowVelocityMs: 240,
    kinematicViscosity: 2.2e-6,
    mach: 0.55,
    trailingEdgeMm: 0.6,
    leadingEdgeRadiusMm: 1.4,
    chordRangeMm: [20, 50] as [number, number],
    pitchToChordRange: [0.62, 0.82] as [number, number],
  };

  it("optimizeCascadeParameters retorna Z >= 20, corda no intervalo e garganta O coerente", () => {
    const opt = optimizeCascadeParameters(sampleInput);
    assert.ok(opt.bladeCountZ >= 20, `Z esperado >= 20, obtido ${opt.bladeCountZ}`);
    assert.ok(
      opt.chordAxialMm >= 20 && opt.chordAxialMm <= 50,
      `chordAxialMm fora de [20, 50]: ${opt.chordAxialMm}`
    );
    const expectedPitchMm = (Math.PI * sampleInput.dMeanM * 1000) / opt.bladeCountZ;
    const expectedThroatMm =
      expectedPitchMm * Math.sin((sampleInput.outletAngleDeg * Math.PI) / 180);
    assert.ok(opt.throatMm > 0);
    assert.ok(
      Math.abs(opt.throatMm - expectedThroatMm) < 0.05,
      `throatMm=${opt.throatMm} vs esperado=${expectedThroatMm}`
    );
    assert.ok(Number.isFinite(opt.estimatedLossZeta) && opt.estimatedLossZeta > 0);
  });

  it("generateParametricAirfoilPoints gera contorno fechado com pontos finitos e espessura positiva", () => {
    const opt = optimizeCascadeParameters(sampleInput);
    const { points, camberPoints } = generateParametricAirfoilPoints({
      chordAxialMm: opt.chordAxialMm,
      inletMetalAngleDeg: opt.inletMetalAngleDeg,
      outletAngleDeg: opt.outletAngleDeg,
      trailingEdgeMm: opt.trailingEdgeMm,
      leadingEdgeRadiusMm: opt.leadingEdgeRadiusMm,
      nPointsPerSide: 20,
    });
    assert.ok(points.length >= 40);
    assert.equal(camberPoints.length, 21);
    for (const p of points) {
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
    }
    const ys = points.map((p) => p.y);
    assert.ok(Math.max(...ys) - Math.min(...ys) > 1.0, "Espessura do perfil deve ser positiva");
  });

  it("generateParametricProfile calcula sectionProps com área positiva e exporta DXF R12 válido", () => {
    const profile = generateParametricProfile(sampleInput);
    assert.ok(profile.sectionProps.areaMm2 > 0, "Área da seção deve ser > 0");
    assert.ok(profile.sectionProps.iMinMm4 > 0);
    assert.ok(profile.sectionProps.wMinMm3 > 0);

    const dxf = exportParametricProfileToDxf(profile);
    assert.ok(dxf.includes("SECTION"));
    assert.ok(dxf.includes("TABLES"));
    assert.ok(dxf.includes("PROFILE"));
    assert.ok(dxf.includes("CAMBER"));
    assert.ok(dxf.includes("REF"));
    assert.ok(dxf.includes("ENTITIES"));
    assert.ok(dxf.includes("ENDSEC"));
    assert.ok(dxf.includes("EOF"));
    assert.ok(!dxf.includes("NaN") && !dxf.includes("Infinity"));
  });
});

describe("Seletor de estratégia de perfil no Pré-Projeto (profileStrategy)", () => {
  const baseInput = {
    P_in_pa: 42e5,
    T_in_k: 450 + 273.15,
    P_ex_pa: 2.5e5,
    m_dot_in_kg_s: 35,
    rpm: 6000,
    architecture: "action" as const,
    includeValves: false,
  };

  it("profileStrategy: 'existing' seleciona apenas perfis do catálogo", () => {
    const res = generatePreliminaryDesign({
      ...baseInput,
      profileStrategy: "existing",
    });
    assert.equal(res.summary.profileStrategy, "existing");
    assert.ok((res.summary.stageProfileMeta?.length ?? 0) > 0);
    for (const meta of res.summary.stageProfileMeta ?? []) {
      assert.equal(meta.profileSource, "catalog");
      assert.equal(meta.generatedProfile, undefined);
    }
  });

  it("profileStrategy: 'new_parametric' gera perfis paramétricos com b, Z e O válidos", () => {
    const res = generatePreliminaryDesign({
      ...baseInput,
      profileStrategy: "new_parametric",
    });
    assert.equal(res.summary.profileStrategy, "new_parametric");
    const firstSec = res.sections_geometry[0];
    assert.ok(firstSec.profile_sources?.every((s) => s === "parametric"));
    assert.ok(firstSec.generated_profiles && firstSec.generated_profiles.length > 0);
    const gp = firstSec.generated_profiles[0];
    assert.ok(gp && gp.chordAxialMm > 0 && gp.bladeCountZ >= 20 && gp.throatMm > 0);
    const c0 = firstSec.cascade?.[0];
    assert.ok(c0 && (c0.chord_axial_mm ?? 0) > 0 && (c0.blade_count_rotor ?? 0) >= 20);
  });

  it("profileStrategy: 'auto' usa catálogo quando viável e cai para paramétrico quando inviável", () => {
    // Sem catálogo -> cai para paramétrico
    const resFallback = generatePreliminaryDesign({
      ...baseInput,
      profileStrategy: "auto",
      catalogAirfoils: [],
      bladeRoots: [],
    });
    assert.ok(
      resFallback.summary.stageProfileMeta?.every((m) => m.profileSource === "parametric")
    );

    // Com catálogo viável -> usa catálogo
    const resCatalog = generatePreliminaryDesign({
      ...baseInput,
      profileStrategy: "auto",
      catalogAirfoils: [
        {
          id: 1,
          code: "25A115",
          fullDesignation: "25A115",
          kind: "airfoil_coords",
          componentType: "rotor",
          areaMm2: 185,
          weightKgPerM: 1.43,
          axialChordMm: 25,
          throatMm: 12,
          trailingEdgeMm: 0.6,
          inletAngleDeg: 35,
          outletAngleDeg: 22,
          points: [],
          arcs: [],
          extraSpecs: {},
        },
      ],
      bladeRoots: [
        {
          id: 1,
          code: "TB-40",
          family: "TB",
          topWidthMm: 40,
          neck1WidthMm: 22,
          neck2WidthMm: 18,
          totalHeightMm: 35,
          flankAngleDeg: 30,
          grooveRoughnessRmaxUm: 6.3,
          dimensions: {},
        },
      ],
      bladeCombos: [
        {
          id: 1,
          label: "25A115 / TB-40",
          airfoilId: 1,
          rootId: 1,
          airfoilCode: "25A115",
          rootCode: "TB-40",
          defaultRootAxialWidthMm: 40,
        },
      ],
    });
    assert.ok(
      resCatalog.summary.stageProfileMeta?.every((m) => m.profileSource === "catalog")
    );
  });
});

describe("Vão entre mancais e diâmetros de mancais (Nc1)", () => {
  it("reduzir bearingSpanM eleva a 1ª velocidade crítica lateral Nc1", () => {
    const dynLong = evaluateRotorDynamics({
      bearingSpanM: 1.4,
      shaftDiameterM: 0.2,
      nominalRpm: 6000,
      disks: [{ massKg: 120, axialPosM: 0.7 }],
    });
    const dynShort = evaluateRotorDynamics({
      bearingSpanM: 1.15,
      shaftDiameterM: 0.2,
      nominalRpm: 6000,
      disks: [{ massKg: 120, axialPosM: 0.575 }],
    });
    assert.ok(
      dynShort.firstLateralCriticalRpm > dynLong.firstLateralCriticalRpm,
      `Nc1 curto (${dynShort.firstLateralCriticalRpm}) deve ser maior que longo (${dynLong.firstLateralCriticalRpm})`
    );
  });
});

describe("Sugestões quantitativas de Empuxo Axial e Torção do Eixo", () => {
  it("empuxo axial em Atenção/Crítico (100,5 kN / 120 kN = 83,75%) calcula acréscimo de AK e capacidade sugerida", () => {
    const netThrustKN = 211.0 - 110.5; // 100.5 kN
    const sug = computeAxialThrustSuggestion({
      netThrustKN,
      thrustCapacityKN: 120.0,
    });
    assert.ok(sug !== null);
    assert.ok(Math.abs(sug.utilizationPct - 83.75) < 0.01);
    assert.ok(Math.abs(sug.extraPistonKN - 22.5) < 0.1, `extraPistonKN=${sug.extraPistonKN}`);
    assert.ok(
      Math.abs(sug.suggestedBearingKN - 154.615) < 0.2,
      `suggestedBearingKN=${sug.suggestedBearingKN}`
    );
    assert.ok(sug.message.includes("22,5 kN"));
    assert.ok(sug.message.includes("155 kN"));
  });

  it("empuxo axial em faixa segura (<= 70%) retorna null", () => {
    const sug = computeAxialThrustSuggestion({
      netThrustKN: 72.0,
      thrustCapacityKN: 120.0,
    });
    assert.equal(sug, null);
  });

  it("torção do eixo com FS < 2,0 retorna aumento percentual cúbico coerente e FS >= 2,0 retorna null", () => {
    const sugOk = computeShaftTorsionSuggestion({
      safetyFactor: 2.1,
      currentDiameterMm: 200,
    });
    assert.equal(sugOk, null);

    const sugLow = computeShaftTorsionSuggestion({
      safetyFactor: 1.5,
      targetSafetyFactor: 2.0,
      currentDiameterMm: 200,
    });
    assert.ok(sugLow !== null);
    const expectedPct = (Math.cbrt(2.0 / 1.5) - 1) * 100;
    assert.ok(Math.abs(sugLow.diameterIncreasePct - expectedPct) < 1e-6);
    assert.ok(
      sugLow.suggestedDiameterMm != null &&
        Math.abs(sugLow.suggestedDiameterMm - 200 * Math.cbrt(2.0 / 1.5)) < 1e-6
    );
    assert.ok(sugLow.message.includes("FS ≥ 2,0"));
  });
});

describe("Sugestões quantitativas de Tensão na Raiz e Campbell", () => {
  it("computeBladeRootStressSuggestion retorna null em FS >= 1,5 e identifica componente dominante em FS < 1,5", () => {
    assert.equal(
      computeBladeRootStressSuggestion({
        safetyFactor: 1.8,
        centrifugalStressMPa: 120,
        bendingStressMPa: 40,
        status: "ok",
      }),
      null
    );

    const sugCf = computeBladeRootStressSuggestion({
      safetyFactor: 1.2,
      centrifugalStressMPa: 240,
      bendingStressMPa: 40,
      profileLabel: "25A115 / HG-20",
      status: "warning",
    });
    assert.ok(sugCf !== null);
    assert.equal(sugCf.dominantComponent, "centrifugal");
    assert.ok(Math.abs(sugCf.requiredStrengthIncreasePct - 25.0) < 0.01);
    assert.ok(sugCf.message.includes("HG → TB"));

    const sugBend = computeBladeRootStressSuggestion({
      safetyFactor: 1.0,
      centrifugalStressMPa: 50,
      bendingStressMPa: 200,
      rootAxialWidthMm: 25,
      status: "fail",
    });
    assert.ok(sugBend !== null);
    assert.equal(sugBend.dominantComponent, "bending");
    assert.ok(Math.abs(sugBend.requiredStrengthIncreasePct - 50.0) < 0.01);
    assert.ok(sugBend.estimatedRootWidthIncreasePct != null && sugBend.estimatedRootWidthIncreasePct > 20);
  });

  it("computeCampbellSuggestion retorna null quando tudo OK e identifica 6EO / NPF quando em risco", () => {
    const sugOk = computeCampbellSuggestion({
      nominalRpm: 6000,
      tripRpm: 6600,
      f1MinHz: 950,
      risks: [
        { excitationLabel: "6EO", excitationHz: 600, naturalHz: 950, marginPct: 58.3, status: "ok" },
      ],
    });
    assert.equal(sugOk, null);

    const sug6eo = computeCampbellSuggestion({
      nominalRpm: 6000,
      tripRpm: 6600,
      f1MinHz: 615,
      risks: [
        { excitationLabel: "5EO", excitationHz: 500, naturalHz: 615, marginPct: 23.0, status: "ok" },
        { excitationLabel: "6EO", excitationHz: 600, naturalHz: 615, marginPct: 2.5, status: "fail" },
      ],
    });
    assert.ok(sug6eo !== null);
    assert.equal(sug6eo.orderLabel, "6EO");
    assert.ok(sug6eo.direction === "raise" || sug6eo.direction === "lower");
    assert.ok(sug6eo.frequencyShiftPctNeeded > 0);
    assert.ok(sug6eo.message.includes("6EO"));

    const sugNpf = computeCampbellSuggestion({
      nominalRpm: 6000,
      tripRpm: 6600,
      f1MinHz: 2410,
      risks: [
        { excitationLabel: "NPF (24)", excitationHz: 2400, naturalHz: 2410, marginPct: 0.4, status: "fail" },
      ],
    });
    assert.ok(sugNpf !== null);
    assert.equal(sugNpf.orderLabel, "NPF (24)");
    assert.ok(sugNpf.message.includes("Z₁/Z₂"));
  });
});
