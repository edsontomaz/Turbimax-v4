import { buildPreliminaryBom, type PreliminaryBomRow } from "@/lib/exportProject";
import {
  formatMaterialDataSourceLabel,
  MATERIALS,
  type MaterialId,
} from "@/lib/turbine/materials";
import type { FullTurbineRequest, FullTurbineResponse } from "@/types/turbine";

export interface TurbinePdfReportData {
  projectName: string;
  generatedAt: string;
  kpiRows: [string, string][];
  stageRows: (string | number)[][];
  mechanicsRows: [string, string][];
  bomRows: PreliminaryBomRow[];
  hasTypicalMaterial: boolean;
  materialWarning: string | null;
}

/**
 * Prepara todos os blocos estruturados para o Relatório Executivo em PDF.
 * Função pura (testável em Node.js sem DOM).
 */
export function buildTurbinePdfReportData(
  req: FullTurbineRequest,
  data: FullTurbineResponse,
  projectName: string = "SteamSize_Projeto"
): TurbinePdfReportData {
  const bladeMatId: MaterialId = req.blade_material_id ?? "X20CrMo13";
  const shaftMatId: MaterialId = req.shaft_material_id ?? "28CrMoNiV4-9";
  const bladeMat = MATERIALS[bladeMatId];
  const shaftMat = MATERIALS[shaftMatId];

  const hasTypicalMaterial =
    (bladeMat?.dataSource ?? "typical") === "typical" ||
    (shaftMat?.dataSource ?? "typical") === "typical";

  const materialWarning = hasTypicalMaterial
    ? `AVISO: Um ou mais materiais (${bladeMatId}: ${formatMaterialDataSourceLabel(
        bladeMat?.dataSource
      )}; ${shaftMatId}: ${formatMaterialDataSourceLabel(
        shaftMat?.dataSource
      )}) ainda utilizam curvas típicas de referência (dataSource: "typical"). Validar contra norma/certificado antes de garantia final.`
    : null;

  const kpiRows: [string, string][] = [
    ["Admissão (P / T / Vazão)", `${(req.P_in_pa / 1e5).toFixed(2)} bara | ${(req.T_in_k - 273.15).toFixed(1)} °C | ${(req.m_dot_in_kg_s * 3.6).toFixed(2)} t/h`],
    ["Escape (P / T / x)", `${(req.P_ex_pa / 1e5).toFixed(3)} bara | ${data.exhaust_T_c.toFixed(1)} °C | ${data.exhaust_x != null ? data.exhaust_x.toFixed(4) : "Superaq."}`],
    ["Rotação Nominal / Trip", `${req.rpm} rpm / ${Math.round(req.rpm * 1.1)} rpm`],
    ["Potência Interna Total", `${(data.total_power_mw * 1000).toFixed(1)} kW (${data.total_power_mw.toFixed(3)} MW)`],
    ["Potência Acoplamento / Terminais", data.power_train ? `${data.power_train.coupling_power_kw.toFixed(1)} kW / ${data.power_train.generator_terminals_kw.toFixed(1)} kW` : "-"],
    ["Perda de Escape / Fuga Selagem", `${data.exhaustLoss ? `${data.exhaustLoss.exhaustLossKw.toFixed(1)} kW` : "-"} / ${data.glandSealsSummary ? `${data.glandSealsSummary.externalLossKgS.toFixed(4)} kg/s` : "-"}`],
    ["Erro Máx. Balanço de Energia", `${data.max_energy_balance_error_pct.toFixed(4)} %`],
  ];

  const stageRows = data.stages.map((st) => [
    `E${st.stage_global}`,
    st.section,
    `${(st.d_mean_m * 1000).toFixed(1)}`,
    `${st.l2_mm.toFixed(1)}${st.heightMode === "fixed" ? " (fix)" : ""}`,
    st.P_out_bar.toFixed(2),
    st.T_out_c.toFixed(1),
    st.u_over_c0.toFixed(3),
    (st.eta_oi * 100).toFixed(1) + "%",
    st.power_kw.toFixed(0),
  ]);

  const netThrustKn = data.mechanicalSummary?.axialThrust
    ? data.mechanicalSummary.axialThrust.netThrustN / 1000
    : data.residual_axial_thrust_kn ?? data.total_axial_thrust_kn;

  const mechanicsRows: [string, string][] = [
    ["Material Palheta / Rotor", `${bladeMatId} (${formatMaterialDataSourceLabel(bladeMat?.dataSource)}) / ${shaftMatId} (${formatMaterialDataSourceLabel(shaftMat?.dataSource)})`],
    ["Tensão Centrífuga Máx. Raiz", `${data.max_centrifugal_stress_mpa.toFixed(1)} MPa`],
    ["Empuxo Axial Líquido", `${netThrustKn.toFixed(2)} kN`],
    ["Torque no Eixo / Seg. Torção", data.mechanicalSummary?.shaftTorsion ? `${data.mechanicalSummary.shaftTorsion.torqueNm.toFixed(0)} N·m (n = ${data.mechanicalSummary.shaftSafety?.safetyFactor.toFixed(2) ?? "-"})` : "-"],
    ["1ª Crítica Lateral (Nc1) / Separação", data.rotorDynamics ? `${data.rotorDynamics.firstLateralCriticalRpm.toFixed(0)} rpm (${data.rotorDynamics.separationNominalPct >= 0 ? "+" : ""}${data.rotorDynamics.separationNominalPct.toFixed(1)}%)` : "-"],
    ["Massa Rotor / CG / GD²", data.rotorInertia ? `${data.rotorInertia.rotorMassKg.toFixed(0)} kg | ${data.rotorInertia.cgAxialMm.toFixed(0)} mm | ${data.rotorInertia.gd2KgM2.toFixed(1)} kg·m²` : "-"],
  ];

  return {
    projectName,
    generatedAt: new Date().toISOString().slice(0, 19).replace("T", " "),
    kpiRows,
    stageRows,
    mechanicsRows,
    bomRows: buildPreliminaryBom(req, data),
    hasTypicalMaterial,
    materialWarning,
  };
}

/**
 * Gera e dispara o download do Relatório Executivo em PDF (A4) no navegador.
 */
export async function exportTurbineToPdf(
  req: FullTurbineRequest,
  data: FullTurbineResponse,
  projectName: string = "SteamSize_Projeto"
): Promise<void> {
  const [{ jsPDF }, autoTableMod] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const autoTable = autoTableMod.default;
  const report = buildTurbinePdfReportData(req, data, projectName);

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Cabeçalho técnico
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text("SteamSize CAE — Folha de Dados e Relatório Técnico", 14, 16);
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`Projeto: ${report.projectName}   |   Gerado em: ${report.generatedAt} UTC`, 14, 22);

  // Bloco 1 — Balanço Termodinâmico e KPIs
  autoTable(doc, {
    startY: 26,
    head: [["1. Balanço Termodinâmico e KPIs", "Valor"]],
    body: report.kpiRows,
    theme: "grid",
    headStyles: { fillColor: [0, 87, 157], textColor: 255, fontSize: 9 },
    styles: { fontSize: 8, cellPadding: 2 },
  });

  // Bloco 2 — Tabela de Estágios (1D & Cascata)
  const yAfterKpi = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 80;
  autoTable(doc, {
    startY: yAfterKpi + 6,
    head: [["Est.", "Seção", "Dm (mm)", "h (mm)", "P_out (bar)", "T_out (°C)", "u/c0", "η_oi", "Pot. (kW)"]],
    body: report.stageRows,
    theme: "striped",
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8 },
    styles: { fontSize: 7.5, cellPadding: 1.8 },
  });

  // Bloco 3 — Integridade Mecânica & Dinâmica do Rotor
  const yAfterStages = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140;
  autoTable(doc, {
    startY: yAfterStages + 6,
    head: [["3. Integridade Mecânica & Dinâmica do Rotor", "Resultado"]],
    body: report.mechanicsRows,
    theme: "grid",
    headStyles: { fillColor: [0, 87, 157], textColor: 255, fontSize: 9 },
    styles: { fontSize: 8, cellPadding: 2 },
  });

  let curY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 190;
  if (report.materialWarning) {
    doc.setFontSize(7.5);
    doc.setTextColor(180, 83, 9);
    const wrapped = doc.splitTextToSize(report.materialWarning, pageWidth - 28);
    doc.text(wrapped, 14, curY + 5);
    curY += 5 + wrapped.length * 3.5;
  }

  // Bloco 4 — BOM Preliminar
  autoTable(doc, {
    startY: curY + 4,
    head: [["Est.", "Comp.", "Perfil / Fixação", "Material", "Origem", "Dm (mm)", "h (mm)", "Massa (kg)"]],
    body: report.bomRows.map((r) => [
      `E${r.stageGlobal}`,
      r.component,
      r.profileOrFixation,
      r.material,
      r.materialSource,
      r.dMeanMm.toFixed(1),
      r.bladeHeightMm.toFixed(2),
      r.estimatedMassKg != null ? r.estimatedMassKg.toFixed(4) : "-",
    ]),
    theme: "striped",
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8 },
    styles: { fontSize: 7.5, cellPadding: 1.8 },
  });

  // Bloco 5 — Campo de Assinatura / Revisão Técnica
  const yAfterBom = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 240;
  autoTable(doc, {
    startY: yAfterBom + 8,
    head: [["Elaborado por", "Verificado por", "Aprovado por", "Data"]],
    body: [["\n______________________", "\n______________________", "\n______________________", "\n____/____/______"]],
    theme: "grid",
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontSize: 8 },
    styles: { fontSize: 8, halign: "center", cellPadding: 3 },
  });

  // Numeração de páginas no rodapé
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `SteamSize CAE — Página ${p} de ${totalPages}`,
      pageWidth - 14,
      doc.internal.pageSize.getHeight() - 8,
      { align: "right" }
    );
  }

  const safeName = projectName.replace(/[^a-zA-Z0-9_-]/g, "_") || "SteamSize";
  doc.save(`${safeName}_relatorio.pdf`);
}
