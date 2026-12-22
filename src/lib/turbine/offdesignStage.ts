import { TurbineResult } from "./solver";
import { SteamProperties, SteamState } from "./steamProps";

export interface StageOffDesignResult {
  section: number;
  stage_global: number;
  P_in_bar: number;
  P_out_bar: number;
  H0_design_kj_kg: number;
  H0_new_kj_kg: number;
  u_over_c0_design: number;
  u_over_c0_new: number;
  delta_u_c0_rel: number;
  rho_design: number;
  rho_new: number;
  rho_root_new: number;
  negative_root_reaction: boolean;
  alerts: string[];
}

export class StageOffDesignSolver {
  static evaluate_turbine_part_load(params: {
    design_result: TurbineResult;
    section_diameters: number[][];
    section_reactions: number[][];
    rpm_design: number;
    load_ratio: number;
    P_ex_new_pa: number;
    T_in_new_k: number;
    rpm_new?: number | null;
  }): StageOffDesignResult[] {
    if (params.load_ratio <= 0.0) {
      throw new Error("load_ratio (G/G0) deve ser maior que zero.");
    }

    const rpm_op = params.rpm_new ?? params.rpm_design;
    const T_in_design = params.design_result.macro_balance.sections[0].inlet.T;
    const temp_factor = params.T_in_new_k / T_in_design;

    const flat_stages: Array<{
      section: number;
      stage_global: number;
      inlet_state: SteamState;
      outlet_state: SteamState;
      d_mean: number;
      l2_m: number;
      rho_0: number;
      u_0: number;
    }> = [];

    let stage_global = 0;
    for (let sec_idx = 0; sec_idx < params.design_result.sections_channel.length; sec_idx++) {
      const ch = params.design_result.sections_channel[sec_idx];
      let prev_state =
        sec_idx > 0
          ? params.design_result.sections_channel[sec_idx - 1].stages[
              params.design_result.sections_channel[sec_idx - 1].stages.length - 1
            ].outlet_state
          : params.design_result.macro_balance.sections[sec_idx].inlet;

      for (let st_idx = 0; st_idx < ch.stages.length; st_idx++) {
        const st = ch.stages[st_idx];
        stage_global++;
        flat_stages.push({
          section: sec_idx + 1,
          stage_global,
          inlet_state: prev_state,
          outlet_state: st.outlet_state,
          d_mean: params.section_diameters[sec_idx][st_idx],
          l2_m: st.l2_mm / 1000.0,
          rho_0: params.section_reactions[sec_idx][st_idx],
          u_0: st.u,
        });
        prev_state = st.outlet_state;
      }
    }

    const n_stages = flat_stages.length;
    const p_out_new = new Array<number>(n_stages).fill(0);
    const p_in_new = new Array<number>(n_stages).fill(0);
    let p_downstream = params.P_ex_new_pa;

    for (let i = n_stages - 1; i >= 0; i--) {
      const p00 = flat_stages[i].inlet_state.P;
      const p20 = flat_stages[i].outlet_state.P;
      p_out_new[i] = p_downstream;
      const dp2 = Math.max(p00 * p00 - p20 * p20, 0.0);
      const p_in_sq =
        p_downstream * p_downstream + params.load_ratio * params.load_ratio * temp_factor * dp2;
      p_in_new[i] = Math.sqrt(Math.max(p_in_sq, p_downstream * p_downstream));
      p_downstream = p_in_new[i];
    }

    const results: StageOffDesignResult[] = [];
    for (let i = 0; i < n_stages; i++) {
      const item = flat_stages[i];
      const st_in_0 = item.inlet_state;
      const st_out_0 = item.outlet_state;

      const iso_0 = SteamProperties.from_ps(st_out_0.P, st_in_0.s);
      const H0_design = Math.max(st_in_0.h - iso_0.h, 1.0);

      const st_in_new = SteamProperties.from_ph(p_in_new[i], st_in_0.h);
      const iso_new = SteamProperties.from_ps(p_out_new[i], st_in_new.s);
      const H0_new = Math.max(st_in_new.h - iso_new.h, 1.0);

      const u_new = (Math.PI * item.d_mean * rpm_op) / 60.0;
      const c_f_design = Math.sqrt(2.0 * H0_design);
      const c_f_new = Math.sqrt(2.0 * H0_new);
      const u_c0_0 = item.u_0 / c_f_design;
      const u_c0_new = u_new / c_f_new;

      const delta_rel = (u_c0_new - u_c0_0) / Math.max(u_c0_0, 1e-6);

      const rho_0 = item.rho_0;
      const delta_rho = (1.0 - rho_0) * (0.5 - rho_0) * delta_rel;
      const rho_new = rho_0 + delta_rho;

      const d_root = Math.max(item.d_mean - item.l2_m, 0.1);
      const rho_root = 1.0 - (1.0 - rho_new) * Math.pow(item.d_mean / d_root, 2);

      const alerts: string[] = [];
      const neg_root = rho_root < 0.0;
      if (rho_new < 0.0) {
        alerts.push(
          `Reação negativa no diâmetro médio (ρ = ${rho_new.toFixed(3)}): fluxo difusor severo no rotor.`
        );
      } else if (neg_root) {
        alerts.push(
          `Reação negativa na raiz (ρ_raiz = ${rho_root.toFixed(3)} < 0): risco de recirculação/descolamento na base da palheta.`
        );
      }
      if (delta_rel < -0.1 || delta_rel > 0.2) {
        alerts.push(
          `Desvio Δ(u/C₀)/(u/C₀)₀ = ${(delta_rel * 100).toFixed(1)}% fora da faixa linear da Eq. 6.1 (-10% a +20%).`
        );
      }

      results.push({
        section: item.section,
        stage_global: item.stage_global,
        P_in_bar: p_in_new[i] / 1e5,
        P_out_bar: p_out_new[i] / 1e5,
        H0_design_kj_kg: H0_design / 1e3,
        H0_new_kj_kg: H0_new / 1e3,
        u_over_c0_design: u_c0_0,
        u_over_c0_new: u_c0_new,
        delta_u_c0_rel: delta_rel,
        rho_design: rho_0,
        rho_new,
        rho_root_new: rho_root,
        negative_root_reaction: neg_root,
        alerts,
      });
    }

    return results;
  }
}
