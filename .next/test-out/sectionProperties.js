"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.computePolygonSectionProperties = computePolygonSectionProperties;
exports.getSerieASectionProperties = getSerieASectionProperties;
exports.computeCombinedRootStressMPa = computeCombinedRootStressMPa;
const profiles25A115_1 = require("./profiles25A115");
const profiles32A115_1 = require("./profiles32A115");
const profiles36A115_1 = require("./profiles36A115");
const profiles50A127_1 = require("./profiles50A127");
const SERIE_A = {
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
function getSerieASectionProperties(code) {
    const profile = SERIE_A[code];
    if (!profile) {
        throw new Error(`Perfil Série A ainda não cadastrado para propriedades de seção: ${code}`);
    }
    const closingArcId = "closingArcId" in profile ? profile.closingArcId : "R16";
    const closingArc = profile.arcs.find((a) => a.id === closingArcId);
    const basePts = profile.points.map((p) => ({ x: p.x, y: p.y }));
    if (closingArc && profile.points.length >= 2) {
        const q = profile.points[profile.points.length - 1];
        const a = profile.points[0];
        basePts.push(...discretizeArc(q, a, closingArc, 36));
    }
    return computePolygonSectionProperties(basePts);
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
