"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StageLosses = void 0;
exports.reynoldsLossFactor = reynoldsLossFactor;
exports.computeCascadeProfileAndSecondaryLoss = computeCascadeProfileAndSecondaryLoss;
/**
 * Fator de correção de perda por número de Reynolds (Re = c * b / ν)
 * baseado em correlações clássicas de cascatas (Craig & Cox / Kacker & Okapuu).
 */
function reynoldsLossFactor(params) {
    const reRef = params.reRef ?? 2e5;
    const re = Math.max(params.re, 1e3);
    if (re < reRef) {
        return Math.min(Math.pow(reRef / re, 0.2), 1.8);
    }
    if (re <= 1e6) {
        return 1.0;
    }
    return Math.max(Math.pow(1e6 / re, 0.05), 0.85);
}
/**
 * Correlação geométrica de perdas de perfil e secundária dependente de Re,
 * deflexão Δβ, passo relativo t̄ = t/b e altura relativa l̄ = l/b.
 */
function computeCascadeProfileAndSecondaryLoss(inp) {
    const c_end = inp.c_end ?? 0.015;
    const reynoldsFactor = inp.reynolds_number != null && inp.reynolds_number > 0
        ? reynoldsLossFactor({ re: inp.reynolds_number })
        : 1.0;
    // Penalização suave por deflexão elevada (Δβ > 60°)
    const deflFactor = inp.deflection_deg != null && inp.deflection_deg > 60
        ? 1.0 + 0.25 * Math.min((inp.deflection_deg - 60) / 100, 1.0)
        : 1.0;
    const zeta_friction = Math.max(inp.zeta_profile_base, 0.0) * reynoldsFactor * deflFactor;
    const rel_height = Math.max(inp.blade_height_l, 1e-4) / Math.max(inp.chord_b, 1e-4);
    const rel_pitch = inp.pitch_t && inp.pitch_t > 0 ? inp.pitch_t / Math.max(inp.chord_b, 1e-4) : null;
    const pitch_factor = rel_pitch !== null ? 1.0 + 0.15 * Math.abs(rel_pitch - 0.75) : 1.0;
    const zeta_secondary = (c_end / rel_height) * pitch_factor * deflFactor;
    return { reynoldsFactor, zeta_friction, zeta_secondary };
}
class StageLosses {
    static cascade_velocity_coeff(zeta_profile, chord_b, blade_height_l, c_end = 0.015) {
        const zeta_end = c_end * (chord_b / Math.max(blade_height_l, 1e-4));
        const zeta_total = Math.min(zeta_profile + zeta_end, 0.35);
        return Math.sqrt(1.0 - zeta_total);
    }
    /**
     * Decomposição detalhada de perdas em cascata:
     * ζ = ζ_pr + ζ_konc, com ζ_pr = ζ_tr + ζ_kr + ζ_voln + ζ_inc.
     * Quando os campos geométricos opcionais são omitidos, reduz-se à formulação clássica.
     */
    static cascade_loss_breakdown(inp) {
        const c_end = inp.c_end ?? 0.015;
        const reynoldsNumber = inp.reynolds_number != null && inp.reynolds_number > 0
            ? inp.reynolds_number
            : inp.velocity_m_s != null &&
                inp.velocity_m_s > 0 &&
                inp.kinematic_viscosity_m2_s != null &&
                inp.kinematic_viscosity_m2_s > 0
                ? (inp.velocity_m_s * Math.max(inp.chord_b, 1e-4)) / inp.kinematic_viscosity_m2_s
                : undefined;
        const { reynoldsFactor, zeta_friction, zeta_secondary } = computeCascadeProfileAndSecondaryLoss({
            zeta_profile_base: inp.zeta_profile,
            chord_b: inp.chord_b,
            blade_height_l: inp.blade_height_l,
            pitch_t: inp.pitch_t,
            deflection_deg: inp.deflection_deg,
            reynolds_number: reynoldsNumber ?? null,
            c_end,
        });
        // Perda de bordo de fuga: ζ_kr ≈ 0.18 * (Δ_kr / O)
        const zeta_trailing_edge = inp.trailing_edge_m && inp.trailing_edge_m > 0 && inp.throat_o && inp.throat_o > 0
            ? Math.min(0.18 * (inp.trailing_edge_m / inp.throat_o), 0.12)
            : 0.0;
        // Correção simplificada de perda por onda quando M > 1.0
        const zeta_wave = inp.mach != null && inp.mach > 1.0
            ? Math.min(0.08 * Math.pow(inp.mach - 1.0, 2), 0.12)
            : 0.0;
        // Perda de incidência quando β_1sk e β_1 são informados
        const zeta_incidence = inp.inlet_blade_angle_deg != null && inp.inlet_flow_angle_deg != null
            ? Math.min(0.00015 * Math.pow(inp.inlet_flow_angle_deg - inp.inlet_blade_angle_deg, 2), 0.08)
            : 0.0;
        const zeta_profile_total = zeta_friction + zeta_trailing_edge + zeta_wave + zeta_incidence;
        const zeta_total = Math.min(zeta_profile_total + zeta_secondary, 0.35);
        return {
            zeta_friction,
            zeta_trailing_edge,
            zeta_wave,
            zeta_incidence,
            zeta_profile_total,
            zeta_secondary,
            zeta_total,
            velocity_coeff: Math.sqrt(1.0 - zeta_total),
            ...(reynoldsNumber !== undefined ? { reynoldsNumber } : {}),
            reynoldsFactor,
        };
    }
    static tip_leakage_loss(d_mean, l_blade, delta_eq, area_nozzle_F1, reaction, eta_blading, is_drum_reaction = null) {
        const drum = is_drum_reaction === null ? reaction >= 0.35 : is_drum_reaction;
        let loss;
        if (drum) {
            const term = Math.max(1.0 + 1.8 * (l_blade / d_mean), 0.0);
            loss =
                ((2.0 * Math.PI * d_mean * delta_eq) / area_nozzle_F1) *
                    Math.sqrt(term) *
                    eta_blading;
        }
        else {
            const d_tip = d_mean + l_blade;
            const term = Math.max(reaction + 1.8 * (l_blade / d_mean), 0.0);
            loss =
                ((Math.PI * d_tip * delta_eq) / area_nozzle_F1) *
                    Math.sqrt(term) *
                    eta_blading;
        }
        return Math.min(loss, 0.25);
    }
    static diaphragm_leakage_loss(d_shaft_seal, delta_diaphragm, n_teeth, area_nozzle_F1, eta_blading, mu_seal = 0.7, mu1 = 0.97, k_y = 1.0) {
        if (delta_diaphragm <= 0.0 || d_shaft_seal <= 0.0)
            return 0.0;
        const F_y = Math.PI * d_shaft_seal * delta_diaphragm;
        const loss = ((k_y * mu_seal * F_y) / (mu1 * area_nozzle_F1 * Math.sqrt(Math.max(n_teeth, 1)))) *
            eta_blading;
        return Math.min(loss, 0.2);
    }
    static partial_admission_loss(e_partial, d_mean, l2, u, v2, mass_flow, E0, k_vent = 150.0) {
        if (e_partial >= 0.999)
            return 0.0;
        const N_vent = k_vent * (1.0 - e_partial) * d_mean * l2 * Math.pow(u / 100.0, 3) * (1.0 / v2);
        return N_vent / (mass_flow * E0);
    }
    static disk_friction_loss(d_mean, u, v_stage, mass_flow, E0, k_fr = 1.0) {
        const N_fr = k_fr * (d_mean * d_mean) * Math.pow(u / 100.0, 3) * (1.0 / v_stage) * 1e3;
        return N_fr / (mass_flow * E0);
    }
    static wetness_loss(x_in, x_out, alpha_baumann = 0.85, mode = "baumann") {
        const y_in = x_in === null ? 0.0 : Math.max(0.0, 1.0 - x_in);
        const y_out = x_out === null ? 0.0 : Math.max(0.0, 1.0 - x_out);
        const y_avg = 0.5 * (y_in + y_out);
        const linear = alpha_baumann * y_avg;
        if (mode === "enhanced" && y_avg > 0.05) {
            // Correção suave de supersaturação / região de Wilson para x_m < 0.95
            return linear + 1.4 * Math.pow(y_avg - 0.05, 2);
        }
        return linear;
    }
}
exports.StageLosses = StageLosses;
