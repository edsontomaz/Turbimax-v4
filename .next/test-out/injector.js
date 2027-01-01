"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.injectorAdmission = injectorAdmission;
exports.edgeLossJkg = edgeLossJkg;
exports.evaluateInjectorRingPreliminary = evaluateInjectorRingPreliminary;
const materials_1 = require("./materials");
function injectorAdmission(segments, diameterM, fallbackE = 1, valves) {
    const circumference = Math.PI * diameterM * 1000;
    if (!Number.isFinite(circumference) || circumference <= 0 || !segments.length)
        throw new Error("Informe o diâmetro e os segmentos do injetor.");
    let known = 0, missing = 0;
    for (const s of segments) {
        if (!Number.isSafeInteger(s.nozzle_count) || s.nozzle_count <= 0)
            throw new Error("Número de bocais inválido.");
        if (s.pitch_mm == null)
            missing += s.nozzle_count;
        else
            known += s.nozzle_count * s.pitch_mm;
    }
    const inferred = missing ? (fallbackE * circumference - known) / missing : 0;
    let activeArcMm = 0, total = 0, activeSegments = 0, edgeSpan = 0;
    const assigned = new Set();
    for (const [i, s] of segments.entries()) {
        const pitch = s.pitch_mm ?? inferred;
        const width = s.divider_width_mm ?? 0;
        const arc = s.nozzle_count * pitch - width;
        if (![pitch, width, arc].every(Number.isFinite) || width < 0 || arc <= 0)
            throw new Error("Passo ou divisória incompatível com o arco do injetor.");
        total += arc;
        if (valves) {
            const valve = s.valve_label ? valves.find(v => v.name === s.valve_label) : valves[i];
            if (!valve)
                throw new Error("Segmento sem válvula correspondente.");
            assigned.add(valve.name);
            if (valve.flow_kg_s <= 0)
                continue;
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
// Estimativa de mistura nas bordas: energia cinética periférica da fração afetada.
function edgeLossJkg(admission, u) {
    return admission.edgeFraction * u * u / 2;
}
function evaluateInjectorRingPreliminary(ring, diameterM, inletPa, chamberPa, tempC) {
    const deltaPa = inletPa - chamberPa;
    const height = ring.radial_height_mm / 1000;
    const wall = ring.wall_mm / 1000;
    if (![diameterM, height, wall, inletPa, chamberPa, tempC].every(Number.isFinite) ||
        height <= 0 || height >= diameterM || wall <= 0 || chamberPa <= 0 || deltaPa < 0)
        throw new Error("Geometria ou pressões do anel injetor inválidas.");
    const curve = materials_1.MATERIALS[ring.material_id]?.curve;
    if (!curve || tempC < curve[0].tempC || tempC > curve[curve.length - 1].tempC)
        throw new Error("Temperatura fora da curva do material do anel.");
    const axialN = deltaPa * Math.PI * diameterM * height;
    // Membrana cilíndrica fina. Não avalia flexão, fixações ou concentrações locais.
    const stressMPa = deltaPa * diameterM / (2 * wall * 1e6);
    const { status, allowableMPa } = (0, materials_1.evaluateSafetyFactor)({
        materialId: ring.material_id, tempC, stressMPa,
    });
    return { deltaPa, axialN, stressMPa, allowableMPa, status };
}
