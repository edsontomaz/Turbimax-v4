import type { FullTurbineRequest, FullTurbineResponse } from "@/types/turbine";

export function downloadProjectJson(
  req: FullTurbineRequest,
  filename = "steamsize-projeto.json"
) {
  const blob = new Blob([JSON.stringify(req, null, 2)], { type: "application/json" });
  triggerDownload(blob, filename);
}

export function readProjectJson(file: File): Promise<FullTurbineRequest> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as FullTurbineRequest;
        if (!parsed.P_in_pa || !Array.isArray(parsed.sections_geometry)) {
          throw new Error("Arquivo JSON não corresponde a um projeto SteamSize válido.");
        }
        resolve(parsed);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error("Falha ao ler arquivo."));
    reader.readAsText(file);
  });
}

export function exportStagesCsv(
  data: FullTurbineResponse,
  filename = "steamsize-estagios.csv"
) {
  const header = [
    "Estagio",
    "Secao",
    "Dm_mm",
    "l1_mm",
    "l2_mm",
    "u_m_s",
    "u_C0",
    "Mach1",
    "eta_palh_%",
    "eta_oi_%",
    "Potencia_kW",
    "P_out_bar",
    "T_out_C",
    "x_out",
    "Empuxo_Ra_kN",
    "Tensao_Raiz_MPa",
  ];

  const rows = data.stages.map((st) => [
    st.stage_global,
    st.section,
    (st.d_mean_m * 1000).toFixed(1),
    st.l1_mm.toFixed(1),
    st.l2_mm.toFixed(1),
    st.u_m_s.toFixed(1),
    st.u_over_c0.toFixed(3),
    st.mach1.toFixed(2),
    (st.eta_blading * 100).toFixed(2),
    (st.eta_oi * 100).toFixed(2),
    st.power_kw.toFixed(1),
    st.P_out_bar.toFixed(3),
    st.T_out_c.toFixed(1),
    st.x_out !== null ? st.x_out.toFixed(4) : "Superaq.",
    st.axial_thrust_kn.toFixed(2),
    st.centrifugal_stress_mpa.toFixed(1),
  ]);

  const csvContent =
    "\uFEFF" + [header.join(";"), ...rows.map((r) => r.join(";"))].join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  triggerDownload(blob, filename);
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export interface RevampExportRow {
  metric: string;
  unit: string;
  baseline: number | string;
  current: number | string;
  deltaAbs: string;
  deltaPct: string;
  status: string;
}

export function exportRevampCsv(projectName: string, rows: RevampExportRow[]): void {
  const header = [
    "Parâmetro",
    "Unidade",
    "Caso Base",
    "Repotenciamento",
    "Delta Abs.",
    "Delta (%)",
    "Status",
  ].join(";");

  const body = rows.map((r) =>
    [
      r.metric,
      r.unit,
      String(r.baseline).replace(".", ","),
      String(r.current).replace(".", ","),
      r.deltaAbs.replace(".", ","),
      r.deltaPct.replace(".", ","),
      r.status,
    ].join(";")
  );

  const csvContent = "\uFEFF" + [header, ...body].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const safeName = (projectName || "steamsize").replace(/[^\w-]+/g, "_");
  triggerDownload(blob, `${safeName}_comparativo_repotenciamento.csv`);
}
