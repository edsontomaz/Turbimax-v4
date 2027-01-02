"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.evalDynamicHz = evalDynamicHz;
exports.computeCampbellDiagram = computeCampbellDiagram;
exports.computeCampbellSuggestion = computeCampbellSuggestion;
const materials_1 = require("./materials");
// Coeficiente adimensional do 1º modo de viga engastada-livre: (1.8751^2) / (2 * pi)
const CANTILEVER_MODE1_COEFF = (1.8751 * 1.8751) / (2 * Math.PI);
function evalStaticMode1Hz(ePa, iM4, rhoKgM3, areaM2, lengthM) {
    return ((CANTILEVER_MODE1_COEFF / (lengthM * lengthM)) *
        Math.sqrt((ePa * iM4) / (rhoKgM3 * areaM2)));
}
/** Fórmula de Southwell: f_dyn^2 = f_stat^2 + B * (N/60)^2 */
function evalDynamicHz(fStatHz, rpm, southwellB = 1.8) {
    const fRev = rpm / 60;
    return Math.sqrt(fStatHz * fStatHz + southwellB * fRev * fRev);
}
function computeCampbellDiagram(input) {
    const matProps = (0, materials_1.interpolateMaterialAtTemp)(input.materialId, input.tempC);
    const rhoKgM3 = materials_1.MATERIALS[input.materialId].densityKgM3;
    const ePa = matProps.youngModulusMPa * 1e6;
    // Conversões mm -> m
    const areaM2 = input.section.areaMm2 * 1e-6;
    const iMinM4 = input.section.iMinMm4 * 1e-12;
    const iMaxM4 = input.section.iMaxMm4 * 1e-12;
    const southwellB = input.southwellFactor ?? 1.8;
    const maxOrder = input.maxHarmonicOrder ?? 6;
    const minMarginPct = input.minMarginPct ?? 10;
    const tripRpm = input.tripRpm ?? input.nominalRpm * 1.1;
    const maxPlotRpm = tripRpm * 1.15;
    const f1MinStaticHz = evalStaticMode1Hz(ePa, iMinM4, rhoKgM3, areaM2, input.bladeHeightM);
    const f1MaxStaticHz = evalStaticMode1Hz(ePa, iMaxM4, rhoKgM3, areaM2, input.bladeHeightM);
    const steps = 24;
    const curve = [];
    for (let i = 0; i <= steps; i++) {
        const rpm = (maxPlotRpm * i) / steps;
        const fRevHz = rpm / 60;
        const harmonicsHz = {};
        for (let k = 1; k <= maxOrder; k++) {
            harmonicsHz[`${k}EO`] = k * fRevHz;
        }
        curve.push({
            rpm,
            fRevHz,
            f1MinDynamicHz: evalDynamicHz(f1MinStaticHz, rpm, southwellB),
            f1MaxDynamicHz: evalDynamicHz(f1MaxStaticHz, rpm, southwellB),
            harmonicsHz,
            ...(input.nozzleCount ? { npfHz: input.nozzleCount * fRevHz } : {}),
        });
    }
    const f1MinNominalHz = evalDynamicHz(f1MinStaticHz, input.nominalRpm, southwellB);
    const f1MaxNominalHz = evalDynamicHz(f1MaxStaticHz, input.nominalRpm, southwellB);
    const fRevNom = input.nominalRpm / 60;
    const risksAtNominal = [];
    const checkExc = (label, excHz) => {
        for (const [mode, natHz] of [
            ["1F_min", f1MinNominalHz],
            ["1F_max", f1MaxNominalHz],
        ]) {
            const marginPct = (Math.abs(natHz - excHz) / excHz) * 100;
            const status = marginPct >= minMarginPct
                ? "ok"
                : marginPct >= minMarginPct * 0.5
                    ? "warning"
                    : "fail";
            risksAtNominal.push({
                mode,
                excitationLabel: label,
                excitationHz: excHz,
                naturalHz: natHz,
                marginPct,
                status,
            });
        }
    };
    for (let k = 1; k <= maxOrder; k++) {
        checkExc(`${k}EO`, k * fRevNom);
    }
    if (input.nozzleCount) {
        checkExc(`NPF (${input.nozzleCount})`, input.nozzleCount * fRevNom);
    }
    return {
        stageName: input.stageName,
        f1MinStaticHz,
        f1MaxStaticHz,
        f1MinNominalHz,
        f1MaxNominalHz,
        curve,
        risksAtNominal,
    };
}
function computeCampbellSuggestion(params) {
    const { nominalRpm, tripRpm, f1MinHz, risks, targetMarginPct = 12 } = params;
    if (!Number.isFinite(nominalRpm) || nominalRpm <= 0 || !Number.isFinite(f1MinHz) || f1MinHz <= 0) {
        return null;
    }
    const criticalRisks = risks.filter((r) => r.status !== "ok");
    if (criticalRisks.length === 0) {
        return null;
    }
    // Selecionar o harmônico mais crítico (fail antes de warning; depois menor margem)
    const worst = [...criticalRisks].sort((a, b) => {
        if (a.status !== b.status)
            return a.status === "fail" ? -1 : 1;
        return a.marginPct - b.marginPct;
    })[0];
    const effTripRpm = tripRpm != null && tripRpm > nominalRpm ? tripRpm : nominalRpm * 1.1;
    const bandRatio = effTripRpm / nominalRpm;
    const excNomHz = Math.max(1e-6, worst.excitationHz);
    const excTripHz = excNomHz * bandRatio;
    const natHz = Math.max(1e-6, worst.naturalHz);
    // Alvos para sair da banda [excNomHz, excTripHz] com margem targetMarginPct
    const targetRaiseHz = excTripHz * (1 + targetMarginPct / 100);
    const targetLowerHz = excNomHz * (1 - targetMarginPct / 100);
    const raisePct = Math.max(0, ((targetRaiseHz - natHz) / natHz) * 100);
    const lowerPct = targetLowerHz > 0 ? Math.max(0, ((natHz - targetLowerHz) / natHz) * 100) : Infinity;
    const direction = raisePct <= lowerPct ? "raise" : "lower";
    const frequencyShiftPctNeeded = Math.max(1, direction === "raise" ? raisePct : lowerPct);
    const isNpf = worst.excitationLabel.toUpperCase().includes("NPF");
    const dirLabel = direction === "raise" ? "elevar" : "reduzir";
    const fmtShift = frequencyShiftPctNeeded.toFixed(1).replace(".", ",");
    const fmtMargin = worst.marginPct.toFixed(1).replace(".", ",");
    const tuningMeasures = isNpf
        ? `ajustar o número de bocais/palhetas (Z₁/Z₂) ou ${dirLabel} 1F em ~${fmtShift}% (corda/altura/bandagem)`
        : `${dirLabel} 1F em ~${fmtShift}% ajustando altura/corda/rigidez da palheta ou avaliando bandagem (shroud) / lacing wire`;
    const message = `Sugestão (${worst.excitationLabel}, margem ${fmtMargin}%): ${tuningMeasures} para afastar a ressonância da faixa Nominal–Trip.`;
    return {
        orderLabel: worst.excitationLabel,
        marginPct: worst.marginPct,
        frequencyShiftPctNeeded,
        direction,
        message,
    };
}
