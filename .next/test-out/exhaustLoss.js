"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeExhaustLoss = computeExhaustLoss;
function interpolateCurve(points, c2z) {
    const sorted = [...points].sort((a, b) => a.c2zMs - b.c2zMs);
    if (sorted.length === 0)
        return 0;
    if (c2z <= sorted[0].c2zMs)
        return Math.max(sorted[0].lossKjKg, 0);
    const last = sorted[sorted.length - 1];
    if (c2z >= last.c2zMs)
        return Math.max(last.lossKjKg, 0);
    for (let i = 0; i < sorted.length - 1; i++) {
        const a = sorted[i];
        const b = sorted[i + 1];
        if (c2z >= a.c2zMs && c2z <= b.c2zMs) {
            const t = (c2z - a.c2zMs) / Math.max(b.c2zMs - a.c2zMs, 1e-6);
            return Math.max(a.lossKjKg + t * (b.lossKjKg - a.lossKjKg), 0);
        }
    }
    return Math.max(last.lossKjKg, 0);
}
/**
 * Calcula a perda de escape (exhaust loss) na saída do último estágio em função de c_2z:
 * - Se `curve_points` for fornecido, interpola linearmente (kJ/kg).
 * - Caso contrário, usa Δh_ex = (c_2z² / 2) * (1 - η_diff) [J/kg].
 */
function computeExhaustLoss(inp) {
    const c2z = Math.max(inp.c2zMs, 0);
    const mDot = Math.max(inp.massFlowKgS, 0);
    const cfg = inp.config;
    let lossJkg;
    if (cfg?.curve_points && cfg.curve_points.length > 0) {
        lossJkg = interpolateCurve(cfg.curve_points, c2z) * 1000.0;
    }
    else {
        const etaDiff = Math.min(Math.max(cfg?.diffuser_recovery_efficiency ?? 0.0, 0.0), 0.85);
        lossJkg = 0.5 * c2z * c2z * (1.0 - etaDiff);
    }
    const exhaustLossKjKg = lossJkg / 1000.0;
    const exhaustLossKw = (mDot * lossJkg) / 1000.0;
    const effectiveOutletEnthalpyJkg = inp.outletEnthalpyJkg + lossJkg;
    return {
        c2zMs: c2z,
        exhaustLossKjKg,
        exhaustLossKw,
        effectiveOutletEnthalpyJkg,
    };
}
