"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StageLosses = void 0;
class StageLosses {
    static cascade_velocity_coeff(zeta_profile, chord_b, blade_height_l, c_end = 0.015) {
        const zeta_end = c_end * (chord_b / Math.max(blade_height_l, 1e-4));
        const zeta_total = Math.min(zeta_profile + zeta_end, 0.35);
        return Math.sqrt(1.0 - zeta_total);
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
    static wetness_loss(x_in, x_out, alpha_baumann = 0.85) {
        const y_in = x_in === null ? 0.0 : Math.max(0.0, 1.0 - x_in);
        const y_out = x_out === null ? 0.0 : Math.max(0.0, 1.0 - x_out);
        const y_avg = 0.5 * (y_in + y_out);
        return alpha_baumann * y_avg;
    }
}
exports.StageLosses = StageLosses;
