"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StageMechanics = void 0;
exports.resolveStageCatalog = resolveStageCatalog;
exports.evaluateBladeRootStressFromCatalog = evaluateBladeRootStressFromCatalog;
exports.computeStageAeroForces = computeStageAeroForces;
exports.thrustStatusFor = thrustStatusFor;
exports.thrustAdjustment = thrustAdjustment;
exports.computeNetAxialThrust = computeNetAxialThrust;
exports.computeShaftTorsion = computeShaftTorsion;
exports.torsionAdjustment = torsionAdjustment;
exports.evaluateHG20RootDetails = evaluateHG20RootDetails;
exports.evaluateTBRootDetails = evaluateTBRootDetails;
exports.evaluateTB25RootDetails = evaluateTB25RootDetails;
exports.evaluateTB32RootDetails = evaluateTB32RootDetails;
exports.evaluateTB40RootDetails = evaluateTB40RootDetails;
exports.evaluateShroudStress = evaluateShroudStress;
exports.equivalentRotorDisk = equivalentRotorDisk;
exports.computeRotorInertia = computeRotorInertia;
exports.computeAxialThrustSuggestion = computeAxialThrustSuggestion;
exports.computeShaftTorsionSuggestion = computeShaftTorsionSuggestion;
exports.computeBladeRootStressSuggestion = computeBladeRootStressSuggestion;
const catalogRegistry_1 = require("./catalogRegistry");
const fixations_1 = require("./fixations");
const fixationsHG_1 = require("./fixationsHG");
const fixationsTB25_1 = require("./fixationsTB25");
const fixationsTB32_1 = require("./fixationsTB32");
const fixationsTB40_1 = require("./fixationsTB40");
const materials_1 = require("./materials");
const profiles20R60_1 = require("./profiles20R60");
const profiles20A115_1 = require("./profiles20A115");
const profiles25A115_1 = require("./profiles25A115");
const profiles32A115_1 = require("./profiles32A115");
const profiles36A115_1 = require("./profiles36A115");
const sectionProperties_1 = require("./sectionProperties");
const AREA_50A127_MM2 = (0, sectionProperties_1.getSerieASectionProperties)("50A127").areaMm2;
const SERIE_A_MAP = {
    "20A115": {
        code: profiles20A115_1.PROFILE_20A115.code,
        areaMm2: profiles20A115_1.PROFILE_20A115.areaMm2,
        weightKgPerM: profiles20A115_1.PROFILE_20A115.weightKgPerM,
    },
    "25A115": {
        code: profiles25A115_1.PROFILE_25A115.code,
        areaMm2: profiles25A115_1.PROFILE_25A115.areaMm2,
        weightKgPerM: profiles25A115_1.PROFILE_25A115.weightKgPerM,
    },
    "32A115": {
        code: profiles32A115_1.PROFILE_32A115.code,
        areaMm2: profiles32A115_1.PROFILE_32A115.areaMm2,
        weightKgPerM: profiles32A115_1.PROFILE_32A115.weightKgPerM,
    },
    "36A115": {
        code: profiles36A115_1.PROFILE_36A115.code,
        areaMm2: profiles36A115_1.PROFILE_36A115.areaMm2,
        weightKgPerM: profiles36A115_1.PROFILE_36A115.weightKgPerM,
    },
    "50A127": {
        code: "50A127",
        areaMm2: AREA_50A127_MM2,
        weightKgPerM: AREA_50A127_MM2 * 1e-6 * 7850,
    },
};
function resolveStageCatalog(ref) {
    if (!ref)
        return {};
    if (ref.type === "TB") {
        return { fixationTB: (0, fixations_1.getFixationTB)(ref.size) };
    }
    if (ref.type === "20R60") {
        return { profile20R60: (0, profiles20R60_1.getProfile20R60)(ref.size) };
    }
    const custom = ref.type === "CUSTOM_COMBO" ? ref : null;
    const combo = custom ? (0, catalogRegistry_1.getComboByLabel)(custom.label) : undefined;
    const code = combo?.airfoilCode ?? custom?.airfoilCode ?? ref.type;
    const af = (0, catalogRegistry_1.getAirfoilByCode)(code);
    let airfoil = SERIE_A_MAP[code];
    if (af && af.id > 0) {
        let areaMm2 = af.areaMm2 ?? 0;
        if (!areaMm2 && af.points && af.points.length >= 3) {
            try {
                areaMm2 = (0, sectionProperties_1.getSerieASectionProperties)(code).areaMm2;
            }
            catch {
                return {};
            }
        }
        const weightKgPerM = af.weightKgPerM ?? areaMm2 * 0.00785;
        if (areaMm2 > 0 && weightKgPerM > 0)
            airfoil = { code, areaMm2, weightKgPerM };
    }
    const rootCode = combo?.rootCode ?? custom?.rootCode ??
        ("fixationHG" in ref && ref.fixationHG ? "HG-" + ref.fixationHG :
            "fixationTB25" in ref && ref.fixationTB25 ? "TB25-PINHEIRO" :
                "fixationTB32" in ref ? "TB32-PINHEIRO" : "fixationTB40" in ref ? "TB40-PINHEIRO" : "");
    const root = (0, catalogRegistry_1.getRootByCode)(rootCode);
    const resolved = { airfoil, root };
    const tb = (spec) => root ? { ...spec, topWidthMm: root.topWidthMm, neck1WidthMm: root.neck1WidthMm,
        neck2WidthMm: root.neck2WidthMm ?? spec.neck2WidthMm, totalHeightMm: root.totalHeightMm,
        flankAngleDeg: root.flankAngleDeg ?? spec.flankAngleDeg } : spec;
    if (rootCode === "TB25-PINHEIRO")
        resolved.fixationTB25 = tb(fixationsTB25_1.FIXATION_TB25_32A115);
    else if (rootCode === "TB32-PINHEIRO")
        resolved.fixationTB32 = tb(fixationsTB32_1.FIXATION_TB32_36A115);
    else if (rootCode === "TB40-PINHEIRO")
        resolved.fixationTB40 = tb(fixationsTB40_1.FIXATION_TB40_50A127);
    else if (root?.family === "HG" || rootCode === "HG-16" || rootCode === "HG-20") {
        const hg = (0, fixationsHG_1.getFixationHG)(rootCode === "HG-16" ? 16 : 20);
        resolved.fixationHG = root ? { ...hg, baseWidth: root.topWidthMm, neckWidth: root.neck1WidthMm,
            totalHeight: root.totalHeightMm, flankAngleDeg: root.flankAngleDeg ?? hg.flankAngleDeg } : hg;
    }
    return resolved;
}
/**
 * Calcula força centrífuga e tensões nominais usando o catálogo real do estágio.
 * Retorna `null` quando o estágio não possui perfil Série A cadastrado + HG-20.
 */
function evaluateBladeRootStressFromCatalog(input) {
    const resolved = resolveStageCatalog(input.profileRef);
    if (!resolved.airfoil ||
        (!resolved.root && !resolved.fixationHG && !resolved.fixationTB25 && !resolved.fixationTB32 && !resolved.fixationTB40)) {
        return null;
    }
    const omega = (2 * Math.PI * input.rpm) / 60;
    const rMeanM = input.dMeanM / 2;
    const shroudFactor = input.shroudMassFactor ?? 1.0;
    const bladeMassKg = resolved.airfoil.weightKgPerM * input.bladeHeightM * shroudFactor;
    const centrifugalForceN = bladeMassKg * omega * omega * rMeanM;
    const airfoilRootStressMPa = centrifugalForceN / resolved.airfoil.areaMm2;
    if (resolved.fixationTB40) {
        const tb40Details = evaluateTB40RootDetails({
            centrifugalForceN,
            tb40: resolved.fixationTB40,
            rootAxialWidthMm: input.rootAxialWidthMm,
        });
        return {
            usedCatalog: true,
            airfoilCode: resolved.airfoil.code,
            fixationCode: "TB40",
            bladeMassKg,
            centrifugalForceN,
            airfoilRootStressMPa,
            neckStressMPa: tb40Details.governingTensileStressMPa,
        };
    }
    if (resolved.fixationTB32) {
        const tb32Details = evaluateTB32RootDetails({
            centrifugalForceN,
            tb32: resolved.fixationTB32,
            rootAxialWidthMm: input.rootAxialWidthMm,
        });
        return {
            usedCatalog: true,
            airfoilCode: resolved.airfoil.code,
            fixationCode: "TB32",
            bladeMassKg,
            centrifugalForceN,
            airfoilRootStressMPa,
            neckStressMPa: tb32Details.governingTensileStressMPa,
        };
    }
    if (resolved.fixationTB25) {
        const tb25Details = evaluateTB25RootDetails({
            centrifugalForceN,
            tb25: resolved.fixationTB25,
            rootAxialWidthMm: input.rootAxialWidthMm,
        });
        return {
            usedCatalog: true,
            airfoilCode: resolved.airfoil.code,
            fixationCode: "TB25",
            bladeMassKg,
            centrifugalForceN,
            airfoilRootStressMPa,
            neckStressMPa: tb25Details.governingTensileStressMPa,
        };
    }
    if (!resolved.fixationHG) {
        const root = resolved.root;
        const width = input.rootAxialWidthMm ?? root.topWidthMm;
        const neck = Math.min(root.neck1WidthMm, root.neck2WidthMm ?? root.neck1WidthMm);
        if (!(width > 0 && neck > 0))
            return null;
        return { usedCatalog: true, airfoilCode: resolved.airfoil.code, fixationCode: root.code,
            bladeMassKg, centrifugalForceN, airfoilRootStressMPa, neckStressMPa: centrifugalForceN / (width * neck) };
    }
    const hg = resolved.fixationHG;
    const rootAxialWidthMm = input.rootAxialWidthMm ?? hg.baseWidth;
    const neckAreaMm2 = hg.neckWidth * rootAxialWidthMm;
    const neckStressMPa = centrifugalForceN / neckAreaMm2;
    return {
        usedCatalog: true,
        airfoilCode: resolved.airfoil.code,
        fixationCode: resolved.root?.code ?? `HG-${hg.size}`,
        bladeMassKg,
        centrifugalForceN,
        airfoilRootStressMPa,
        neckStressMPa,
    };
}
class StageMechanics {
    static evaluate_stage(params) {
        const rho_mat = params.rho_mat_kg_m3 ?? 7800.0;
        const area_ratio = params.area_ratio_tip_root ?? 0.5;
        const sigma_adm = params.sigma_adm_mpa ?? 450.0;
        const n_rps = params.rpm / 60.0;
        const omega = Math.PI * params.d_mean_m * params.l2_m;
        const c1a = params.c1_m_s * Math.sin((params.alpha1_deg * Math.PI) / 180.0);
        const c2a = params.c2_m_s * Math.sin((params.alpha2_deg * Math.PI) / 180.0);
        const Ra_n = params.mass_flow_kg_s * (c1a - c2a) + (params.P1_pa - params.P2_pa) * omega;
        const inv_k = 0.35 + 0.65 * Math.max(Math.min(area_ratio, 1.0), 0.1);
        const k_razgr = 1.0 / inv_k;
        const sigma_pa = (2.0 / k_razgr) * rho_mat * Math.PI * n_rps * n_rps * omega;
        const sigma_mpa = sigma_pa / 1e6;
        const alerts = [];
        if (sigma_mpa > sigma_adm) {
            alerts.push(`Tensão centrífuga na raiz (${sigma_mpa.toFixed(1)} MPa) excede limite admissível (${sigma_adm.toFixed(0)} MPa).`);
        }
        return {
            annular_area_m2: omega,
            axial_thrust_kn: Ra_n / 1e3,
            centrifugal_stress_mpa: sigma_mpa,
            taper_unload_factor: k_razgr,
            alerts,
        };
    }
    static evaluate_balance_piston(params) {
        const n_teeth = params.n_teeth ?? 24;
        const radial_clearance = params.radial_clearance_m ?? 0.0005;
        const mu_seal = params.mu_seal ?? 0.7;
        const max_bearing = params.max_bearing_thrust_kn ?? 120.0;
        if (params.d_piston_m <= params.d_shaft_m) {
            throw new Error("d_piston_m deve ser maior que d_shaft_m.");
        }
        if (params.P_high_pa <= params.P_low_pa) {
            throw new Error("P_high_pa deve ser maior que P_low_pa.");
        }
        const area_piston = 0.25 * Math.PI * (params.d_piston_m * params.d_piston_m - params.d_shaft_m * params.d_shaft_m);
        const piston_force_kn = ((params.P_high_pa - params.P_low_pa) * area_piston) / 1e3;
        const residual_thrust_kn = params.total_stage_thrust_kn - piston_force_kn;
        const F_seal = Math.PI * params.d_piston_m * radial_clearance;
        const leakage = mu_seal *
            F_seal *
            Math.sqrt((params.P_high_pa * params.P_high_pa - params.P_low_pa * params.P_low_pa) /
                (Math.max(n_teeth, 1) * params.P_high_pa * params.v_high_m3_kg));
        const alerts = [];
        if (Math.abs(residual_thrust_kn) > max_bearing) {
            alerts.push(`Empuxo residual no mancal de escora (${residual_thrust_kn.toFixed(1)} kN) excede o limite (${max_bearing.toFixed(0)} kN).`);
        }
        if (residual_thrust_kn < 0) {
            alerts.push(`Empuxo residual negativo (${residual_thrust_kn.toFixed(1)} kN): pistão superdimensionado (inversão de carga no mancal de escora).`);
        }
        return {
            piston_area_m2: area_piston,
            piston_force_kn,
            residual_thrust_kn,
            leakage_flow_kg_s: leakage,
            alerts,
        };
    }
    static drum_step_thrust_kn(d_from_m, d_to_m, P_step_pa, P_ref_pa = 0.0) {
        const area = 0.25 * Math.PI * (d_to_m * d_to_m - d_from_m * d_from_m);
        return (area * (P_step_pa - P_ref_pa)) / 1e3;
    }
}
exports.StageMechanics = StageMechanics;
function computeStageAeroForces(input) {
    const a1 = (input.alpha1Deg * Math.PI) / 180;
    const a2 = (input.alpha2Deg * Math.PI) / 180;
    const tangentialTotalN = input.massFlowKgS * (input.c1MS * Math.cos(a1) + input.c2MS * Math.cos(a2));
    const axialMomentumN = input.massFlowKgS * (input.c1MS * Math.sin(a1) - input.c2MS * Math.sin(a2));
    const axialPressureN = (input.p1StaticPa - input.p2StaticPa) * input.annulusAreaM2;
    const axialTotalN = axialMomentumN + axialPressureN;
    return {
        tangentialTotalN,
        axialMomentumN,
        axialPressureN,
        axialTotalN,
        ...(input.bladeCount && input.bladeCount > 0
            ? {
                tangentialPerBladeN: tangentialTotalN / input.bladeCount,
                axialPerBladeN: axialTotalN / input.bladeCount,
            }
            : {}),
    };
}
function thrustStatusFor(utilizationPct) {
    return utilizationPct <= 70 ? "ok" : utilizationPct <= 100 ? "warning" : "fail";
}
function thrustAdjustment(netThrustN, capacityN) {
    if (!capacityN || capacityN <= 0 || !Number.isFinite(capacityN) || !Number.isFinite(netThrustN))
        return null;
    if (thrustStatusFor(Math.abs(netThrustN) / capacityN * 100) === "ok")
        return null;
    const loadKN = Math.abs(netThrustN) / 1000;
    const targetThrustKN = 0.65 * capacityN / 1000;
    const extraPistonKN = loadKN - targetThrustKN;
    return {
        targetThrustKN, extraPistonKN, suggestedBearingKN: loadKN / 0.65,
        pistonDeltaKN: -Math.sign(netThrustN) * extraPistonKN,
    };
}
function computeNetAxialThrust(params) {
    const stagesAxialThrustN = params.stageAxialForcesN.reduce((a, b) => a + b, 0);
    let drumStepsThrustN = 0;
    const hasDrumSteps = Array.isArray(params.drumSteps) && params.drumSteps.length > 0;
    if (hasDrumSteps) {
        for (const step of params.drumSteps) {
            const dir = step.direction ?? 1;
            const areaM2 = (Math.PI / 4) * (step.dOuterM ** 2 - step.dInnerM ** 2);
            drumStepsThrustN += dir * step.pressurePa * areaM2;
        }
    }
    let balancePistonForceN = 0;
    if (params.balancePiston) {
        const { diameterM, pHighPa, pLowPa, shaftDiameterM = 0 } = params.balancePiston;
        const areaM2 = (Math.PI / 4) * (diameterM ** 2 - shaftDiameterM ** 2);
        balancePistonForceN = -(pHighPa - pLowPa) * areaM2;
    }
    const netThrustN = stagesAxialThrustN + drumStepsThrustN + balancePistonForceN;
    if (!params.bearingMaxThrustN || params.bearingMaxThrustN <= 0) {
        return {
            stagesAxialThrustN,
            ...(hasDrumSteps ? { drumStepsThrustN } : {}),
            balancePistonForceN,
            netThrustN,
        };
    }
    const utilizationPct = (Math.abs(netThrustN) / params.bearingMaxThrustN) * 100;
    const status = thrustStatusFor(utilizationPct);
    return {
        stagesAxialThrustN,
        ...(hasDrumSteps ? { drumStepsThrustN } : {}),
        balancePistonForceN,
        netThrustN,
        utilizationPct,
        status,
    };
}
function computeShaftTorsion(params) {
    const omega = (2 * Math.PI * params.rpm) / 60;
    const torqueNm = params.powerWatts / Math.max(omega, 1e-9);
    const torqueNmm = torqueNm * 1000;
    const wpMm3 = (Math.PI * params.shaftDiameterMm ** 3) / 16;
    const nominalShearMPa = torqueNmm / wpMm3;
    const peakShearMPa = nominalShearMPa * (params.kt ?? 1.0);
    return { torqueNm, nominalShearMPa, peakShearMPa, shaftDiameterMm: params.shaftDiameterMm };
}
// Solid shaft, unchanged torque, material, temperature and stress concentration.
function torsionAdjustment(factor, diameterMm, target = 1.5) {
    if (!(factor > 0 && factor < target && Number.isFinite(target)))
        return null;
    const ratio = target / factor;
    if (!Number.isFinite(ratio * 100))
        return null;
    const scale = Math.cbrt(ratio);
    return {
        target, excessPct: (ratio - 1) * 100, increasePct: (scale - 1) * 100,
        minimumDiameterMm: diameterMm && diameterMm > 0 && Number.isFinite(diameterMm * scale)
            ? diameterMm * scale : null,
    };
}
function evaluateHG20RootDetails(params) {
    const axialMm = params.rootAxialWidthMm ?? params.hg.baseWidth;
    const neckAreaMm2 = params.hg.neckWidth * axialMm;
    const singleShoulderWidthMm = (params.hg.baseWidth - params.hg.neckWidth) / 2;
    const totalBearingAreaMm2 = 2 * singleShoulderWidthMm * axialMm;
    const shearHeightMm = Math.max(params.hg.lowerHeight - params.hg.chamferHeight, 1);
    const totalShearAreaMm2 = 2 * shearHeightMm * axialMm;
    return {
        fixationCode: `HG-${params.hg.size}`,
        neckStressMPa: params.centrifugalForceN / neckAreaMm2,
        bearingStressMPa: params.centrifugalForceN / totalBearingAreaMm2,
        shearStressMPa: params.centrifugalForceN / totalShearAreaMm2,
    };
}
function evaluateTBRootDetails(params) {
    const axialMm = params.rootAxialWidthMm ?? params.tb.L1;
    const neckAreaMm2 = params.tb.B1 * axialMm;
    const totalBearingAreaMm2 = Math.max(params.tb.B2 - params.tb.B1, 0.5) * axialMm;
    const totalShearAreaMm2 = 2 * params.tb.L2 * axialMm;
    return {
        fixationCode: `TB${params.tb.size}`,
        neckStressMPa: params.centrifugalForceN / neckAreaMm2,
        bearingStressMPa: params.centrifugalForceN / totalBearingAreaMm2,
        shearStressMPa: params.centrifugalForceN / totalShearAreaMm2,
    };
}
function evaluateTB25RootDetails(params) {
    const { centrifugalForceN, tb25 } = params;
    const axialMm = params.rootAxialWidthMm ?? tb25.topWidthMm;
    const neck1AreaMm2 = tb25.neck1WidthMm * axialMm;
    const neck2AreaMm2 = tb25.neck2WidthMm * axialMm;
    const neck1StressMPa = centrifugalForceN / neck1AreaMm2;
    const neck2StressMPa = (0.5 * centrifugalForceN) / neck2AreaMm2;
    const shoulder1PerSideMm = (tb25.topWidthMm - tb25.neck1WidthMm) / 2;
    const shoulder2PerSideMm = (tb25.tooth2OuterWidthMm - tb25.neck2WidthMm) / 2;
    const cosFlank = Math.cos((tb25.flankAngleDeg * Math.PI) / 180);
    const totalBearingAreaMm2 = 2 * ((shoulder1PerSideMm + shoulder2PerSideMm) / cosFlank) * axialMm;
    const bearingStressMPa = centrifugalForceN / totalBearingAreaMm2;
    const totalShearAreaMm2 = 4 * tb25.toothThicknessMm * axialMm;
    const shearStressMPa = centrifugalForceN / totalShearAreaMm2;
    return {
        fixationCode: "TB25",
        neck1StressMPa,
        neck2StressMPa,
        bearingStressMPa,
        shearStressMPa,
        governingTensileStressMPa: Math.max(neck1StressMPa, neck2StressMPa),
    };
}
function evaluateTB32RootDetails(params) {
    const { centrifugalForceN, tb32 } = params;
    const axialMm = params.rootAxialWidthMm ?? tb32.topWidthMm; // fallback: 32 mm
    const neck1AreaMm2 = tb32.neck1WidthMm * axialMm;
    const neck2AreaMm2 = tb32.neck2WidthMm * axialMm;
    const neck1StressMPa = centrifugalForceN / neck1AreaMm2;
    const neck2StressMPa = (0.5 * centrifugalForceN) / neck2AreaMm2;
    const shoulder1PerSideMm = (tb32.topWidthMm - tb32.neck1WidthMm) / 2;
    const shoulder2PerSideMm = (tb32.tooth2OuterWidthMm - tb32.neck2WidthMm) / 2;
    const cosFlank = Math.cos((tb32.flankAngleDeg * Math.PI) / 180);
    const totalBearingAreaMm2 = 2 * ((shoulder1PerSideMm + shoulder2PerSideMm) / cosFlank) * axialMm;
    const bearingStressMPa = centrifugalForceN / totalBearingAreaMm2;
    const totalShearAreaMm2 = 4 * tb32.toothThicknessMm * axialMm;
    const shearStressMPa = centrifugalForceN / totalShearAreaMm2;
    return {
        fixationCode: "TB32",
        neck1StressMPa,
        neck2StressMPa,
        bearingStressMPa,
        shearStressMPa,
        governingTensileStressMPa: Math.max(neck1StressMPa, neck2StressMPa),
    };
}
function evaluateTB40RootDetails(params) {
    const { centrifugalForceN, tb40 } = params;
    const axialMm = params.rootAxialWidthMm ?? tb40.topWidthMm; // fallback: 40 mm
    const neck1AreaMm2 = tb40.neck1WidthMm * axialMm;
    const neck2AreaMm2 = tb40.neck2WidthMm * axialMm;
    const neck1StressMPa = centrifugalForceN / neck1AreaMm2;
    const neck2StressMPa = (0.5 * centrifugalForceN) / neck2AreaMm2;
    const shoulder1PerSideMm = (tb40.topWidthMm - tb40.neck1WidthMm) / 2;
    const shoulder2PerSideMm = (tb40.tooth2OuterWidthMm - tb40.neck2WidthMm) / 2;
    const cosFlank = Math.cos((tb40.flankAngleDeg * Math.PI) / 180);
    const totalBearingAreaMm2 = 2 * ((shoulder1PerSideMm + shoulder2PerSideMm) / cosFlank) * axialMm;
    const bearingStressMPa = centrifugalForceN / totalBearingAreaMm2;
    const totalShearAreaMm2 = 4 * tb40.toothThicknessMm * axialMm;
    const shearStressMPa = centrifugalForceN / totalShearAreaMm2;
    return {
        fixationCode: "TB40",
        neck1StressMPa,
        neck2StressMPa,
        bearingStressMPa,
        shearStressMPa,
        governingTensileStressMPa: Math.max(neck1StressMPa, neck2StressMPa),
    };
}
/**
 * Calcula a massa real da bandagem (shroud) por palheta, a força centrífuga no raio da ponta
 * (r_tip = r_m + l_2/2) e a tensão de cisalhamento nas espigas/rebites (quando tenon_diameter_mm é informado).
 */
function evaluateShroudStress(params) {
    const { shroud, dMeanM, bladeHeightM, rpm } = params;
    const matId = params.materialId ?? "X20CrMo13";
    const rho = shroud.density_kg_m3 ?? materials_1.MATERIALS[matId]?.densityKgM3 ?? 7800;
    const pitchMm = shroud.pitch_mm ?? params.defaultPitchMm ?? 25.0;
    const tM = Math.max(shroud.thickness_mm, 0) / 1000.0;
    const wM = Math.max(shroud.width_mm, 0) / 1000.0;
    const pM = Math.max(pitchMm, 0) / 1000.0;
    const shroudMassKg = rho * tM * wM * pM;
    const omega = (2 * Math.PI * rpm) / 60.0;
    const rTipM = dMeanM / 2.0 + bladeHeightM / 2.0;
    const shroudCentrifugalForceN = shroudMassKg * omega * omega * rTipM;
    let tenonShearStressMPa;
    let tenonSafety;
    if (shroud.tenon_diameter_mm != null && shroud.tenon_diameter_mm > 0) {
        const nTenons = Math.max(shroud.n_tenons_per_blade ?? 1, 1);
        const tenonAreaMm2 = nTenons * (Math.PI * shroud.tenon_diameter_mm * shroud.tenon_diameter_mm) / 4.0;
        tenonShearStressMPa = shroudCentrifugalForceN / Math.max(tenonAreaMm2, 1e-6);
        tenonSafety = (0, materials_1.evaluateSafetyFactor)({
            materialId: matId,
            tempC: params.tempC ?? 350,
            stressMPa: tenonShearStressMPa,
            mode: "shear",
        });
    }
    return {
        shroudMassKg,
        shroudCentrifugalForceN,
        tenonShearStressMPa,
        tenonSafety,
    };
}
function equivalentRotorDisk(st, dShaft, rho = 7850) {
    const rOuter = Math.max(st.dMeanM / 2.0, dShaft / 2.0);
    const diskMass = st.diskMassKg ??
        rho * Math.PI * Math.max(rOuter * rOuter - Math.pow(dShaft / 2.0, 2), 0.001) * Math.max(st.bladeHeightM * 0.35, 0.025);
    const diskJ = 0.5 * diskMass * (rOuter * rOuter + Math.pow(dShaft / 2.0, 2));
    return { diskMass, diskJ };
}
/**
 * Calcula massa total estimada do rotor (eixo + discos/estágios),
 * centro de gravidade axial (mm), momento de inércia polar J (kg·m²) e GD² = 4·J.
 */
function computeRotorInertia(inp) {
    const rho = inp.densityKgM3 ?? 7850;
    const L = Math.max(inp.bearingSpanM, 0.05);
    const dShaft = Math.max(inp.shaftDiameterM, 0.02);
    const shaftMassKg = rho * ((Math.PI * dShaft * dShaft) / 4.0) * L;
    const shaftJ = 0.5 * shaftMassKg * Math.pow(dShaft / 2.0, 2);
    let totalMassKg = shaftMassKg;
    let momentAxialKgM = shaftMassKg * (L / 2.0);
    let totalJ = shaftJ;
    for (const st of inp.stages) {
        const { diskMass, diskJ } = equivalentRotorDisk(st, dShaft, rho);
        totalMassKg += diskMass;
        momentAxialKgM += diskMass * st.axialPosM;
        totalJ += diskJ;
    }
    const cgAxialMm = (momentAxialKgM / Math.max(totalMassKg, 1e-6)) * 1000.0;
    const gd2KgM2 = 4.0 * totalJ;
    return {
        rotorMassKg: totalMassKg,
        cgAxialMm,
        polarInertiaKgM2: totalJ,
        gd2KgM2,
    };
}
function computeAxialThrustSuggestion(params) {
    const { netThrustKN, thrustCapacityKN, targetUtilizationPct = 65 } = params;
    if (!Number.isFinite(netThrustKN) ||
        !Number.isFinite(thrustCapacityKN) ||
        thrustCapacityKN <= 0 ||
        !Number.isFinite(targetUtilizationPct) ||
        targetUtilizationPct <= 0) {
        return null;
    }
    const absNet = Math.abs(netThrustKN);
    const utilizationPct = (absNet / thrustCapacityKN) * 100;
    if (utilizationPct <= 70) {
        return null;
    }
    const targetThrustKN = (targetUtilizationPct / 100) * thrustCapacityKN;
    const extraPistonKN = Math.max(0, absNet - targetThrustKN);
    const suggestedBearingKN = absNet / (targetUtilizationPct / 100);
    const fmtExtra = extraPistonKN.toFixed(1).replace(".", ",");
    const fmtBearing = Math.ceil(suggestedBearingKN).toFixed(0);
    const message = `Sugestão: aumentar compensação do pistão (AK) em ~${fmtExtra} kN (meta ${targetUtilizationPct.toFixed(0)}%) ou elevar capacidade do mancal para ≥ ${fmtBearing} kN.`;
    return {
        utilizationPct,
        targetThrustKN,
        extraPistonKN,
        suggestedBearingKN,
        message,
    };
}
function computeShaftTorsionSuggestion(params) {
    const { safetyFactor, targetSafetyFactor = 2.0, currentDiameterMm } = params;
    if (!Number.isFinite(safetyFactor) ||
        safetyFactor <= 0 ||
        !Number.isFinite(targetSafetyFactor) ||
        targetSafetyFactor <= 0 ||
        safetyFactor >= targetSafetyFactor) {
        return null;
    }
    const ratio = Math.cbrt(targetSafetyFactor / safetyFactor);
    const diameterIncreasePct = (ratio - 1) * 100;
    const suggestedDiameterMm = currentDiameterMm != null && Number.isFinite(currentDiameterMm) && currentDiameterMm > 0
        ? currentDiameterMm * ratio
        : null;
    const fmtPct = diameterIncreasePct.toFixed(1).replace(".", ",");
    const fmtTarget = targetSafetyFactor.toFixed(1).replace(".", ",");
    const diamHint = suggestedDiameterMm != null ? ` (para ~${Math.ceil(suggestedDiameterMm)} mm)` : "";
    const message = `Sugestão: elevar Ø do eixo em ~${fmtPct}%${diamHint} ou revisar material/forjado para atingir FS ≥ ${fmtTarget}.`;
    return {
        diameterIncreasePct,
        suggestedDiameterMm,
        message,
    };
}
function computeBladeRootStressSuggestion(params) {
    const { safetyFactor, targetSafetyFactor = 1.5, centrifugalStressMPa = 0, bendingStressMPa = 0, rootAxialWidthMm, profileLabel, status, } = params;
    if (status === "ok" ||
        !Number.isFinite(safetyFactor) ||
        safetyFactor <= 0 ||
        !Number.isFinite(targetSafetyFactor) ||
        targetSafetyFactor <= 0 ||
        safetyFactor >= targetSafetyFactor) {
        return null;
    }
    const ratio = targetSafetyFactor / safetyFactor;
    const requiredStrengthIncreasePct = (ratio - 1) * 100;
    const cf = Math.max(0, Number.isFinite(centrifugalStressMPa) ? centrifugalStressMPa : 0);
    const bend = Math.max(0, Number.isFinite(bendingStressMPa) ? bendingStressMPa : 0);
    const total = cf + bend;
    let dominantComponent = "mixed";
    if (total > 0) {
        const cfShare = cf / total;
        const bendShare = bend / total;
        if (cfShare >= 0.65)
            dominantComponent = "centrifugal";
        else if (bendShare >= 0.65)
            dominantComponent = "bending";
    }
    // Para flexão dominante W ∝ b² (ou A ∝ b para tração): estimativa preliminar de aumento de largura axial
    const estimatedRootWidthIncreasePct = bend > 0
        ? dominantComponent === "bending"
            ? (Math.sqrt(ratio) - 1) * 100
            : requiredStrengthIncreasePct
        : null;
    const fmtReq = requiredStrengthIncreasePct.toFixed(1).replace(".", ",");
    const fmtTarget = targetSafetyFactor.toFixed(1).replace(".", ",");
    const isHG = profileLabel?.toUpperCase().includes("HG");
    const rootHint = isHG ? " (ex.: migrar HG → TB)" : "";
    let actionDetail;
    if (dominantComponent === "centrifugal") {
        actionDetail = `predomínio centrífugo — reduzir altura/massa da palheta, elevar resistência do material em ~${fmtReq}% ou adotar pé mais robusto${rootHint}`;
    }
    else if (dominantComponent === "bending") {
        const widthHint = estimatedRootWidthIncreasePct != null
            ? rootAxialWidthMm != null && rootAxialWidthMm > 0
                ? `aumentar largura axial/corda em ~${estimatedRootWidthIncreasePct.toFixed(1).replace(".", ",")}% (para ~${Math.ceil(rootAxialWidthMm * (1 + estimatedRootWidthIncreasePct / 100))} mm)`
                : `aumentar largura axial/corda em ~${estimatedRootWidthIncreasePct.toFixed(1).replace(".", ",")}%`
            : `elevar seção resistente`;
        actionDetail = `predomínio de flexão — ${widthHint} ou adotar perfil/pé de porte superior${rootHint}`;
    }
    else {
        actionDetail = `esforço combinado (centrífuga + flexão) — reduzir tensão equivalente em ~${fmtReq}% via perfil/pé maior${rootHint} ou material superior`;
    }
    const message = `Sugestão (FS ≥ ${fmtTarget}): ${actionDetail}.`;
    return {
        requiredStrengthIncreasePct,
        dominantComponent,
        estimatedRootWidthIncreasePct,
        message,
    };
}
