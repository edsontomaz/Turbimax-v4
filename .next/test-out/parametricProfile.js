"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.optimizeCascadeParameters = optimizeCascadeParameters;
exports.generateParametricAirfoilPoints = generateParametricAirfoilPoints;
exports.generateParametricProfile = generateParametricProfile;
exports.exportParametricProfileToDxf = exportParametricProfileToDxf;
const losses_1 = require("./losses");
const sectionProperties_1 = require("./sectionProperties");
/**
 * Varre combinações discretas de corda axial b e passo relativo t/b para encontrar
 * o conjunto (b, Z, t, O, β1sk, Δ_kr) de menor perda aerodinâmica total (ζ_total).
 */
function optimizeCascadeParameters(input) {
    const [bMin, bMax] = input.chordRangeMm ?? [18, 60];
    const [tMin, tMax] = input.pitchToChordRange ?? [0.6, 0.85];
    const dmMm = Math.max(input.dMeanM * 1000, 100);
    const hM = Math.max(input.bladeHeightM, 0.008);
    const inletDeg = Math.min(135, Math.max(15, input.inletAngleDeg));
    const outletDeg = Math.min(75, Math.max(10, input.outletAngleDeg));
    const teMm = Math.max(input.trailingEdgeMm ?? 0.6, 0.25);
    const leRadiusMm = Math.max(input.leadingEdgeRadiusMm ?? 1.2, 0.4);
    const deflectionDeg = Math.min(150, Math.max(20, 180 - (inletDeg + outletDeg)));
    const baseProfileZeta = input.componentType === "stator" ? 0.03 : 0.035;
    const zetaWave = input.mach != null && input.mach > 1.0
        ? Math.min(0.08 * Math.pow(input.mach - 1.0, 2), 0.12)
        : 0;
    let best = null;
    const bStep = 2;
    const tSteps = 10;
    for (let bMm = bMin; bMm <= bMax; bMm += bStep) {
        const bM = bMm / 1000;
        const re = input.kinematicViscosity > 0 && input.flowVelocityMs > 0
            ? (input.flowVelocityMs * bM) / input.kinematicViscosity
            : 2e5;
        for (let ti = 0; ti <= tSteps; ti++) {
            const tRatioTarget = tMin + ((tMax - tMin) * ti) / tSteps;
            const z = Math.max(20, Math.round((Math.PI * dmMm) / Math.max(tRatioTarget * bMm, 1)));
            const pitchMm = (Math.PI * dmMm) / z;
            const pitchM = pitchMm / 1000;
            const throatMm = pitchMm * Math.sin((outletDeg * Math.PI) / 180);
            const pitchToChord = pitchMm / bMm;
            const heightToChord = hM / bM;
            const loss = (0, losses_1.computeCascadeProfileAndSecondaryLoss)({
                zeta_profile_base: baseProfileZeta,
                chord_b: bM,
                blade_height_l: hM,
                pitch_t: pitchM,
                deflection_deg: deflectionDeg,
                reynolds_number: re,
            });
            const tePenalty = Math.min(0.18 * (teMm / Math.max(throatMm, 1)), 0.12);
            const zetaTotal = Math.min(loss.zeta_friction + zetaWave + loss.zeta_secondary + tePenalty, 0.35);
            if (!best || zetaTotal < best.estimatedLossZeta) {
                const staggerDeg = Number((0.5 * (inletDeg - outletDeg)).toFixed(1));
                best = {
                    chordAxialMm: Number(bMm.toFixed(1)),
                    bladeCountZ: z,
                    pitchMm: Number(pitchMm.toFixed(2)),
                    throatMm: Number(throatMm.toFixed(2)),
                    pitchToChord: Number(pitchToChord.toFixed(3)),
                    heightToChord: Number(heightToChord.toFixed(3)),
                    inletMetalAngleDeg: Number(inletDeg.toFixed(1)),
                    outletAngleDeg: Number(outletDeg.toFixed(1)),
                    staggerDeg,
                    trailingEdgeMm: Number(teMm.toFixed(2)),
                    leadingEdgeRadiusMm: Number(leRadiusMm.toFixed(2)),
                    estimatedLossZeta: Number(zetaTotal.toFixed(4)),
                    reynoldsNumber: Math.round(re),
                    reynoldsFactor: Number(loss.reynoldsFactor.toFixed(3)),
                };
            }
        }
    }
    return best;
}
/**
 * Gera linha média (Bézier cúbica) e contorno fechado 2D (X, Y) em sentido anti-horário
 * pronto para malha CFD 2D e exportação DXF R12.
 */
function generateParametricAirfoilPoints(params) {
    const b = Math.max(params.chordAxialMm, 5);
    const n = Math.max(12, Math.round(params.nPointsPerSide ?? 24));
    const tMax = Math.max(b * (params.maxThicknessRatio ?? 0.22), params.trailingEdgeMm * 2);
    const rLe = Math.min(Math.max(params.leadingEdgeRadiusMm, 0.3), tMax * 0.45);
    const teHalf = Math.max(params.trailingEdgeMm / 2, 0.12);
    // Inclinações da linha média na entrada (inletMetalAngleDeg) e saída (outletAngleDeg)
    const thetaIn = ((90 - Math.min(82, Math.max(12, params.inletMetalAngleDeg))) * Math.PI) / 180;
    const thetaOut = -((90 - Math.min(75, Math.max(10, params.outletAngleDeg))) * Math.PI) / 180;
    const p0 = { x: 0, y: 0 };
    const p1 = { x: b * 0.35, y: b * 0.35 * Math.tan(thetaIn) * 0.45 };
    const p3 = { x: b, y: b * 0.18 * (Math.tan(thetaIn) + Math.tan(thetaOut)) * 0.35 };
    const p2 = { x: b * 0.68, y: p3.y - b * 0.32 * Math.tan(thetaOut) * 0.45 };
    const bezier = (u) => {
        const m = 1 - u;
        const x = m * m * m * p0.x +
            3 * m * m * u * p1.x +
            3 * m * u * u * p2.x +
            u * u * u * p3.x;
        const y = m * m * m * p0.y +
            3 * m * m * u * p1.y +
            3 * m * u * u * p2.y +
            u * u * u * p3.y;
        const dx = 3 * m * m * (p1.x - p0.x) +
            6 * m * u * (p2.x - p1.x) +
            3 * u * u * (p3.x - p2.x);
        const dy = 3 * m * m * (p1.y - p0.y) +
            6 * m * u * (p2.y - p1.y) +
            3 * u * u * (p3.y - p2.y);
        return { x, y, dx, dy };
    };
    // Distribuição de meia-espessura suave (máximo ~32% da corda, afinando até teHalf)
    const halfThickness = (u) => {
        const s = Math.max(0, Math.min(1, u));
        const core = 0.5 *
            tMax *
            (2.969 * Math.sqrt(s) -
                1.26 * s -
                3.516 * s * s +
                2.843 * s * s * s -
                1.015 * s * s * s * s) /
            0.594;
        const leBlend = rLe * Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(s / 0.08, 1), 2)));
        const val = Math.max(core, leBlend * (1 - s)) * (1 - 0.15 * s) + teHalf * s;
        return Math.max(val, teHalf * 0.8);
    };
    const camberPoints = [];
    const upper = [];
    const lower = [];
    for (let i = 0; i <= n; i++) {
        // Espaçamento cosseno para maior resolução nos bordos de ataque e fuga
        const u = 0.5 * (1 - Math.cos((Math.PI * i) / n));
        const c = bezier(u);
        const norm = Math.hypot(c.dx, c.dy) || 1;
        const nx = -c.dy / norm;
        const ny = c.dx / norm;
        const ht = i === 0 ? 0 : halfThickness(u);
        camberPoints.push({ x: Number(c.x.toFixed(4)), y: Number(c.y.toFixed(4)) });
        upper.push({
            x: Number((c.x + nx * ht).toFixed(4)),
            y: Number((c.y + ny * ht).toFixed(4)),
        });
        lower.push({
            x: Number((c.x - nx * ht).toFixed(4)),
            y: Number((c.y - ny * ht).toFixed(4)),
        });
    }
    // Contorno fechado em sentido anti-horário: bordo de ataque -> lado inferior -> bordo de fuga -> lado superior
    const contourRaw = [
        ...lower,
        ...upper.slice(1, upper.length - 1).reverse(),
    ];
    const points = contourRaw.map((pt, idx) => ({
        id: `P${idx + 1}`,
        x: pt.x,
        y: pt.y,
    }));
    return { points, camberPoints };
}
/**
 * Pipeline completo: otimiza (b, Z, t, O, β1sk, Δ_kr) -> gera contorno 2D -> calcula propriedades de seção.
 */
function generateParametricProfile(input) {
    const opt = optimizeCascadeParameters(input);
    const { points, camberPoints } = generateParametricAirfoilPoints({
        chordAxialMm: opt.chordAxialMm,
        inletMetalAngleDeg: opt.inletMetalAngleDeg,
        outletAngleDeg: opt.outletAngleDeg,
        trailingEdgeMm: opt.trailingEdgeMm,
        leadingEdgeRadiusMm: opt.leadingEdgeRadiusMm,
        maxThicknessRatio: input.maxThicknessRatio,
        nPointsPerSide: input.nPointsPerSide,
    });
    const sec = (0, sectionProperties_1.computeAirfoilSectionFromCoords)(points);
    return {
        componentType: input.componentType,
        ...opt,
        points,
        camberPoints,
        sectionProps: {
            areaMm2: Number(sec.areaMm2.toFixed(2)),
            iMinMm4: Number(sec.iMinMm4.toFixed(1)),
            iMaxMm4: Number(sec.iMaxMm4.toFixed(1)),
            wMinMm3: Number(sec.wMinMm3.toFixed(1)),
            wMaxMm3: Number(sec.wMaxMm3.toFixed(1)),
        },
    };
}
/**
 * Gera DXF ASCII R12 com layers PROFILE (azul), CAMBER (verde) e REF (cinza).
 */
function exportParametricProfileToDxf(profile) {
    const out = [];
    const push = (code, value) => {
        out.push(String(code));
        out.push(String(value));
    };
    const fmt = (v) => (Number.isFinite(v) ? v.toFixed(4) : "0.0000");
    push(0, "SECTION");
    push(2, "HEADER");
    push(9, "$ACADVER");
    push(1, "AC1009");
    push(9, "$INSUNITS");
    push(70, 4);
    push(0, "ENDSEC");
    push(0, "SECTION");
    push(2, "TABLES");
    push(0, "TABLE");
    push(2, "LAYER");
    push(70, 3);
    for (const l of [
        { name: "PROFILE", color: 5 },
        { name: "CAMBER", color: 3 },
        { name: "REF", color: 8 },
    ]) {
        push(0, "LAYER");
        push(2, l.name);
        push(70, 0);
        push(62, l.color);
        push(6, "CONTINUOUS");
    }
    push(0, "ENDTAB");
    push(0, "ENDSEC");
    push(0, "SECTION");
    push(2, "ENTITIES");
    const emitLine = (layer, x1, y1, x2, y2) => {
        push(0, "LINE");
        push(8, layer);
        push(10, fmt(x1));
        push(20, fmt(y1));
        push(30, "0.0");
        push(11, fmt(x2));
        push(21, fmt(y2));
        push(31, "0.0");
    };
    for (let i = 0; i < profile.points.length; i++) {
        const a = profile.points[i];
        const b = profile.points[(i + 1) % profile.points.length];
        emitLine("PROFILE", a.x, a.y, b.x, b.y);
    }
    for (let i = 0; i < profile.camberPoints.length - 1; i++) {
        const a = profile.camberPoints[i];
        const b = profile.camberPoints[i + 1];
        emitLine("CAMBER", a.x, a.y, b.x, b.y);
    }
    // Linha de referência axial (corda b) e passo t
    emitLine("REF", 0, 0, profile.chordAxialMm, 0);
    emitLine("REF", 0, profile.pitchMm, profile.chordAxialMm, profile.pitchMm);
    push(0, "ENDSEC");
    push(0, "EOF");
    return out.join("\n") + "\n";
}
