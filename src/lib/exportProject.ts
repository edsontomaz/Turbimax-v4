import { MATERIALS } from "@/lib/turbine/materials";
import type { FullTurbineRequest, FullTurbineResponse } from "@/types/turbine";

export interface PreliminaryBomRow {
  stageGlobal: number;
  section: number;
  component: "Rotor" | "Estator";
  profileOrFixation: string;
  material: string;
  materialSource: string;
  dMeanMm: number;
  bladeHeightMm: number;
  estimatedMassKg: number | null;
  annulusAreaMm2: number;
}

/**
 * Gera a Lista de Materiais (BOM) preliminar por estágio a partir do projeto e da solução.
 */
export function buildPreliminaryBom(
  req: FullTurbineRequest,
  data: FullTurbineResponse
): PreliminaryBomRow[] {
  const matId = req.blade_material_id ?? "X20CrMo13";
  const matSpec = MATERIALS[matId];
  const materialSource =
    matSpec?.dataSource === "certificate"
      ? "Certificado"
      : matSpec?.dataSource === "standard"
        ? "Norma"
        : "Ref. típica";

  const rows: PreliminaryBomRow[] = [];

  for (const st of data.stages) {
    const dMeanMm = st.d_mean_m * 1000;
    const hMm = st.l2_mm;
    const annulusAreaMm2 = Math.PI * dMeanMm * hMm;
    const profileLabel = st.bladeStress?.airfoilCode
      ? `${st.bladeStress.airfoilCode}${st.bladeStress.fixationCode ? ` / ${st.bladeStress.fixationCode}` : ""}`
      : "Genérico";

    rows.push({
      stageGlobal: st.stage_global,
      section: st.section,
      component: "Rotor",
      profileOrFixation: profileLabel,
      material: matId,
      materialSource,
      dMeanMm: Number(dMeanMm.toFixed(1)),
      bladeHeightMm: Number(hMm.toFixed(2)),
      estimatedMassKg:
        st.bladeStress?.bladeMassKg != null
          ? Number(st.bladeStress.bladeMassKg.toFixed(4))
          : null,
      annulusAreaMm2: Number(annulusAreaMm2.toFixed(1)),
    });
  }

  return rows;
}

export function exportBomToCsv(rows: PreliminaryBomRow[]): string {
  const header =
    "Estagio,Secao,Componente,Perfil_Fixacao,Material,Origem_Curva,Dm_mm,h_mm,Massa_Palheta_kg,Area_Anular_mm2";
  const body = rows.map((r) =>
    [
      r.stageGlobal,
      r.section,
      r.component,
      `"${r.profileOrFixation}"`,
      r.material,
      `"${r.materialSource}"`,
      r.dMeanMm,
      r.bladeHeightMm,
      r.estimatedMassKg ?? "",
      r.annulusAreaMm2,
    ].join(",")
  );
  return [header, ...body].join("\n") + "\n";
}
