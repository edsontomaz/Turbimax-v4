"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CycleBalance = void 0;
const steamProps_1 = require("./steamProps");
class CycleBalance {
    static solve(P_in, T_in, P_ex, m_dot_in, extractions, eta_section_guess = 0.85) {
        if (P_ex >= P_in) {
            throw new Error("A pressão de exaustão deve ser menor que a de admissão.");
        }
        const exts = [...extractions].sort((a, b) => b.pressure - a.pressure);
        const pressure_points = [...exts.map((e) => e.pressure), P_ex];
        const ext_flows = [...exts.map((e) => e.mass_flow), 0.0];
        let current_state = steamProps_1.SteamProperties.from_pt(P_in, T_in);
        let current_flow = m_dot_in;
        const sections = [];
        let total_power = 0.0;
        for (let i = 0; i < pressure_points.length; i++) {
            const P_next = pressure_points[i];
            const m_ext = ext_flows[i];
            if (current_flow <= 0) {
                throw new Error("A soma das extrações excede a vazão de admissão.");
            }
            const iso_state = steamProps_1.SteamProperties.from_ps(P_next, current_state.s);
            const h_drop_iso = current_state.h - iso_state.h;
            const h_drop_real = h_drop_iso * eta_section_guess;
            const h_out = current_state.h - h_drop_real;
            const out_state = steamProps_1.SteamProperties.from_ph(P_next, h_out);
            const power = current_flow * h_drop_real;
            total_power += power;
            sections.push({
                index: i + 1,
                inlet: current_state,
                outlet: out_state,
                mass_flow: current_flow,
                h_drop_iso,
                h_drop_real,
                eta_oi: eta_section_guess,
                power_w: power,
            });
            current_state = out_state;
            current_flow -= m_ext;
        }
        return {
            sections,
            total_internal_power_mw: total_power / 1e6,
            exhaust_state: current_state,
        };
    }
    static reheat_factor(H0_kj, eta_oi, z_stages, is_wet = false) {
        if (z_stages <= 1)
            return 0.0;
        const k_t = is_wet ? 2.8e-4 : 4.8e-4;
        return k_t * (1.0 - eta_oi) * H0_kj * ((z_stages - 1) / z_stages);
    }
}
exports.CycleBalance = CycleBalance;
