"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.evaluateGoodmanFatigue = evaluateGoodmanFatigue;
const materials_1 = require("./materials");
/**
 * Avalia margem à fadiga de alto ciclo (HCF) pelo critério de Goodman modificado:
 * 1 / n_f = (σ_a / σ_e) + (σ_m / R_m(T)), com σ_a = S * σ_b.
 */
function evaluateGoodmanFatigue(inp) {
    const S = Math.max(inp.stimulusFactor ?? 0.15, 0.01);
    const ratio = Math.min(Math.max(inp.enduranceLimitRatio ?? 0.42, 0.15), 0.6);
    const props = (0, materials_1.interpolateMaterialAtTemp)(inp.materialId, inp.tempC);
    const ultimateMPa = Math.max(props.ultimateMPa, 100);
    const enduranceLimitMPa = ultimateMPa * ratio;
    const meanStressMPa = Math.max(inp.steadyStressMPa, 0);
    const alternatingStressMPa = Math.max(inp.bendingStressMPa, 0) * S;
    const invNf = alternatingStressMPa / enduranceLimitMPa + meanStressMPa / ultimateMPa;
    const goodmanSafetyFactor = invNf > 1e-9 ? 1.0 / invNf : 99.9;
    let status = "ok";
    if (goodmanSafetyFactor < 1.2) {
        status = "fail";
    }
    else if (goodmanSafetyFactor < 1.8) {
        status = "warning";
    }
    return {
        meanStressMPa,
        alternatingStressMPa,
        enduranceLimitMPa,
        ultimateMPa,
        goodmanSafetyFactor,
        status,
    };
}
