"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.computePolygonSectionProperties = computePolygonSectionProperties;
exports.expandContourWithArcs = expandContourWithArcs;
exports.computeAirfoilSectionFromCoords = computeAirfoilSectionFromCoords;
exports.getSerieASectionProperties = getSerieASectionProperties;
exports.computeCombinedRootStressMPa = computeCombinedRootStressMPa;
const catalogRegistry_1 = require("./catalogRegistry");
const profiles20A115_1 = require("./profiles20A115");
const profiles25A115_1 = require("./profiles25A115");
const profiles32A115_1 = require("./profiles32A115");
const profiles36A115_1 = require("./profiles36A115");
const profiles50A127_1 = require("./profiles50A127");
const SERIE_A = {
    "20A115": profiles20A115_1.PROFILE_20A115,
    "25A115": profiles25A115_1.PROFILE_25A115,
    "32A115": profiles32A115_1.PROFILE_32A115,
    "36A115": profiles36A115_1.PROFILE_36A115,
    "50A127": profiles50A127_1.PROFILE_50A127,
};
function discretizeArc(start, end, arc, segments = 32) {
    const a0 = Math.atan2(start.y - arc.cy, start.x - arc.cx);
    const a1 = Math.atan2(end.y - arc.cy, end.x - arc.cx);
    let delta = a1 - a0;
    while (delta > Math.PI)
        delta -= 2 * Math.PI;
    while (delta < -Math.PI)
        delta += 2 * Math.PI;
    const pts = [];
    for (let i = 1; i < segments; i++) {
        const a = a0 + (delta * i) / segments;
        pts.push({
            x: arc.cx + arc.radius * Math.cos(a),
            y: arc.cy + arc.radius * Math.sin(a),
        });
    }
    return pts;
}
function computePolygonSectionProperties(vertices) {
    const n = vertices.length;
    let signedA = 0;
    let cxAcc = 0;
    let cyAcc = 0;
    let ixx0 = 0;
    let iyy0 = 0;
    let ixy0 = 0;
    for (let i = 0; i < n; i++) {
        const p0 = vertices[i];
        const p1 = vertices[(i + 1) % n];
        const cross = p0.x * p1.y - p1.x * p0.y;
        signedA += cross;
        cxAcc += (p0.x + p1.x) * cross;
        cyAcc += (p0.y + p1.y) * cross;
        ixx0 += (p0.y * p0.y + p0.y * p1.y + p1.y * p1.y) * cross;
        iyy0 += (p0.x * p0.x + p0.x * p1.x + p1.x * p1.x) * cross;
        ixy0 +=
            (p0.x * p1.y + 2 * p0.x * p0.y + 2 * p1.x * p1.y + p1.x * p0.y) * cross;
    }
    const areaSigned = signedA / 2;
    const cx = cxAcc / (6 * areaSigned);
    const cy = cyAcc / (6 * areaSigned);
    const area = Math.abs(areaSigned);
    const sign = areaSigned >= 0 ? 1 : -1;
    const ixx = sign * (ixx0 / 12) - area * cy * cy;
    const iyy = sign * (iyy0 / 12) - area * cx * cx;
    const ixy = sign * (ixy0 / 24) - area * cx * cy;
    const avg = (ixx + iyy) / 2;
    const rad = Math.hypot((ixx - iyy) / 2, ixy);
    const iMax = avg + rad;
    const iMin = Math.max(avg - rad, 1e-9);
    const theta = 0.5 * Math.atan2(-2 * ixy, ixx - iyy);
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    let maxDistMajor = 0;
    let maxDistMinor = 0;
    for (const v of vertices) {
        const dx = v.x - cx;
        const dy = v.y - cy;
        const u = dx * cosT + dy * sinT;
        const w = -dx * sinT + dy * cosT;
        maxDistMinor = Math.max(maxDistMinor, Math.abs(u));
        maxDistMajor = Math.max(maxDistMajor, Math.abs(w));
    }
    return {
        areaMm2: area,
        cxMm: cx,
        cyMm: cy,
        ixxMm4: ixx,
        iyyMm4: iyy,
        ixyMm4: ixy,
        iMaxMm4: iMax,
        iMinMm4: iMin,
        principalAngleDeg: (theta * 180) / Math.PI,
        wMinMm3: iMin / Math.max(maxDistMinor, 1e-9),
        wMaxMm3: iMax / Math.max(maxDistMajor, 1e-9),
    };
}
function findMatchingArc(start, end, arcs, preferredId) {
    if (arcs.length === 0)
        return undefined;
    const isMatch = (arc) => {
        const tol = Math.max(0.08, arc.radius * 0.005);
        const e1 = Math.abs(Math.hypot(start.x - arc.cx, start.y - arc.cy) - arc.radius);
        const e2 = Math.abs(Math.hypot(end.x - arc.cx, end.y - arc.cy) - arc.radius);
        return { ok: e1 <= tol && e2 <= tol, err: e1 + e2 };
    };
    if (preferredId) {
        const pref = arcs.find((a) => a.id === preferredId);
        if (pref && isMatch(pref).ok)
            return pref;
    }
    let best;
    let bestErr = Number.POSITIVE_INFINITY;
    for (const arc of arcs) {
        if (arc.radius <= 0)
            continue;
        const m = isMatch(arc);
        if (m.ok && m.err < bestErr) {
            best = arc;
            bestErr = m.err;
        }
    }
    return best;
}
/**
 * Expande um contorno definido por pontos de tangência + tabela de arcos (R1..Rn),
 * discretizando cada arco coincidente em segmentos suaves para integração (Teorema de Green)
 * e renderização SVG fiel ao CAD.
 */
function expandContourWithArcs(points, arcs = [], closingArcId = "R16", segmentsPerArc = 24) {
    const n = points.length;
    if (n < 2)
        return points.map((p) => ({ x: p.x, y: p.y }));
    const expanded = [];
    for (let i = 0; i < n; i++) {
        const pStart = points[i];
        const pEnd = points[(i + 1) % n];
        expanded.push({ x: pStart.x, y: pStart.y });
        const isClosing = i === n - 1;
        const matched = findMatchingArc(pStart, pEnd, arcs, isClosing ? closingArcId : undefined);
        if (matched) {
            expanded.push(...discretizeArc(pStart, pEnd, matched, isClosing ? Math.max(segmentsPerArc, 32) : segmentsPerArc));
        }
        else if (isClosing) {
            // Retrocompatibilidade: se closingArcId existir mas estiver ligeiramente fora da tolerância
            const fallbackClosing = arcs.find((a) => a.id === closingArcId);
            if (fallbackClosing) {
                expanded.push(...discretizeArc(pStart, pEnd, fallbackClosing, 36));
            }
        }
    }
    return expanded;
}
function computeAirfoilSectionFromCoords(points, arcs = [], closingArcId = "R16") {
    const basePts = expandContourWithArcs(points, arcs, closingArcId, 24);
    return computePolygonSectionProperties(basePts);
}
function getSerieASectionProperties(code) {
    const dynamic = (0, catalogRegistry_1.getAirfoilByCode)(code);
    if (dynamic && dynamic.points && dynamic.points.length >= 3) {
        const closingArcId = (0, catalogRegistry_1.getClosingArcIdForAirfoil)(dynamic);
        return computeAirfoilSectionFromCoords(dynamic.points, dynamic.arcs ?? [], closingArcId);
    }
    const profile = SERIE_A[code];
    if (!profile) {
        throw new Error(`Perfil Série A ainda não cadastrado para propriedades de seção: ${code}`);
    }
    const closingArcId = "closingArcId" in profile ? profile.closingArcId : "R16";
    return computeAirfoilSectionFromCoords(profile.points, profile.arcs, closingArcId);
}
/** Tensão combinada conservadora (tração centrífuga + flexão aerodinâmica) [MPa] */
function computeCombinedRootStressMPa(params) {
    const kt = params.stressConcentrationFactor ?? 1.0;
    const fResN = Math.hypot(params.tangentialForcePerBladeN, params.axialForcePerBladeN);
    const bendingMomentNmm = fResN * ((params.bladeHeightM * 1000) / 2);
    const bendingStressMPa = bendingMomentNmm / params.section.wMinMm3;
    const combinedStressMPa = (params.centrifugalStressMPa + bendingStressMPa) * kt;
    return { bendingMomentNmm, bendingStressMPa, combinedStressMPa };
}
