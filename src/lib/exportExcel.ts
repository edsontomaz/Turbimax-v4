import ExcelJS from "exceljs";

import { buildPreliminaryBom } from "@/lib/exportProject";
import {
  formatMaterialDataSourceLabel,
  MATERIALS,
  type MaterialId,
} from "@/lib/turbine/materials";
import type { FullTurbineRequest, FullTurbineResponse } from "@/types/turbine";

function safeNum(v: number | null | undefined, digits?: number): number | string {
  if (v == null || !Number.isFinite(v)) return "-";
  return digits != null ? Number(v.toFixed(digits)) : v;
}

function safeStr(v: string | null | undefined): string {
  return v && v.trim().length > 0 ? v : "-";
}

function styleHeaderRow(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: "FF0F172A" } };
  row.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFE2E8F0" },
  };
  row.alignment = { vertical: "middle", horizontal: "center" };
  row.eachCell((cell) => {
    cell.border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "thin", color: { argb: "FF94A3B8" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });
}

function autoFitColumns(sheet: ExcelJS.Worksheet) {
  sheet.columns.forEach((col) => {
    let maxLen = 12;
    col.eachCell?.({ includeEmpty: false }, (cell) => {
      const len = String(cell.value ?? "").length;
      if (len > maxLen) maxLen = len;
    });
    col.width = Math.min(Math.max(maxLen + 3, 12), 42);
  });
}

/**
 * Constrói o Workbook Excel (.xlsx) em memória com 4 abas:
 * Resumo, Estagios_1D, Mecanica e BOM_Preliminar.
 */
export async function buildTurbineExcelWorkbook(
  req: FullTurbineRequest,
  data: FullTurbineResponse,
  projectName: string = "SteamSize_Projeto"
): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "SteamSize CAE";
  wb.created = new Date();

  const bladeMatId: MaterialId = req.blade_material_id ?? "X20CrMo13";
  const shaftMatId: MaterialId = req.shaft_material_id ?? "28CrMoNiV4-9";
  const bladeMat = MATERIALS[bladeMatId];
  const shaftMat = MATERIALS[shaftMatId];

  // =========================================================================
  // 1. Aba Resumo
  // =========================================================================
  const wsResumo = wb.addWorksheet("Resumo", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  wsResumo.addRow(["Parâmetro", "Valor", "Unidade / Observação"]);
  styleHeaderRow(wsResumo.getRow(1));

  const resumoRows: [string, string | number, string][] = [
    ["Projeto", safeStr(projectName), "SteamSize CAE"],
    ["Data / Hora", new Date().toISOString().slice(0, 19).replace("T", " "), "UTC"],
    ["Rotação Nominal", safeNum(req.rpm, 0), "rpm"],
    ["Rotação Trip (110%)", safeNum(req.rpm * 1.1, 0), "rpm"],
    [
      "Modo de Diâmetro (Seção 1)",
      req.sections_geometry[0]?.diameter_mode === "collar" ? "Ø colar (Dc)" : "Ø médio (Dm)",
      "-",
    ],
    ["Pressão de Admissão (P_in)", safeNum(req.P_in_pa / 1e5, 2), "bara"],
    ["Temperatura de Admissão (T_in)", safeNum(req.T_in_k - 273.15, 1), "°C"],
    ["Pressão de Escape (P_ex)", safeNum(req.P_ex_pa / 1e5, 3), "bara"],
    ["Vazão Mássica de Admissão", safeNum(req.m_dot_in_kg_s * 3.6, 2), "t/h"],
    ["Potência Interna Total", safeNum(data.total_power_mw * 1000, 1), "kW"],
    ["Potência no Acoplamento", safeNum(data.power_train?.coupling_power_kw, 1), "kW"],
    ["Potência nos Terminais (Gerador)", safeNum(data.power_train?.generator_terminals_kw, 1), "kW"],
    ["Temperatura de Escape", safeNum(data.exhaust_T_c, 1), "°C"],
    ["Título de Escape (x)", safeNum(data.exhaust_x, 4), "-"],
    ["Erro Máx. Balanço de Energia", safeNum(data.max_energy_balance_error_pct, 4), "%"],
    ["Perda de Escape (Exhaust Loss)", safeNum(data.exhaustLoss?.exhaustLossKw, 1), "kW"],
    ["Fuga Externa Selagens (Gland)", safeNum(data.glandSealsSummary?.externalLossKgS, 4), "kg/s"],
    [
      "Empuxo Axial Líquido",
      safeNum(
        data.mechanicalSummary?.axialThrust
          ? data.mechanicalSummary.axialThrust.netThrustN / 1000
          : data.residual_axial_thrust_kn,
        2
      ),
      "kN",
    ],
    [
      "Torque no Eixo",
      safeNum(data.mechanicalSummary?.shaftTorsion?.torqueNm, 1),
      "N·m",
    ],
    [
      "1ª Velocidade Crítica Lateral (Nc1)",
      safeNum(data.rotorDynamics?.firstLateralCriticalRpm, 0),
      "rpm",
    ],
    [
      "1ª Frequência Torcional",
      safeNum(data.rotorDynamics?.firstTorsionalFreqHz, 1),
      "Hz",
    ],
    [
      "Margem Separação Lateral (Nom.)",
      safeNum(data.rotorDynamics?.separationNominalPct, 1),
      "%",
    ],
    ["Massa Estimada do Rotor", safeNum(data.rotorInertia?.rotorMassKg, 1), "kg"],
    ["Centro de Gravidade Axial (CG)", safeNum(data.rotorInertia?.cgAxialMm, 1), "mm"],
    ["Inércia GD² (4J)", safeNum(data.rotorInertia?.gd2KgM2, 2), "kg·m²"],
    [
      "Material da Palheta",
      `${bladeMatId} (${formatMaterialDataSourceLabel(bladeMat?.dataSource)})`,
      safeStr(bladeMat?.standardRef ?? bladeMat?.notes),
    ],
    [
      "Material do Eixo / Rotor",
      `${shaftMatId} (${formatMaterialDataSourceLabel(shaftMat?.dataSource)})`,
      safeStr(shaftMat?.standardRef ?? shaftMat?.notes),
    ],
  ];
  resumoRows.forEach((r) => wsResumo.addRow(r));
  autoFitColumns(wsResumo);

  // =========================================================================
  // 2. Aba Estagios_1D
  // =========================================================================
  const wsEstagios = wb.addWorksheet("Estagios_1D", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  wsEstagios.addRow([
    "Estágio",
    "Seção",
    "Ref.",
    "Dc (mm)",
    "Dm (mm)",
    "h / l2 (mm)",
    "Modo h",
    "P_out (bar)",
    "T_out (°C)",
    "x_out",
    "u/c0",
    "η_blading",
    "η_oi",
    "Potência (kW)",
    "Mach 1",
  ]);
  styleHeaderRow(wsEstagios.getRow(1));

  for (const st of data.stages) {
    wsEstagios.addRow([
      `E${st.stage_global}`,
      st.section,
      st.diameter_mode === "collar" ? "Dc" : "Dm",
      safeNum(st.d_collar_m != null ? st.d_collar_m * 1000 : null, 1),
      safeNum(st.d_mean_m * 1000, 1),
      safeNum(st.l2_mm, 2),
      st.heightMode ?? "auto",
      safeNum(st.P_out_bar, 3),
      safeNum(st.T_out_c, 1),
      safeNum(st.x_out, 4),
      safeNum(st.u_over_c0, 3),
      safeNum(st.eta_blading, 4),
      safeNum(st.eta_oi, 4),
      safeNum(st.power_kw, 1),
      safeNum(st.mach1, 3),
    ]);
  }
  wsEstagios.autoFilter = { from: "A1", to: `O${Math.max(data.stages.length + 1, 1)}` };
  autoFitColumns(wsEstagios);

  // =========================================================================
  // 3. Aba Mecanica
  // =========================================================================
  const wsMec = wb.addWorksheet("Mecanica", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  wsMec.addRow([
    "Estágio",
    "Perfil / Fixação",
    "Massa Palheta (kg)",
    "Fc Total (kN)",
    "σ Combinada (MPa)",
    "Modo Governante",
    "t_r Fluência (h)",
    "Fadiga Goodman (n_f)",
    "Fator Seg. (n)",
    "Status",
    "Shroud Fc (kN)",
    "Espiga τ (MPa)",
  ]);
  styleHeaderRow(wsMec.getRow(1));

  for (const st of data.stages) {
    const bs = st.bladeStress;
    wsMec.addRow([
      `E${st.stage_global}`,
      bs?.airfoilCode
        ? `${bs.airfoilCode}${bs.fixationCode ? ` / ${bs.fixationCode}` : ""}`
        : "Genérico",
      safeNum(bs?.bladeMassKg, 4),
      safeNum(bs ? bs.centrifugalForceN / 1000 : null, 2),
      safeNum(bs?.combinedStressMPa ?? st.centrifugal_stress_mpa, 1),
      bs?.governingMode === "creep"
        ? "Fluência"
        : bs?.governingMode === "yield"
          ? "Escoamento"
          : "-",
      safeNum(bs?.creep?.ruptureHours, 0),
      safeNum(bs?.fatigue?.goodmanSafetyFactor, 2),
      safeNum(bs?.safety?.safetyFactor, 2),
      bs?.safety?.status === "ok"
        ? "OK"
        : bs?.safety?.status === "warning"
          ? "Atenção"
          : bs?.safety?.status === "fail"
            ? "Crítico"
            : "-",
      safeNum(bs?.shroudStress ? bs.shroudStress.shroudCentrifugalForceN / 1000 : null, 2),
      safeNum(bs?.shroudStress?.tenonShearStressMPa, 1),
    ]);
  }

  // Equilíbrio Radial (3 planos) para estágios onde foi calculado
  const stagesWithRadEq = data.stages.filter((s) => s.radialEquilibrium);
  if (stagesWithRadEq.length > 0) {
    wsMec.addRow([]);
    const eqTitle = wsMec.addRow([
      "Equilíbrio Radial (Vórtice Livre)",
      "Estágio",
      "l2/Dm",
      "ρ Raiz",
      "ρ Médio",
      "ρ Ponta",
      "Δβ1 Torção (°)",
    ]);
    styleHeaderRow(eqTitle);
    for (const st of stagesWithRadEq) {
      const eq = st.radialEquilibrium!;
      wsMec.addRow([
        "3 Planos",
        `E${st.stage_global}`,
        safeNum(eq.l_over_dm, 3),
        safeNum(eq.root.reaction, 3),
        safeNum(eq.mean.reaction, 3),
        safeNum(eq.tip.reaction, 3),
        safeNum(eq.twistAngleDeg, 1),
      ]);
    }
  }
  autoFitColumns(wsMec);

  // =========================================================================
  // 4. Aba BOM_Preliminar (reaproveitando buildPreliminaryBom)
  // =========================================================================
  const wsBom = wb.addWorksheet("BOM_Preliminar", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  wsBom.addRow([
    "Estágio",
    "Seção",
    "Componente",
    "Perfil / Fixação",
    "Material",
    "Origem Curva",
    "Dm (mm)",
    "h (mm)",
    "Massa Palheta (kg)",
    "Área Anular (mm²)",
  ]);
  styleHeaderRow(wsBom.getRow(1));

  const bomRows = buildPreliminaryBom(req, data);
  for (const r of bomRows) {
    wsBom.addRow([
      `E${r.stageGlobal}`,
      r.section,
      r.component,
      r.profileOrFixation,
      r.material,
      r.materialSource,
      safeNum(r.dMeanMm, 1),
      safeNum(r.bladeHeightMm, 2),
      safeNum(r.estimatedMassKg, 4),
      safeNum(r.annulusAreaMm2, 1),
    ]);
  }
  wsBom.autoFilter = { from: "A1", to: `J${Math.max(bomRows.length + 1, 1)}` };
  autoFitColumns(wsBom);

  return wb;
}

export async function exportTurbineToExcel(
  req: FullTurbineRequest,
  data: FullTurbineResponse,
  projectName: string = "SteamSize_Projeto"
): Promise<ArrayBuffer> {
  const wb = await buildTurbineExcelWorkbook(req, data, projectName);
  const buffer = await wb.xlsx.writeBuffer();
  return buffer as ArrayBuffer;
}

export async function downloadTurbineExcel(
  req: FullTurbineRequest,
  data: FullTurbineResponse,
  projectName: string = "SteamSize_Projeto"
): Promise<void> {
  const buf = await exportTurbineToExcel(req, data, projectName);
  const blob = new Blob([buf], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safeName = projectName.replace(/[^a-zA-Z0-9_-]/g, "_") || "SteamSize";
  a.href = url;
  a.download = `${safeName}_folha_dados.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}
