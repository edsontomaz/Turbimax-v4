import { evaluateSafetyFactor, MATERIALS, type MaterialId } from "./materials";

export interface InjectorSegment {
  valve_label?: string;
  nozzle_count: number;
  pitch_mm?: number;
  /** Largura total debitada deste setor. Contar cada divisória uma única vez. */
  divider_width_mm?: number;
}

export interface InjectorRing {
  wall_mm: number;
  radial_height_mm: number;
  material_id: MaterialId;
}

export function injectorAdmission(
  segments: InjectorSegment[], diameterM: number, fallbackE = 1,
  valves?: { name: string; flow_kg_s: number }[],
) {
  const circumference = Math.PI * diameterM * 1000;
  if (!Number.isFinite(circumference) || circumference <= 0 || !segments.length)
    throw new Error("Informe o diâmetro e os segmentos do injetor.");
  let known = 0, missing = 0;
  for (const s of segments) {
    if (!Number.isSafeInteger(s.nozzle_count) || s.nozzle_count <= 0)
      throw new Error("Número de bocais inválido.");
    if (s.pitch_mm == null) missing += s.nozzle_count;
    else known += s.nozzle_count * s.pitch_mm;
  }
  const inferred = missing ? (fallbackE * circumference - known) / missing : 0;
  let activeArcMm = 0, total = 0, activeSegments = 0, edgeSpan = 0;
  const assigned = new Set<string>();
  for (const [i, s] of segments.entries()) {
    const pitch = s.pitch_mm ?? inferred;
    const width = s.divider_width_mm ?? 0;
    const arc = s.nozzle_count * pitch - width;
    if (![pitch, width, arc].every(Number.isFinite) || width < 0 || arc <= 0)
      throw new Error("Passo ou divisória incompatível com o arco do injetor.");
    total += arc;
    if (valves) {
      const valve = s.valve_label ? valves.find(v => v.name === s.valve_label) : valves[i];
      if (!valve) throw new Error("Segmento sem válvula correspondente.");
      assigned.add(valve.name);
      if (valve.flow_kg_s <= 0) continue;
    }
    activeArcMm += arc;
    activeSegments++;
    edgeSpan += pitch; // duas bordas de meio passo por setor ativo
  }
  if (valves && assigned.size !== valves.length)
    throw new Error("Defina os segmentos de todas as válvulas.");
  if (total > circumference * (1 + 1e-9) || activeArcMm <= 0)
    throw new Error("Arco ativo inválido para o diâmetro do injetor.");
  const e = Math.min(1, activeArcMm / circumference);
  const activeEdges = e >= 1 ? 0 : 2 * activeSegments;
  return { e, activeArcMm, activeSegments, activeEdges,
    edgeFraction: activeEdges ? Math.min(1, edgeSpan / activeArcMm) : 0 };
}

export type InjectorAdmission = ReturnType<typeof injectorAdmission>;

// Estimativa de mistura nas bordas: energia cinética periférica da fração afetada.
export function edgeLossJkg(admission: InjectorAdmission, u: number) {
  return admission.edgeFraction * u * u / 2;
}

export function evaluateInjectorRingPreliminary(ring: InjectorRing, diameterM: number,
  inletPa: number, chamberPa: number, tempC: number) {
  const deltaPa = inletPa - chamberPa;
  const height = ring.radial_height_mm / 1000;
  const wall = ring.wall_mm / 1000;
  if (![diameterM, height, wall, inletPa, chamberPa, tempC].every(Number.isFinite) ||
      height <= 0 || height >= diameterM || wall <= 0 || chamberPa <= 0 || deltaPa < 0)
    throw new Error("Geometria ou pressões do anel injetor inválidas.");
  const curve = MATERIALS[ring.material_id]?.curve;
  if (!curve || tempC < curve[0].tempC || tempC > curve[curve.length - 1].tempC)
    throw new Error("Temperatura fora da curva do material do anel.");
  const axialN = deltaPa * Math.PI * diameterM * height;
  // Membrana cilíndrica fina. Não avalia flexão, fixações ou concentrações locais.
  const stressMPa = deltaPa * diameterM / (2 * wall * 1e6);
  const { status, allowableMPa } = evaluateSafetyFactor({
    materialId: ring.material_id, tempC, stressMPa,
  });
  return { deltaPa, axialN, stressMPa, allowableMPa, status };
}
