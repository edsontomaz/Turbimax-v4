"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StageMechanics = void 0;
exports.resolveStageCatalog = resolveStageCatalog;
exports.evaluateBladeRootStressFromCatalog = evaluateBladeRootStressFromCatalog;
const fixations_1 = require("./fixations");
const fixationsHG_1 = require("./fixationsHG");
const profiles20R60_1 = require("./profiles20R60");
const profiles25A115_1 = require("./profiles25A115");
const SERIE_A_MAP = {
    "25A115": {
        code: profiles25A115_1.PROFILE_25A115.code,
        areaMm2: profiles25A115_1.PROFILE_25A115.areaMm2,
        weightKgPerM: profiles25A115_1.PROFILE_25A115.weightKgPerM,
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
    const airfoil = SERIE_A_MAP[ref.type];
    return {
        airfoil,
        fixationHG: (0, fixationsHG_1.getFixationHG)(ref.fixationHG),
    };
}
/**
 * Calcula força centrífuga e tensões nominais usando o catálogo real do estágio.
 * Retorna `null` quando o estágio não possui perfil Série A cadastrado + HG-20.
 */
function evaluateBladeRootStressFromCatalog(input) {
    const resolved = resolveStageCatalog(input.profileRef);
    if (!resolved.airfoil || !resolved.fixationHG) {
        return null;
    }
    const omega = (2 * Math.PI * input.rpm) / 60;
    const rMeanM = input.dMeanM / 2;
    const shroudFactor = input.shroudMassFactor ?? 1.0;
    // Massa do aerofólio = weightKgPerM [kg/m] * altura [m]
    const bladeMassKg = resolved.airfoil.weightKgPerM * input.bladeHeightM * shroudFactor;
    // F_c = m * omega^2 * r_m [N]
    const centrifugalForceN = bladeMassKg * omega * omega * rMeanM;
    // Tensão na raiz do aerofólio: F_c / área_seção [MPa] (1 N / 1 mm^2 = 1 MPa)
    const airfoilRootStressMPa = centrifugalForceN / resolved.airfoil.areaMm2;
    // Tensão média no pescoço do HG-20: F_c / (neckWidth * rootAxialWidth) [MPa]
    const rootAxialWidthMm = input.rootAxialWidthMm ?? resolved.fixationHG.baseWidth;
    const neckAreaMm2 = resolved.fixationHG.neckWidth * rootAxialWidthMm;
    const neckStressMPa = centrifugalForceN / neckAreaMm2;
    return {
        usedCatalog: true,
        airfoilCode: resolved.airfoil.code,
        fixationCode: `HG-${resolved.fixationHG.size}`,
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
