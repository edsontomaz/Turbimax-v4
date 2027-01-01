import assert from "node:assert/strict";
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
