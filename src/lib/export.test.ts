import assert from "node:assert/strict";
import JSZip from "jszip";
import { buildCaeBundleZip } from "./exportCaeBundle";
import { computeLifeComparison, computeValveComparison } from "./turbine/revampSummary";
import { RevampComparator } from "../components/turbimax/RevampComparator";
import { defaultHpValves } from "../components/turbimax/ValveSizingPanel";
import { describe, it } from "node:test";

import {
  buildTurbineExcelWorkbook,
  exportTurbineToExcel,
} from "./exportExcel";
import { buildTurbinePdfReportData } from "./exportPdf";
import { buildPreliminaryBom } from "./exportProject";
import type { FullTurbineRequest, FullTurbineResponse } from "@/types/turbine";

const SAMPLE_REQ: FullTurbineRequest = {
  P_in_pa: 42.68e5,
  T_in_k: 450 + 273.15,
  P_ex_pa: 2.5e5,
  m_dot_in_kg_s: 52.39,
  rpm: 6000,
  extractions: [],
  sections_geometry: [
    {
      d_mean_m: [0.6725, 0.6],
      reaction: [0.05, 0.1],
      diameter_mode: "mean",
    },
  ],
  e_partial_first_stage: 0.86,
  blade_material_id: "X20CrMo13",
  shaft_material_id: "28CrMoNiV4-9",
};

const SAMPLE_DATA: FullTurbineResponse = {
  total_power_mw: 30.15,
  macro_power_mw: 30.15,
  exhaust_T_c: 143.5,
  exhaust_x: null,
  max_energy_balance_error_pct: 0.001,
  total_axial_thrust_kn: 45.2,
  max_centrifugal_stress_mpa: 120.5,
  rotorDynamics: {
    firstLateralCriticalRpm: 8400,
    firstTorsionalFreqHz: 185,
    firstTorsionalCriticalRpm: 11100,
    separationNominalPct: 40.0,
    separationTripPct: 27.3,
    status: "ok",
    regime: "subcritical",
    alerts: [],
  },
  rotorInertia: {
    rotorMassKg: 920,
    cgAxialMm: 610,
    polarInertiaKgM2: 32.5,
    gd2KgM2: 130.0,
  },
  stages: [
    {
      section: 1,
      stage_global: 1,
      d_mean_m: 0.6725,
      d_collar_m: 0.6425,
      diameter_mode: "mean",
      heightMode: "auto",
      l1_mm: 28,
      l2_mm: 30,
      u_m_s: 211.3,
      u_over_c0: 0.43,
      c1_m_s: 480,
      mach1: 0.72,
      w1_m_s: 270,
      beta1_deg: 24,
      w2_m_s: 260,
      c2_m_s: 110,
      alpha2_deg: 75,
      eta_blading: 0.82,
      eta_oi: 0.78,
      power_kw: 8200,
      P_out_bar: 22.58,
      T_out_c: 365,
      x_out: null,
      axial_thrust_kn: 18.4,
      centrifugal_stress_mpa: 95.0,
    },
    {
      section: 1,
      stage_global: 2,
      d_mean_m: 0.6,
      d_collar_m: 0.54,
      diameter_mode: "mean",
      heightMode: "fixed",
      l1_mm: 55,
      l2_mm: 60,
      u_m_s: 188.5,
      u_over_c0: 0.49,
      c1_m_s: 390,
      mach1: 0.62,
      w1_m_s: 210,
      beta1_deg: 28,
      w2_m_s: 220,
      c2_m_s: 105,
      alpha2_deg: 78,
      eta_blading: 0.87,
      eta_oi: 0.84,
      power_kw: 5400,
      P_out_bar: 15.2,
      T_out_c: 310,
      x_out: null,
      axial_thrust_kn: 12.1,
      centrifugal_stress_mpa: 120.5,
    },
  ],
  mollier_points: [],
  alerts: [],
};

describe("Exportação Excel (.xlsx) e PDF", () => {
  it("gera workbook Excel com 4 abas exatas, sem NaN/undefined e buffer não vazio", async () => {
    const wb = await buildTurbineExcelWorkbook(SAMPLE_REQ, SAMPLE_DATA, "TM35000A");
    const sheetNames = wb.worksheets.map((ws) => ws.name);
    assert.deepEqual(sheetNames, ["Resumo", "Estagios_1D", "Mecanica", "BOM_Preliminar"]);

    const expectedBom = buildPreliminaryBom(SAMPLE_REQ, SAMPLE_DATA);
    const bomSheet = wb.getWorksheet("BOM_Preliminar")!;
    // 1 linha de cabeçalho + N linhas de BOM
    assert.equal(bomSheet.rowCount, 1 + expectedBom.length);

    for (const ws of wb.worksheets) {
      ws.eachRow((row) => {
        row.eachCell((cell) => {
          const str = String(cell.value ?? "");
          assert.ok(!str.includes("NaN"), `Célula contém NaN na aba ${ws.name}`);
          assert.ok(!str.includes("undefined"), `Célula contém undefined na aba ${ws.name}`);
          assert.ok(!str.includes("Infinity"), `Célula contém Infinity na aba ${ws.name}`);
        });
      });
    }

    const buf = await exportTurbineToExcel(SAMPLE_REQ, SAMPLE_DATA, "TM35000A");
    assert.ok(buf.byteLength > 2000, `Buffer Excel muito pequeno: ${buf.byteLength} bytes`);
  });

  it("prepara dados do relatório PDF com BOM fiel e aviso para material typical", () => {
    const pdfData = buildTurbinePdfReportData(SAMPLE_REQ, SAMPLE_DATA, "TM35000A");
    const expectedBom = buildPreliminaryBom(SAMPLE_REQ, SAMPLE_DATA);
    assert.equal(pdfData.bomRows.length, expectedBom.length);
    assert.equal(pdfData.stageRows.length, SAMPLE_DATA.stages.length);
    assert.equal(pdfData.hasTypicalMaterial, true);
    assert.ok(pdfData.materialWarning && pdfData.materialWarning.includes("typical"));
  });
});

import { buildCfdExportPackage, formatCfdBoundaryCsv, formatCfdBoundaryJson } from "./turbine/exportCfd";

describe("CFD", () => {
  it("preserves missing outlet values across unit conversion and serialization", () => {
    const data = JSON.parse(JSON.stringify(SAMPLE_DATA));
    Object.assign(data.stages[0], { P_out_bar: null, T_out_c: null });
    const pkg = buildCfdExportPackage("Outlet", data, SAMPLE_REQ);
    const stage = JSON.parse(formatCfdBoundaryJson(pkg)).stages[0];
    const [header, row] = formatCfdBoundaryCsv(pkg).split("\r\n");
    for (const field of ["p2StaticBar", "t2StaticC", "p2StaticPa", "t2StaticK"]) {
      assert.equal(stage[field], null);
      assert.equal(row.split(",")[header.split(",").indexOf(field)], "");
    }
  });

  it("exports periodic geometry, SI units and nullable fields", () => {
    const pkg = buildCfdExportPackage('A,"B"', SAMPLE_DATA, {
      ...SAMPLE_REQ, sections_geometry: [{
        ...SAMPLE_REQ.sections_geometry[0], cascade: [{ blade_count_rotor: 60, blade_count_nozzle: NaN }],
      }],
    });
    const s = pkg.stages[0];
    assert.equal(s.sectorAngleRotorDeg, 6);
    assert.equal(s.pitchRotorMm, Math.PI * s.dMeanMm! / 60);
    assert.equal(s.z1, null);
    assert.equal(s.pitchStatorMm, null);
    assert.equal(s.ePartial, 0.86);
    assert.equal(s.p2StaticPa, SAMPLE_DATA.stages[0].P_out_bar * 1e5);
    assert.deepEqual(JSON.parse(formatCfdBoundaryJson(pkg)), pkg);
    const csv = formatCfdBoundaryCsv(pkg).split("\r\n");
    assert.equal(csv.length, pkg.stages.length + 1);
    assert.ok(csv[0].includes("sectorAngleRotorDeg"));
    assert.ok(csv[1].startsWith('"A,""B""",E1,'));
  });

  it("checks shock, compressibility and wet steam thresholds on both rows", () => {
    const physics = (mach1: number, mach2: number, x_out: number | null) =>
      buildCfdExportPackage("Test", { ...SAMPLE_DATA, stages: [
        { ...SAMPLE_DATA.stages[0], mach1, mach2, x_out },
      ] }, SAMPLE_REQ).stages[0].recommendedPhysics;
    assert.ok(physics(0.9, 0, null).transonicShockModel);
    assert.ok(physics(0, 0.9, null).transonicShockModel);
    assert.ok(!physics(0.899, 0.3, 0.98).transonicShockModel);
    assert.ok(physics(0, 0.3, null).compressible);
    assert.ok(!physics(0.29, 0, null).compressible);
    assert.ok(physics(0, 0, 0.979).wetSteamModel);
    assert.ok(!physics(0, 0, 0.98).wetSteamModel);
    assert.ok(!physics(0, 0, null).wetSteamModel);
  });
});

it("exports solved CFD states from the 1D API", async () => {
  const { POST } = await import("../app/api/v1/turbine/solve/route");
  const result = await POST(new Request("http://localhost/api/v1/turbine/solve", {
    method: "POST", body: JSON.stringify(SAMPLE_REQ),
  }));
  const data = await result.json();
  assert.equal(result.status, 200, data.detail);
  const { stages } = buildCfdExportPackage("API", data, SAMPLE_REQ);
  assert.deepEqual(stages.map(s => s.ePartial), [0.86, null]);
  assert.deepEqual(stages.map(s => s.turbulenceIntensityPct), [5, 4]);
  for (const s of stages) {
    for (const n of [s.p0InPa, s.t0InK, s.massFlowKgS, s.p1StaticPa, s.t1StaticK, s.reynolds1, s.mach2]) {
      assert.ok(n != null && Number.isFinite(n) && n > 0);
    }
  }
});

import { buildFeaExportPackage, formatFeaBoundaryCsv, formatFeaBoundaryJson } from "./turbine/exportFea";

describe("FEA", () => {
  it("checks thermal thresholds independently and serializes missing loads safely", () => {
    const checks = (input: number, output: number) => buildFeaExportPackage("Test", {
      ...SAMPLE_DATA, stages: [{ ...SAMPLE_DATA.stages[0], inletStaticK: input + 273.15, T_out_c: output }],
    }, SAMPLE_REQ).stages[0].recommendedChecks;
    assert.ok(checks(360, 340).creepRequired);
    assert.ok(!checks(359, 340).creepRequired);
    assert.ok(checks(400, 380).thermalTransientRequired);
    assert.ok(checks(390, 310).thermalTransientRequired);
    assert.ok(!checks(390, 311).thermalTransientRequired);
    const pkg = buildFeaExportPackage('A,"B"', SAMPLE_DATA, SAMPLE_REQ);
    const s = pkg.stages[0];
    assert.equal(s.sectorAngleRotorDeg, null);
    assert.equal(s.tangentialForceRuN, null);
    assert.equal(s.centrifugalForceN, null);
    assert.equal(s.creepLifeHours, null);
    assert.equal(s.thermalExpansionCoeff1e6K, null);
    assert.ok(s.recommendedChecks.notchFactorWarning);
    assert.deepEqual(JSON.parse(formatFeaBoundaryJson(pkg)), pkg);
    const csv = formatFeaBoundaryCsv(pkg).split("\r\n");
    assert.equal(csv.length, 3);
    assert.ok(csv[0].includes("thermalTransientRequired"));
    assert.ok(csv[1].startsWith('"A,""B""",E1,'));
  });

  it("uses the solved loads, TB section and specified rotor count", async () => {
    const { POST } = await import("../app/api/v1/turbine/solve/route");
    const req: FullTurbineRequest = {
      ...SAMPLE_REQ, sections_geometry: [{
        ...SAMPLE_REQ.sections_geometry[0],
        profile_ref: [{ type: "32A115", size: 32, fixationTB25: 25 }, null],
        cascade: [{ blade_count_rotor: 60 }, null],
      }],
    };
    const result = await POST(new Request("http://localhost/api/v1/turbine/solve", {
      method: "POST", body: JSON.stringify(req),
    }));
    const data = await result.json();
    assert.equal(result.status, 200, data.detail);
    const vibration = buildForcedVibrationExportPackage("Test", data, req);
    const modal = vibration.stages[0];
    assert.ok(modal.f1MinHz! > 0 && modal.f1MaxHz! >= modal.f1MinHz!);
    assert.ok(modal.f1MaxTripHz! > modal.f1MaxHz!);
    assert.equal(modal.hcfStatus, data.stages[0].bladeStress.fatigue.status);
    assert.ok(Number.isFinite(modal.goodmanAllowableAlternatingMPa));
    assert.deepEqual(JSON.parse(formatForcedVibrationJson(vibration)), vibration);
    const pkg = buildFeaExportPackage("Test", data, req);
    assert.deepEqual(JSON.parse(formatFeaBoundaryJson(pkg)), pkg);
    const [s, next] = pkg.stages;
    assert.equal(s.sectorAngleRotorDeg, 6);
    assert.equal(s.fixationCode, "TB25");
    assert.equal(s.rootAxialWidthMm, 25);
    assert.equal(s.rootSecondNeckWidthMm, 8.75);
    assert.equal(s.rootFlankAngleDeg, 14);
    assert.ok(s.recommendedChecks.toothContactAnalysis);
    for (const n of [s.areaMm2, s.iMinMm4, s.massPerMeterKgM, s.elasticModulusAtTempGPa,
      s.rotorDensityKgM3, s.centrifugalForceN, s.bendingMomentNm, s.safetyFactor, s.fatigueGoodmanRatio]) {
      assert.ok(n != null && Number.isFinite(n) && n > 0);
    }
    assert.ok(Math.abs(s.tangentialForceRuN! * 60 - s.tangentialForceRuTotalN!) < 1e-6);
    assert.ok(Math.abs(s.axialForceRaN! * 60 - s.axialForceRaTotalN!) < 1e-6);
    assert.equal(next.axialForceRaN, null);
    assert.ok(Number.isFinite(next.axialForceRaTotalN));
    assert.equal(next.tSteamInC, data.stages[1].inletStaticK - 273.15);
  });
});

import {
  buildRotordynamicsExportPackage,
  formatRotordynamicsCsv,
  formatRotordynamicsJson,
} from "./turbine/exportRotordynamics";

describe("Rotordynamics", () => {
  it("exports global data, safe nulls and per-stage rows", () => {
    const pkg = buildRotordynamicsExportPackage('Rotor "A", B', SAMPLE_DATA, SAMPLE_REQ);
    assert.equal(pkg.flywheelGD2_kgm2, 4 * pkg.polarInertiaJ_kgm2!);
    assert.equal(pkg.tripRpm, 6600);
    assert.ok(pkg.tripRpmEstimated);
    assert.equal(pkg.minContinuousRpm, null);
    assert.equal(pkg.disks[0].radialClearanceHotMm, null);
    assert.equal(pkg.disks[0].estimatedBladeRingMassKg, null);
    assert.equal(pkg.disks[0].axialForceRaN, 18400);
    assert.deepEqual(JSON.parse(formatRotordynamicsJson(pkg)), pkg);
    const csv = formatRotordynamicsCsv(pkg).split("\r\n");
    assert.equal(csv.length, 3);
    assert.ok(csv[0].includes("diskPolarInertiaKgM2"));
    assert.ok(csv[1].startsWith('"Rotor ""A"", B",'));
    const missing = buildRotordynamicsExportPackage("legacy", {
      ...SAMPLE_DATA, rotorDynamics: undefined, rotorInertia: undefined,
      stages: [{ ...SAMPLE_DATA.stages[0], axial_thrust_kn: NaN }],
    }, SAMPLE_REQ);
    assert.equal(missing.disks[0].axialForceRaN, null);
    assert.equal(missing.flywheelGD2_kgm2, null);
    assert.deepEqual(JSON.parse(formatRotordynamicsJson(missing)), missing);
  });

  it("screens pressure and speed independently and uses continuous limits instead of trip", () => {
    function flags(rpm: number, bar: number, critical: number) {
      const pkg = buildRotordynamicsExportPackage("Test", {
        ...SAMPLE_DATA, rotorDynamics: { ...SAMPLE_DATA.rotorDynamics!, firstLateralCriticalRpm: critical },
      }, { ...SAMPLE_REQ, rpm, P_in_pa: bar * 1e5,
        rotor_dynamics: { tripRpm: 5500, minContinuousRpm: 3000, maxContinuousRpm: 4800 } });
      assert.equal(pkg.tripRpm, 5500);
      assert.equal(pkg.tripRpmEstimated, false);
      return pkg.api612Checks.unbalanceAndStabilityFlags;
    }
    assert.ok(flags(4500, 39, 6000).checkSubsynchronousStability);
    assert.ok(flags(4400, 40, 6000).checkSubsynchronousStability);
    assert.ok(!flags(4499, 39, 6000).checkSubsynchronousStability);
    assert.ok(flags(4400, 39, 2250).checkLateralCritical);
    assert.ok(flags(4400, 39, 6000).checkLateralCritical);
    assert.ok(!flags(4400, 39, 6001).checkLateralCritical);
    assert.ok(!flags(4400, 39, 2249).checkLateralCritical);
  });

  it("reconciles solved disks with shaft inertia and keeps clearances at the ends", async () => {
    const { POST } = await import("../app/api/v1/turbine/solve/route");
    const req: FullTurbineRequest = { ...SAMPLE_REQ, sections_geometry: [{
      d_mean_m: [0.67,0.64,0.6], reaction: [0.05,0.1,0.1],
      profile_ref: [{ type: "32A115", size: 32, fixationTB25: 25 }, null, null],
      cascade: [{ blade_count_rotor: 60 }, null, null],
    }] };
    const result = await POST(new Request("http://localhost/api/v1/turbine/solve", {
      method: "POST", body: JSON.stringify(req),
    }));
    const data = await result.json();
    assert.equal(result.status, 200, data.detail);
    const pkg = buildRotordynamicsExportPackage("API",data,req);
    const [a,b,c] = pkg.disks;
    assert.ok(a.estimatedBladeRingMassKg! > 0);
    assert.equal(a.radialClearanceColdMm, 0.6);
    assert.equal(b.radialClearanceHotMm, null);
    assert.equal(c.radialClearanceHotMm, data.thermalClearances[1].hotClearanceMm);
    const r = pkg.shaftDiameterMm! / 2000;
    const shaftMass = Math.PI * r*r * pkg.bearingSpanMm! / 1000 * 7850;
    const j = pkg.disks.reduce((sum,d)=>sum+d.diskPolarInertiaKgM2!, shaftMass*r*r/2);
    assert.ok(Math.abs(j-pkg.polarInertiaJ_kgm2!) < 1e-9);
    assert.equal(pkg.flywheelGD2_kgm2, data.rotorInertia.gd2KgM2);
    assert.deepEqual(JSON.parse(formatRotordynamicsJson(pkg)), pkg);
  });

  it("exports user bearing_span_mm and front/rear journal diameters and clears them from bearingInputsNeeded", () => {
    const reqWithBearings: FullTurbineRequest = {
      ...SAMPLE_REQ,
      bearing_span_mm: 1150,
      front_journal_diameter_mm: 180,
      rear_journal_diameter_mm: 210,
    };
    const pkg = buildRotordynamicsExportPackage("Mancais", SAMPLE_DATA, reqWithBearings);
    assert.equal(pkg.bearingSpanMm, 1150);
    assert.equal(pkg.bearingSpanEstimated, false);
    assert.equal(pkg.frontJournalDiameterMm, 180);
    assert.equal(pkg.rearJournalDiameterMm, 210);
    assert.equal(pkg.shaftDiameterMm, 195);
    assert.ok(!pkg.api612Checks.bearingInputsNeeded.includes("bearingSpanMm"));
    assert.ok(!pkg.api612Checks.bearingInputsNeeded.includes("journalDiameterMm"));
  });
});

import {
  buildForcedVibrationExportPackage,
  formatForcedVibrationCsv,
  formatForcedVibrationJson,
} from "./turbine/exportForcedVibration";

describe("Forced vibration", () => {
  it("keeps missing modal and nozzle data null and exports the six shaft orders", () => {
    const pkg = buildForcedVibrationExportPackage("Test", SAMPLE_DATA, SAMPLE_REQ);
    const [first, second] = pkg.stages;
    assert.equal(first.fShaftNominalHz, 100);
    assert.equal(first.fShaftTripHz, 110);
    assert.ok(first.tripRpmEstimated);
    assert.deepEqual(first.harmonics.shaft.map(h => h.nominalHz), [100,200,300,400,500,600]);
    assert.equal(first.z1, null);
    assert.equal(first.harmonics.npf.nominalHz, null);
    assert.equal(first.harmonics.admission[0].order, null);
    assert.equal(first.f1MinHz, null);
    assert.equal(first.resonanceChecks.minMarginPct, null);
    assert.ok(first.recommendedChecks.partialAdmissionExcitation);
    assert.ok(!second.recommendedChecks.partialAdmissionExcitation);
    assert.deepEqual(JSON.parse(formatForcedVibrationJson(pkg)), pkg);
  });

  it("exports active injector orders, NPF, nodal diameter and consistent CSV columns", () => {
    const pkg = buildForcedVibrationExportPackage("Test", {
      ...SAMPLE_DATA, stages: SAMPLE_DATA.stages.map((s,i)=>({
        ...s, mach1:i===0?0.4:0.9,
        admission:i===0?{e:0.65,activeSegments:3,activeEdges:6,activeArcMm:1000,edgeFraction:0.1}:undefined,
      })),
    }, {
      ...SAMPLE_REQ, rotor_dynamics:{tripRpm:7200},
      injector_segments:[12,12,6,6].map(nozzle_count=>({nozzle_count})),
      sections_geometry:[{...SAMPLE_REQ.sections_geometry[0],
        cascade:[{blade_count_nozzle:36,blade_count_rotor:71},null]}],
    });
    const [a,b]=pkg.stages;
    assert.equal(a.tripRpmEstimated,false);
    assert.equal(a.harmonics.npf.nominalHz,3600);
    assert.equal(a.harmonics.npf.tripHz,4320);
    assert.equal(a.resonanceChecks.npfNodalDiameter,35);
    assert.ok(a.resonanceChecks.safeDiagramRecommended);
    assert.equal(a.injectorSegments,"12 / 12 / 6 / 6");
    assert.deepEqual(a.harmonics.admission.map(h=>h.nominalHz),[300,600,900]);
    assert.equal(b.injectorSegments,null);
    assert.equal(b.harmonics.admission[0].nominalHz,null);
    assert.ok(a.recommendedChecks.acousticInteractionCheck && b.recommendedChecks.acousticInteractionCheck);
    const rows=formatForcedVibrationCsv(pkg).split("\r\n").map(row=>row.split(","));
    assert.equal(rows.length,3);
    assert.ok(rows.every(row=>row.length===rows[0].length));
    assert.equal(rows[1][rows[0].indexOf("NPFNominalHz")],"3600");
    assert.equal(rows[2][rows[0].indexOf("NPFNominalHz")],"");
  });

  it("detects a 6EO crossing between nominal and trip and clears it at lower speed", () => {
    const data={...SAMPLE_DATA,stages:[{...SAMPLE_DATA.stages[0],l2_mm:100,d_collar_m:0.5725}]};
    const stage=(rpm:number)=>buildForcedVibrationExportPackage("Test",data,{
      ...SAMPLE_REQ,rpm,sections_geometry:[{d_mean_m:[0.6725],reaction:[0.05],
        profile_ref:[{type:"32A115",size:32,fixationTB25:25}]}],
    }).stages[0];
    const reference=stage(6000);
    const staticSquared=reference.f1MinHz! ** 2 - 1.8 * 100 ** 2;
    const crossingRpm=60*Math.sqrt(staticSquared/(36-1.8));
    const near=stage(crossingRpm/1.05);
    assert.ok(near.f1MinHz! > near.harmonics.shaft[5].nominalHz!);
    assert.ok(near.f1MinTripHz! < near.harmonics.shaft[5].tripHz!);
    assert.equal(near.resonanceChecks.nearestHarmonicOrder,"6EO");
    assert.equal(near.resonanceChecks.minMarginPct,0);
    assert.ok(near.recommendedChecks.harmonicResponseRequired);
    const far=stage(crossingRpm/2);
    assert.ok(far.resonanceChecks.minMarginPct! > 10);
    assert.ok(!far.recommendedChecks.harmonicResponseRequired);
  });
});

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HpFlowNotice, hpFlowBalance, resizeHpValves } from "../components/turbimax/HpFlowNotice";

describe("Revamp", () => {
  const panel = (flow_t_h: number) => ({
    profileMode: "custom" as const, mode: "evaluate" as const,
    pInBar: 42, tInC: 450, pDownBar: null, cTarget: 55, cAlert: 70, maxDpPct: 5,
    nozzleEnabled: false, nozzleName: "", nozzleIdMm: 250, nozzleVelLimit: 55,
    valves: [{...defaultHpValves("Modelo 1", SAMPLE_REQ)[0], flow_t_h}],
  });
  const base = {...SAMPLE_REQ, m_dot_in_kg_s: 50,
    extractions: [{pressure_pa: 10e5, mass_flow_kg_s: 10}],
    valveSizingState: {hp: panel(180), lp: panel(144)}};
  const current = {...base, m_dot_in_kg_s: 55};

  it("detects AP and BP deficits and rising pressure loss", () => {
    const [hp, lp] = computeValveComparison(base, current,
      {hp: {weighted_dp_rel: 0.03, max_velocity_m_s: 44}},
      {hp: {weighted_dp_rel: 0.04, max_velocity_m_s: 60}});
    for (const row of [hp, lp]) {
      assert.equal(row.before?.status, "OK");
      assert.equal(row.after?.status, "Déficit");
      assert.equal(row.after?.delta, -18);
      assert.ok(row.deficitAlert);
    }
    assert.ok(hp.pressureAlert);
    assert.equal(hp.after?.velocity, 60);
    assert.equal(lp.after?.dpPct, null);
    assert.equal(computeValveComparison(base, {...base, valveSizingState: {hp: panel(176.4)}})[0].deficitAlert, false);
  });

  it("matches global stages, suppresses cold creep and flags life and HCF degradation", () => {
    const stage = (temp: number, hours: number, status: "ok" | "fail") => ({
      ...SAMPLE_DATA.stages[0], T_out_c: temp, bladeStress: {
        usedCatalog: true, bladeMassKg: 1, centrifugalForceN: 1, combinedStressMPa: 50,
        creep: {ruptureHours: hours, larsonMillerP: 20000, allowableCreepMPa: 80, lifeFractionPct: 10, status},
        fatigue: {alternatingStressMPa: 10, goodmanSafetyFactor: 2, status},
      },
    });
    const [hot, cold] = computeLifeComparison([stage(350,100000,"ok")],
      [{...stage(349,50000,"ok"), stage_global: 2}, stage(400,80000,"fail")]);
    assert.ok(hot.lifeAlert && hot.statusAlert);
    assert.equal(hot.before.larsonMillerP, 20000);
    assert.equal(hot.after.goodmanRatio, 0.5);
    assert.equal(cold.after.creepLifeHours, null);
    assert.equal(cold.before.goodmanRatio, null);
  });

  it("renders the comparator with custom panels and legacy cases", () => {
    for (const req of [current, SAMPLE_REQ]) {
      const html = renderToStaticMarkup(createElement(RevampComparator, {
        baseline: {label:"Base", capturedAt:"12:00", req: req === current ? base : SAMPLE_REQ, data:SAMPLE_DATA},
        currentReq:req, currentData:SAMPLE_DATA,
        onFreezeBaseline() {}, onClearBaseline() {}, onRestoreBaseline() {},
      }));
      assert.match(html, /Vida e integridade/);
      assert.match(html, /N\/A/);
      assert.equal(html.includes("OK → Déficit"), req === current);
      assert.doesNotMatch(html, /NaN|undefined|Infinity/);
    }
  });
});

describe("HP valve capacity", () => {
  const pair = [{name:"V1",flow_t_h:66.01},{name:"V2",flow_t_h:66.01}];
  const render = (rows: typeof pair, targetTH: number) => renderToStaticMarkup(
    createElement(HpFlowNotice, { rows, targetTH, onAdd: () => {}, onResize: () => {} })
  );

  it("shows the exact deficit and clears it for either correction", () => {
    const html = render(pair, 186.30);
    assert.ok(html.includes("132,02 / 186,30 t/h — déficit de 54,28 t/h (-29,1%)"), html);
    assert.ok(html.includes("Redimensionar restantes"));
    assert.ok(html.includes("Adicionar haste"));
    const balance = hpFlowBalance(pair, 186.30)!;
    assert.equal(balance.missingFlowTH, 54.28);
    const resized = resizeHpValves(pair, balance.targetTotalFlowTH);
    assert.deepEqual(resized.map(v => v.flow_t_h), [93.15, 93.15]);
    assert.equal(render(resized, 186.30), "");
    assert.equal(render([...pair, {name:"V3", flow_t_h:balance.missingFlowTH}],186.30), "");
  });

  it("respects the 2% and 10% thresholds and distributes rounding cents", () => {
    const notice = (flow_t_h:number) => render([{name:"V1",flow_t_h}],100);
    assert.equal(notice(98), "");
    assert.equal(notice(102), "");
    assert.ok(notice(97.99).includes("Adicionar haste"));
    assert.ok(notice(110).includes("excesso"));
    assert.ok(!notice(110).includes("sobredimensionada"));
    assert.ok(notice(110.01).includes("sobredimensionada"));
    assert.ok(!notice(110.01).includes("<button"));
    assert.equal(render(pair,0), "");
    assert.equal(render([],100), "");
    assert.deepEqual(resizeHpValves([...pair,pair[0]],100).map(v=>v.flow_t_h),[33.34,33.33,33.33]);
  });
});

import { syncHpAdmission } from "./turbine/syncHpAdmission";

describe("HP valves and E1 admission", () => {
  const pair = ["V1","V2"].map(name => ({name, max_flow_kg_s:66.01/3.6, n_nozzles:12}));
  const previous = [12,12,6,6].map((nozzle_count,i) => ({valve_label:"V"+(i+1),nozzle_count}));
  const request: FullTurbineRequest = {
    ...SAMPLE_REQ, injector_segments:previous,
    sections_geometry:[{...SAMPLE_REQ.sections_geometry[0], cascade:[
      {blade_count_nozzle:36, blade_count_rotor:60, chord_axial_mm:32},
      {blade_count_nozzle:42, stator_role:"diaphragm"},
    ]}],
  };

  it("syncs 4 to 2 through solve, CFD and vibration without mutating other stages",async()=>{
    const {request:next,changed,counts,z1}=syncHpAdmission(request,pair);
    assert.ok(changed);
    assert.deepEqual(counts,[12,12]);
    assert.equal(z1,24);
    assert.deepEqual(next.injector_segments,previous.slice(0,2));
    assert.equal(next.e_partial_first_stage,request.e_partial_first_stage);
    assert.deepEqual(next.sections_geometry[0].cascade?.[0],{
      blade_count_nozzle:24,blade_count_rotor:60,chord_axial_mm:32,stator_role:"injector_segment",
    });
    assert.equal(next.sections_geometry[0].cascade?.[1],request.sections_geometry[0].cascade?.[1]);
    assert.equal(request.sections_geometry[0].cascade?.[0]?.blade_count_nozzle,36);
    assert.equal(syncHpAdmission(next,pair).changed,false);
    const { POST }=await import("../app/api/v1/turbine/solve/route");
    const response=await POST(new Request("http://localhost/api/v1/turbine/solve",{
      method:"POST",body:JSON.stringify(next),
    }));
    const data=await response.json();
    assert.equal(response.status,200,data.detail);
    assert.equal(data.stages[0].admission.activeSegments,2);
    const [first,second]=buildCfdExportPackage("AP",data,next).stages;
    assert.equal(first.z1,24);
    assert.equal(first.sectorAngleStatorDeg,15);
    assert.equal(first.pitchStatorMm,Math.PI*first.dMeanMm!/24);
    assert.ok(Math.abs(first.ePartial!-0.86)<1e-9);
    assert.equal(second.z1,42);
    assert.equal(second.ePartial,null);
    const [e1,e2]=buildForcedVibrationExportPackage("AP",data,next).stages;
    assert.equal(e1.injectorSegments,"12 / 12");
    assert.equal(e1.harmonics.npf.nominalHz,2400);
    assert.ok(e1.recommendedChecks.partialAdmissionExcitation);
    assert.equal(e2.injectorSegments,null);
  });

  it("allocates the exact reference count by flow and rejects impossible counts",()=>{
    const valves=[{name:"V1",max_flow_kg_s:3,n_nozzles:12},{name:"V2",max_flow_kg_s:1}];
    assert.deepEqual(syncHpAdmission(request,valves).counts,[27,9]);
    const other={...SAMPLE_REQ,injector_segments:previous,sections_geometry:[...SAMPLE_REQ.sections_geometry,...SAMPLE_REQ.sections_geometry]};
    const result=syncHpAdmission(other,[...valves,{name:"V3",max_flow_kg_s:0.001}]);
    assert.deepEqual(result.counts,[26,9,1]);
    assert.equal(result.request.sections_geometry[1],other.sections_geometry[1]);
    assert.throws(()=>syncHpAdmission(SAMPLE_REQ,valves));
    assert.throws(()=>syncHpAdmission(request,[{...pair[0],n_nozzles:0}]));
    assert.throws(()=>syncHpAdmission(request,[{...pair[0],max_flow_kg_s:NaN}]));
    assert.throws(()=>syncHpAdmission(request,[pair[0],pair[0]]));
    assert.throws(()=>syncHpAdmission({...SAMPLE_REQ,injector_segments:[{nozzle_count:1}]},valves));
  });

  it("keeps pitch and divider by valve label and excludes inactive valves",()=>{
    const pitched={...request,injector_segments:previous.map(s=>({...s,pitch_mm:30,divider_width_mm:2}))};
    const result=syncHpAdmission(pitched,[{...pair[0],max_flow_kg_s:0},pair[1]]);
    assert.deepEqual(result.request.injector_segments,[pitched.injector_segments[1]]);
    assert.ok(Math.abs(result.request.e_partial_first_stage-358/(Math.PI*672.5))<1e-10);
    assert.deepEqual(JSON.parse(JSON.stringify(result.request)),result.request);
  });
});

import {
  campbellForStage, cycleDownstreamBar, nozzleDesign, stodolaInputs, syncOperatingPoint, valveTargetTH,
} from "./turbine/cycleSync";
import { CampbellChart } from "../components/turbimax/charts/CampbellChart";

describe("Inspector cycle synchronization", () => {
  const initial: FullTurbineRequest = {
    ...SAMPLE_REQ, sections_geometry: [{ ...SAMPLE_REQ.sections_geometry[0],
      profile_ref:[{type:"32A115", size:32, fixationTB25:25},null],
      cascade:[{blade_count_nozzle:24},null] }],
  };
  const changed = { ...initial, rpm: 6600, P_in_pa: 46e5, T_in_k: 753.15,
    P_ex_pa: 3e5, m_dot_in_kg_s: 55 };
  const post = (payload: unknown) => new Request("http://localhost/test", {
    method:"POST",body:JSON.stringify(payload),
  });

  it("reopens a single solved CAE snapshot with and without CAD", async () => {
    const { POST } = await import("../app/api/v1/turbine/solve/route");
    for (const withCad of [true, false]) {
      const geometry: FullTurbineRequest = {...changed, sections_geometry: [{
        ...changed.sections_geometry[0],
        cascade: [{blade_count_nozzle: 24, blade_count_rotor: 60,
          stator_profile_code: withCad ? "25A115" : undefined}, null],
      }]};
      const result = await POST(post(geometry));
      const response = await result.json();
      assert.equal(result.status, 200, response.detail);
      const bundle = await buildCaeBundleZip({projectName: "Teste / São", response, geometry,
        timestampIso: "2027-01-01T12:34:00Z"});
      assert.equal(bundle.filename, "SteamSize_CAE_Teste_Sao_20270101_1234.zip");
      const zip = await JSZip.loadAsync(bundle.blobOrBuffer, {checkCRC32: true});
      const read = async (path: string) => JSON.parse(await zip.file(path)!.async("string"));
      const manifest = await read("manifest.json");
      assert.deepEqual(manifest, bundle.manifest);
      assert.ok(zip.file("README.txt"));
      assert.equal(manifest.files.length, Object.keys(zip.files).length);
      for (const {path, sizeBytes} of bundle.manifest.files) {
        assert.equal((await zip.file(path)!.async("uint8array")).length, sizeBytes);
      }
      const [fluid, fea, rotor, vibration] = await Promise.all([
        "01_cfd/cfd_boundaries", "02_fea/fea_boundaries",
        "03_rotordynamics/rotordynamics", "04_forced_vibration/forced_vibration",
      ].map(path => {
        assert.ok(zip.file(path + ".csv"));
        return read(path + ".json");
      }));
      assert.equal(manifest.rpm, geometry.rpm);
      assert.equal(manifest.rpm, rotor.nominalRpm);
      assert.equal(manifest.massFlowKgS, geometry.m_dot_in_kg_s);
      assert.equal(manifest.massFlowKgS, fluid.stages[0].massFlowKgS);
      assert.equal(manifest.totalStages, response.stages.length);
      for (const rows of [fluid.stages, fea.stages, rotor.disks, vibration.stages]) {
        assert.equal(rows.length, manifest.totalStages);
      }
      for (const [i, stage] of bundle.manifest.stages.entries()) {
        for (const row of [fluid.stages[i], vibration.stages[i]]) {
          assert.equal(row.z1, stage.z1);
          assert.equal(row.z2, stage.z2);
        }
        assert.equal(fea.stages[i].rpm, manifest.rpm);
        assert.equal(fluid.stages[i].rpm, manifest.rpm);
        assert.equal(vibration.stages[i].nominalRpm, manifest.rpm);
        assert.equal(rotor.disks[i].z2, stage.z2);
        assert.equal(fea.stages[i].z2, stage.z2);
      }
      const cad = "05_cad/cascade_assembled.dxf";
      assert.equal(Boolean(zip.file(cad)), withCad, JSON.stringify(manifest.skippedFiles));
      if (withCad) assert.match(await zip.file(cad)!.async("string"), /AC1009/);
      else assert.equal(manifest.skippedFiles[0].path, cad);
    }
  });

  it("uses the same solved cycle for Campbell, CFD, FEA, rotordynamics and forced vibration", async () => {
    const {POST} = await import("../app/api/v1/turbine/solve/route");
    for (const req of [initial, changed]) {
      const response = await POST(post(req));
      const data = await response.json();
      assert.equal(response.status,200,data.detail);
      const modal = campbellForStage(req,data.stages[0]);
      assert.ok(modal);
      const tripRpm = req.rpm * 11 / 10;
      const html = renderToStaticMarkup(createElement(CampbellChart, {
        data:modal, nominalRpm:req.rpm,tripRpm,
      }));
      assert.ok(html.includes(String(req.rpm)) && html.includes(String(tripRpm)));
      assert.ok(html.includes("NPF (24)"));
      const vibration = buildForcedVibrationExportPackage("test",data,req).stages[0];
      assert.equal(vibration.fShaftNominalHz,req.rpm/60);
      assert.equal(vibration.f1MinHz,modal.f1MinNominalHz);
      assert.equal(vibration.harmonics.npf.nominalHz,modal.risksAtNominal.at(-1)?.excitationHz);
      const rotor = buildRotordynamicsExportPackage("test",data,req);
      assert.equal(rotor.omegaNominalRadS,req.rpm*Math.PI/30);
      assert.equal(rotor.tripRpm,tripRpm);
      const cfd = buildCfdExportPackage("test",data,req).stages;
      const fea = buildFeaExportPackage("test",data,req).stages;
      assert.equal(cfd[0].rpm,req.rpm);
      assert.equal(cfd[0].massFlowKgS,req.m_dot_in_kg_s);
      assert.equal(cfd.at(-1)?.p2StaticPa,req.P_ex_pa);
      assert.equal(fea[0].rpm,req.rpm);
      assert.ok(Math.abs(fea[0].tSteamInC!-(req.T_in_k-273.15))<0.01);
      assert.ok(Math.abs(fea[0].pSteamInBar!-req.P_in_pa/1e5)<0.01);
    }
  });

  it("updates design and operating boundaries for all nozzle profiles and Stodola", async () => {
    const nozzle=await import("../app/api/v1/offdesign/nozzle-governing/route");
    const stodola=await import("../app/api/v1/offdesign/stodola/route");
    for(const req of [initial,changed]){
      for(const mode of ["modelo_1","modelo_2","custom"] as const){
        const base=nozzleDesign(req,mode);
        assert.equal(base.P_in_design_pa,req.P_in_pa);
        assert.equal(base.P_ex_design_pa,req.P_ex_pa);
        assert.equal(base.T_in_design_k,req.T_in_k);
        assert.equal(base.rpm,req.rpm);
        assert.ok(Math.abs(base.valves.reduce((a,v)=>a+v.max_flow_kg_s,0)-req.m_dot_in_kg_s)<1e-8);
        const result=await nozzle.POST(post({...base,flow_points_kg_s:[req.m_dot_in_kg_s]}));
        const body=await result.json();
        assert.equal(result.status,200,body.detail);
        assert.equal(body.points[0].flow_kg_s,req.m_dot_in_kg_s);
      }
      const p=stodolaInputs(req);
      const response=await stodola.POST(post({m_dot_design_kg_s:p.m_dot_design,m_dot_new_kg_s:p.m_dot_design,
        P_in_design_bar:p.P_in_design/1e5,P_out_design_bar:p.P_out_design/1e5,P_out_new_bar:p.P_out_new/1e5,
        T_in_design_c:p.T_in_design-273.15,T_in_new_c:p.T_in_new-273.15}));
      assert.ok(Math.abs((await response.json()).P_in_new_bar-req.P_in_pa/1e5)<1e-8);
    }
  });

  it("keeps manual overrides until the corresponding boundary changes and detects capacity shortfall",()=>{
    const saved={profileMode:"custom" as const,pInBar:40,tInC:444,pExBar:2};
    assert.deepEqual(syncOperatingPoint(saved,initial,{...initial,rpm:7000}),saved);
    assert.deepEqual(syncOperatingPoint(saved,initial,changed),{...saved,pInBar:46,tInC:480,pExBar:3});
    const rows=[{flow_t_h:94.3},{flow_t_h:94.3}];
    assert.equal(hpFlowBalance(rows,valveTargetTH(initial,"HP")),null);
    assert.equal(hpFlowBalance(rows,valveTargetTH(changed,"HP"))?.missingFlowTH,9.4);
    assert.equal(valveTargetTH({...changed,extractions:[{pressure_pa:10e5,mass_flow_kg_s:5}]},"LP"),180);
    assert.equal(cycleDownstreamBar({...changed,P_chamber_pa:21e5},"HP",46,"custom"),21);
    assert.notEqual(cycleDownstreamBar(initial,"HP",42.68,"modelo_2"),cycleDownstreamBar(changed,"HP",46,"modelo_2"));
  });
});
