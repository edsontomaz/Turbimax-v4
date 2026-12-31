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
