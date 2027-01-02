"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.evaluateThermalClearance = evaluateThermalClearance;
exports.computeRotorDynamicsSuggestion = computeRotorDynamicsSuggestion;
exports.evaluateRotorDynamics = evaluateRotorDynamics;
/**
 * Estima a folga a quente (1D) via expansão térmica diferencial:
 * ΔL = α * L * (T_op - T_amb)
 * δ_hot = δ_cold - (ΔL_rotor - ΔL_casing)
 */
function evaluateThermalClearance(inp) {
    const tAmb = inp.ambientTempC ?? 20;
    const tCasing = inp.casingTempC ?? inp.rotorTempC - 20;
    const alphaR = inp.alphaRotorPerK ?? 11.5e-6;
    const alphaC = inp.alphaCasingPerK ?? 11.5e-6;
    const rotorExpansionMm = alphaR * inp.characteristicLengthMm * (inp.rotorTempC - tAmb);
    const casingExpansionMm = alphaC * inp.characteristicLengthMm * (tCasing - tAmb);
    const differentialExpansionMm = rotorExpansionMm - casingExpansionMm;
    const hotClearanceMm = inp.coldClearanceMm - differentialExpansionMm;
    let status = "ok";
    let alert;
    if (hotClearanceMm <= 0) {
        status = "critical";
        alert = `CRÍTICO: folga a quente estimada δ_hot = ${hotClearanceMm.toFixed(3)} mm <= 0 (risco de raspamento).`;
    }
    else if (hotClearanceMm < 0.15) {
        status = "warning";
        alert = `ATENÇÃO: folga a quente reduzida (δ_hot = ${hotClearanceMm.toFixed(3)} mm < 0.15 mm).`;
    }
    else if (inp.maxRecommendedMm != null && hotClearanceMm > inp.maxRecommendedMm) {
        status = "warning";
        alert = `ATENÇÃO: folga a quente excessiva (δ_hot = ${hotClearanceMm.toFixed(3)} mm > ${inp.maxRecommendedMm.toFixed(2)} mm).`;
    }
    return {
        coldClearanceMm: inp.coldClearanceMm,
        rotorExpansionMm,
        casingExpansionMm,
        differentialExpansionMm,
        hotClearanceMm,
        status,
        alert,
    };
}
/**
 * Gera sugestão quantitativa preliminar quando a margem de separação lateral
 * em relação à rotação nominal está dentro da faixa de atenção/crítica (< 20%).
 */
function computeRotorDynamicsSuggestion(params) {
    const { nominalRpm, nc1Rpm } = params;
    if (!Number.isFinite(nominalRpm) || !Number.isFinite(nc1Rpm) || nominalRpm <= 0 || nc1Rpm <= 0) {
        return null;
    }
    const sepPct = params.separationNominalPct ?? ((nc1Rpm - nominalRpm) / nominalRpm) * 100.0;
    if (Math.abs(sepPct) >= 20.0) {
        return null;
    }
    const targetRigidNc1Rpm = nominalRpm * 1.25;
    const targetFlexibleNc1Rpm = nominalRpm * 0.7;
    const ratio = targetRigidNc1Rpm / nc1Rpm;
    const spanReductionPct = ratio > 1 ? (1 - 1 / Math.sqrt(ratio)) * 100 : 0;
    const shaftDiameterIncreasePct = ratio > 1 ? (Math.sqrt(ratio) - 1) * 100 : 0;
    const summaryText = `Sugestão: para operar rígido (+25%, ~${Math.round(targetRigidNc1Rpm)} rpm), ` +
        `reduzir vão entre mancais em ~${spanReductionPct.toFixed(1)}% ou elevar Ø do eixo em ~${shaftDiameterIncreasePct.toFixed(1)}% ` +
        `(alternativa flexível: ~${Math.round(targetFlexibleNc1Rpm)} rpm). Validar com mancais reais via Exportar Rotordinâmica.`;
    return {
        targetRigidNc1Rpm,
        targetFlexibleNc1Rpm,
        stiffnessFreqRatio: ratio,
        spanReductionPct,
        shaftDiameterIncreasePct,
        summaryText,
    };
}
/**
 * Estima a 1ª velocidade crítica lateral (método de Dunkerley com viga biapoiada)
 * e a 1ª frequência natural torcional do conjunto eixo + discos.
 */
function evaluateRotorDynamics(inp) {
    const L = Math.max(inp.bearingSpanM, 0.05);
    const d = Math.max(inp.shaftDiameterM, 0.02);
    const E = inp.youngModulusPa ?? 200e9;
    const G = inp.shearModulusPa ?? 78e9;
    const rho = inp.densityKgM3 ?? 7850;
    const tripRpm = inp.tripRpm ?? inp.nominalRpm * 1.1;
    // Momento de inércia de área da seção circular do eixo
    const I = (Math.PI * Math.pow(d, 4)) / 64.0;
    const A = (Math.PI * d * d) / 4.0;
    const muShaft = rho * A; // massa linear [kg/m]
    // 1ª frequência natural do eixo nu biapoiado: ω_s = (π/L)² * sqrt(E*I / (ρ*A))
    const omegaShaft = Math.pow(Math.PI / L, 2) * Math.sqrt((E * I) / Math.max(muShaft, 1e-6));
    let invOmegaSqSum = 1.0 / (omegaShaft * omegaShaft);
    // Contribuição de cada disco concentrado (Dunkerley): δ_ii = a² b² / (3 E I L)
    const disks = inp.disks ?? [];
    let jTotal = 0.5 * (muShaft * L) * Math.pow(d / 2, 2);
    for (const disk of disks) {
        if (disk.massKg <= 0)
            continue;
        const a = Math.min(Math.max(disk.axialPosM, 0.01 * L), 0.99 * L);
        const b = L - a;
        const flexCoeff = (a * a * b * b) / (3.0 * E * I * L);
        const invOmegaDiskSq = disk.massKg * flexCoeff;
        invOmegaSqSum += invOmegaDiskSq;
        const rDisk = (disk.outerDiameterM ?? d * 2.5) / 2.0;
        jTotal += 0.5 * disk.massKg * rDisk * rDisk;
    }
    const omega1 = 1.0 / Math.sqrt(Math.max(invOmegaSqSum, 1e-12));
    const firstLateralCriticalRpm = (omega1 * 60.0) / (2.0 * Math.PI);
    // 1ª frequência natural torcional estimada: k_t = G * J_p / (L / 2), ω_t = sqrt(k_t / J_eq)
    const Jp = (Math.PI * Math.pow(d, 4)) / 32.0;
    const kTorsion = (G * Jp) / Math.max(L * 0.5, 0.05);
    const jEq = Math.max(jTotal * 0.5, 1e-4);
    const omegaTorsion = Math.sqrt(kTorsion / jEq);
    const firstTorsionalFreqHz = omegaTorsion / (2.0 * Math.PI);
    const firstTorsionalCriticalRpm = firstTorsionalFreqHz * 60.0;
    const separationNominalPct = ((firstLateralCriticalRpm - inp.nominalRpm) / Math.max(inp.nominalRpm, 1)) * 100.0;
    const separationTripPct = ((firstLateralCriticalRpm - tripRpm) / Math.max(tripRpm, 1)) * 100.0;
    const minAbsSep = Math.min(Math.abs(separationNominalPct), Math.abs(separationTripPct));
    const regime = inp.nominalRpm < firstLateralCriticalRpm ? "subcritical" : "supercritical";
    const alerts = [];
    let status = "ok";
    if (minAbsSep < 10.0) {
        status = "critical";
        alerts.push(`CRÍTICO: 1ª velocidade crítica lateral (${firstLateralCriticalRpm.toFixed(0)} rpm) dentro de ±10% da faixa Nominal–Trip.`);
    }
    else if (minAbsSep < 20.0) {
        status = "warning";
        alerts.push(`ATENÇÃO: margem de separação lateral (${minAbsSep.toFixed(1)}%) abaixo de 20% recomendado (API 612).`);
    }
    const suggestion = status !== "ok"
        ? computeRotorDynamicsSuggestion({
            nominalRpm: inp.nominalRpm,
            nc1Rpm: firstLateralCriticalRpm,
            separationNominalPct,
        })
        : null;
    return {
        firstLateralCriticalRpm,
        firstTorsionalFreqHz,
        firstTorsionalCriticalRpm,
        separationNominalPct,
        separationTripPct,
        status,
        regime,
        alerts,
        ...(suggestion ? { suggestion } : {}),
    };
}
