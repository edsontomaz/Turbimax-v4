import JSZip from "jszip";
import type { FullTurbineRequest, FullTurbineResponse, PersistedValvePanelState } from "@/types/turbine";
import { getCatalogSnapshot, type CatalogSnapshot } from "./turbine/catalogRegistry";
import { exportAssembledCascadeToDxf } from "./turbine/exportCad";
import { buildCfdExportPackage, formatCfdBoundaryCsv, formatCfdBoundaryJson } from "./turbine/exportCfd";
import { buildFeaExportPackage, formatFeaBoundaryCsv, formatFeaBoundaryJson } from "./turbine/exportFea";
import { buildRotordynamicsExportPackage, formatRotordynamicsCsv, formatRotordynamicsJson } from "./turbine/exportRotordynamics";
import { buildForcedVibrationExportPackage, formatForcedVibrationCsv, formatForcedVibrationJson } from "./turbine/exportForcedVibration";

export interface CaeBundleInput {
  projectName: string;
  response: FullTurbineResponse;
  geometry: FullTurbineRequest;
  valvesState?: { hp?: { valves: readonly unknown[] } | null; lp?: PersistedValvePanelState | null };
  catalogSnapshot?: CatalogSnapshot | null;
  timestampIso?: string;
}

function profile(catalog: CatalogSnapshot, code: string | null) {
  const af = catalog.airfoils.find(a => a.code === code);
  if (!af?.points || af.points.length < 3 || af.points.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
    throw new Error(`Perfil sem coordenadas válidas (${code ?? "não definido"})`);
  }
  const arcs = af.arcs?.map(({id, radius, cx, cy}) => {
    if (![radius, cx, cy].every(Number.isFinite) || radius <= 0) throw new Error(`Arco inválido em ${code}`);
    return {id, r: radius, cx, cy};
  });
  return {code: af.code, points: af.points, arcs};
}

export async function buildCaeBundleZip(input: CaeBundleInput) {
  const { projectName, geometry: g, response } = input;
  if (!response.stages.length) throw new Error("Calcule os estágios antes de exportar.");
  const date = input.timestampIso ? new Date(input.timestampIso) : new Date();
  const exportedAt = date.toISOString();
  const revision = exportedAt.replace(/\D/g, "");
  const catalog = input.catalogSnapshot ?? getCatalogSnapshot();
  // Finish all reads of the live solution and catalog before yielding to compression.
  const cfd = buildCfdExportPackage(projectName, response, g);
  const fea = buildFeaExportPackage(projectName, response, g);
  const rotor = buildRotordynamicsExportPackage(projectName, response, g);
  const vibration = buildForcedVibrationExportPackage(projectName, response, g);
  const zip = new JSZip();
  const files: {path: string; sizeBytes: number}[] = [];
  const skippedFiles: {path: string; reason: string}[] = [];
  const encoder = new TextEncoder();
  function add(path: string, text: string) {
    const bytes = encoder.encode(text);
    zip.file(path, bytes, {date, createFolders: false});
    files.push({path, sizeBytes: bytes.length});
  }
  add("01_cfd/cfd_boundaries.json", formatCfdBoundaryJson({
    ...cfd, referenceCase: {...cfd.referenceCase, geometry: "See manifest.json for stage DXF paths and omissions."}
  }));
  add("01_cfd/cfd_boundaries.csv", formatCfdBoundaryCsv(cfd));
  add("02_fea/fea_boundaries.json", formatFeaBoundaryJson(fea));
  add("02_fea/fea_boundaries.csv", formatFeaBoundaryCsv(fea));
  add("03_rotordynamics/rotordynamics.json", formatRotordynamicsJson(rotor));
  add("03_rotordynamics/rotordynamics.csv", formatRotordynamicsCsv(rotor));
  add("04_forced_vibration/forced_vibration.json", formatForcedVibrationJson(vibration));
  add("04_forced_vibration/forced_vibration.csv", formatForcedVibrationCsv(vibration));

  let hasCad = false;
  const stages = cfd.stages.map((s, i) => {
    const {stageLabel, z1, z2, massFlowKgS, pitchStatorMm, pitchRotorMm} = s;
    const main = "05_cad/cascade_assembled.dxf";
    const alternate = `05_cad/${stageLabel}_cascade_assembled.dxf`;
    const path = hasCad ? alternate : main;
    try {
      if (!pitchStatorMm || !pitchRotorMm || pitchStatorMm <= 0 || pitchRotorMm <= 0) {
        throw new Error("Dm, Z₁ ou Z₂ ausente ou inválido");
      }
      const stator = profile(catalog, s.statorProfileRef);
      const blade = profile(catalog, response.stages[i].bladeStress?.airfoilCode ?? s.rotorProfileRef);
      add(path, exportAssembledCascadeToDxf({
        stageLabel, axialGapMm: 5, includeReferenceLines: true,
        stator: {profile: stator, count: 3, pitchMm: pitchStatorMm, staggerDeg: 0, layer: "STATOR"},
        rotor: {profile: blade, count: 3, pitchMm: pitchRotorMm, staggerDeg: 0, mirrorY: true, layer: "ROTOR"},
      }));
      hasCad = true;
      return {stageLabel, z1, z2, massFlowKgS, cadPath: path};
    } catch (error) {
      skippedFiles.push({path: alternate, reason: `${stageLabel}: ${error instanceof Error ? error.message : "Erro DXF"}`});
      return {stageLabel, z1, z2, massFlowKgS, cadPath: null};
    }
  });
  if (!hasCad) skippedFiles[0].path = "05_cad/cascade_assembled.dxf";
  add("README.txt", `SteamSize CAE — ${projectName}
Exportado em ${exportedAt} | Revisão do caso: ${revision}
01_cfd — Condições de contorno para CFX, Fluent e OpenFOAM.
02_fea — Geometria, materiais e cargas para Mechanical ou Abaqus.
03_rotordynamics — Discos e inércias para análise do rotor (DyRoBeS).
04_forced_vibration — Excitações para resposta harmônica (Mechanical).
05_cad — DXF R12 por estágio disponível. Consulte stages e skippedFiles no manifesto.
Cascata de referência com três perfis por fileira, folga axial de 5 mm e rotação adicional de 0°.
JSON e CSV contêm dados de entrada e verificações preliminares. Confira as hipóteses antes de simular.
`);
  const first = fea.stages[0];
  const manifest = {
    projectName, exportedAt, revision, rpm: g.rpm, p0Bar: g.P_in_pa / 1e5,
    t0C: g.T_in_k - 273.15, pExBar: g.P_ex_pa / 1e5, massFlowKgS: g.m_dot_in_kg_s,
    totalStages: stages.length, hpValvesCount: input.valvesState?.hp?.valves.length ?? null,
    e1InjectorSegments: g.injector_segments?.length ?? 0,
    bladeMaterialId: first.bladeMaterialId, rotorMaterialId: first.rotorMaterialId,
    dataSource: first.dataSource, rotorDataSource: first.rotorDataSource, stages, files, skippedFiles,
  };
  // Include the manifest itself. Its length stabilizes once the digit count stops changing.
  const self = {path: "manifest.json", sizeBytes: 0};
  files.push(self);
  let bytes = encoder.encode(JSON.stringify(manifest, null, 2));
  while (self.sizeBytes !== bytes.length) {
    self.sizeBytes = bytes.length;
    bytes = encoder.encode(JSON.stringify(manifest, null, 2));
  }
  zip.file(self.path, bytes, {date});
  const safe = projectName.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 80) || "Projeto";
  const filename = `SteamSize_CAE_${safe}_${revision.slice(0,8)}_${revision.slice(8,12)}.zip`;
  const blobOrBuffer = await zip.generateAsync({type: "uint8array", compression: "DEFLATE"});
  return {filename, blobOrBuffer, manifest};
}
