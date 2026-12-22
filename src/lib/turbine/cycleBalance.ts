import { SteamProperties, SteamState } from "./steamProps";

export interface Extraction {
  pressure: number; // Pa
  mass_flow: number; // kg/s
}

export interface SectionResult {
  index: number;
  inlet: SteamState;
  outlet: SteamState;
  mass_flow: number;
  h_drop_iso: number;
  h_drop_real: number;
  eta_oi: number;
  power_w: number;
}

export interface CycleBalanceResult {
  sections: SectionResult[];
  total_internal_power_mw: number;
  exhaust_state: SteamState;
}

export class CycleBalance {
  static solve(
    P_in: number,
    T_in: number,
    P_ex: number,
    m_dot_in: number,
    extractions: Extraction[],
    eta_section_guess: number = 0.85
  ): CycleBalanceResult {
    if (P_ex >= P_in) {
      throw new Error("A pressão de exaustão deve ser menor que a de admissão.");
    }

    const exts = [...extractions].sort((a, b) => b.pressure - a.pressure);
    const pressure_points = [...exts.map((e) => e.pressure), P_ex];
    const ext_flows = [...exts.map((e) => e.mass_flow), 0.0];

    let current_state = SteamProperties.from_pt(P_in, T_in);
    let current_flow = m_dot_in;
    const sections: SectionResult[] = [];
    let total_power = 0.0;

    for (let i = 0; i < pressure_points.length; i++) {
      const P_next = pressure_points[i];
      const m_ext = ext_flows[i];
      if (current_flow <= 0) {
        throw new Error("A soma das extrações excede a vazão de admissão.");
      }

      const iso_state = SteamProperties.from_ps(P_next, current_state.s);
      const h_drop_iso = current_state.h - iso_state.h;
      const h_drop_real = h_drop_iso * eta_section_guess;
      const h_out = current_state.h - h_drop_real;

      const out_state = SteamProperties.from_ph(P_next, h_out);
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

  static reheat_factor(
    H0_kj: number,
    eta_oi: number,
    z_stages: number,
    is_wet: boolean = false
  ): number {
    if (z_stages <= 1) return 0.0;
    const k_t = is_wet ? 2.8e-4 : 4.8e-4;
    return k_t * (1.0 - eta_oi) * H0_kj * ((z_stages - 1) / z_stages);
  }
}
