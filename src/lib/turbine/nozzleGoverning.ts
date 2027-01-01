import { injectorAdmission, edgeLossJkg, type InjectorSegment, type InjectorAdmission } from "./injector";
import { StageLosses } from "./losses";
import { PowerTrainConfig, PowerTrainEvaluator } from "./powerTrain";
import { StodolaOffDesign } from "./solver";
import { SteamProperties } from "./steamProps";
import { ValveGeometry, ValveSizing } from "./valveSizing";

export interface ValveGroup {
  name: string;
  max_flow_kg_s: number;
  n_nozzles?: number;
  geometry?: ValveGeometry | null;
}

export interface NozzleGoverningConfig {
  injector_segments?: InjectorSegment[];
  e_partial_first_stage?: number;
  P_in_design_pa: number;
  T_in_design_k: number;
  P_chamber_design_pa: number;
  P_ex_design_pa: number;
  m_dot_design_kg_s: number;
  valves: ValveGroup[];
  d_mean_reg_m: number;
  rpm: number;
  valve_dp_rel_full_open?: number;
  eta_reg_design?: number;
  eta_downstream_design?: number;
  eps_cr?: number;
  /** Vazão relativa abaixo da qual η_down começa a cair (default: 0.40) */
  downstream_low_load_knee?: number;
  /** Piso físico do fator de eficiência em carga mínima (default: 0.35) */
  downstream_low_load_min_factor?: number;
  /** Expoente de curvatura da queda abaixo do joelho (default: 1.5) */
  downstream_low_load_exponent?: number;
  /** Piso do estágio regulador fora do u/c_f ótimo (default: 0.15) */
  reg_min_factor?: number;
  power_train?: PowerTrainConfig | null;
}

/**
 * Fator suave de degradação de rendimento do grupo a jusante em baixa carga:
 * - loadFrac >= knee: 1.0
 * - loadFrac < knee: minFactor + (1 - minFactor) * (loadFrac / knee)^exponent
 */
export function downstreamLoadEfficiencyFactor(
  loadFrac: number,
  cfg?: Pick<
    NozzleGoverningConfig,
    | "downstream_low_load_knee"
    | "downstream_low_load_min_factor"
    | "downstream_low_load_exponent"
  >
): number {
  const knee = Math.max(cfg?.downstream_low_load_knee ?? 0.4, 1e-4);
  const minFactor = Math.min(Math.max(cfg?.downstream_low_load_min_factor ?? 0.35, 0.05), 1.0);
  const exponent = Math.max(cfg?.downstream_low_load_exponent ?? 1.5, 0.1);

  if (loadFrac >= knee) return 1.0;
  const t = Math.max(0, Math.min(1, loadFrac / knee));
  const factor = minFactor + (1 - minFactor) * Math.pow(t, exponent);
  return Math.max(minFactor, Math.min(1.0, factor));
}

export interface ValveStateOut {
  name: string;
  status: "open" | "throttling" | "closed";
  flow_kg_s: number;
  P_after_valve_bar: number;
}

export interface NozzleGoverningPoint {
  flow_kg_s: number;
  flow_t_h: number;
  P_in_bar: number;
  T_in_c: number;
  P_chamber_bar: number;
  T_chamber_c: number;
  h_chamber_kj_kg: number;
  T_exhaust_c: number;
  h_exhaust_kj_kg: number;
  x_exhaust: number | null;
  power_reg_kw: number;
  power_downstream_kw: number;
  power_internal_kw: number;
  power_coupling_kw: number;
  power_terminals_kw: number;
  admission?: InjectorAdmission;
  valves_state: ValveStateOut[];
}

export class NozzleGoverningSolver {
  private static _q_shcheglyaev(eps_0: number, eps_1: number, eps_cr: number = 0.546): number {
    if (eps_0 <= eps_1) return 0.0;
    const ratio = eps_1 / eps_0;
    if (ratio <= eps_cr) return eps_0;
    const term = (ratio - eps_cr) / (1.0 - eps_cr);
    return eps_0 * Math.sqrt(Math.max(1.0 - term * term, 0.0));
  }

  private static _solve_throttled_eps0(
    target_q: number,
    eps_1: number,
    eps_cr: number = 0.546
  ): number {
    const q_max = this._q_shcheglyaev(1.0, eps_1, eps_cr);
    if (target_q >= q_max) return 1.0;
    if (target_q <= 0.0) return eps_1;
    let lo = eps_1;
    let hi = 1.0;
    for (let i = 0; i < 40; i++) {
      const mid = 0.5 * (lo + hi);
      if (this._q_shcheglyaev(mid, eps_1, eps_cr) < target_q) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return 0.5 * (lo + hi);
  }

  private static _reg_stage_eta(
    u_m_s: number,
    H0_j_kg: number,
    eta_design: number,
    u_c0_opt: number = 0.42,
    min_factor: number = 0.15
  ): number {
    if (H0_j_kg <= 100.0) return 0.0;
    const c_f = Math.sqrt(2.0 * H0_j_kg);
    const x = u_m_s / c_f;
    const factor = Math.max(
      1.0 - 2.2 * Math.pow((x - u_c0_opt) / Math.max(u_c0_opt, 0.1), 2),
      min_factor
    );
    return eta_design * factor;
  }

  static solve_point(
    cfg: NozzleGoverningConfig,
    flow_kg_s: number,
    P_in_pa?: number | null,
    T_in_k?: number | null,
    P_ex_pa?: number | null
  ): NozzleGoverningPoint {
    if (flow_kg_s <= 0.0) {
      throw new Error("A vazão mássica deve ser maior que zero.");
    }

    const eps_cr = cfg.eps_cr ?? 0.546;
    const eta_reg_design = cfg.eta_reg_design ?? 0.72;
    const eta_down_design = cfg.eta_downstream_design ?? 0.855;
    const default_dp = cfg.valve_dp_rel_full_open ?? 0.03;

    const P0 = P_in_pa ?? cfg.P_in_design_pa;
    const T0 = T_in_k ?? cfg.T_in_design_k;
    const P_ex = P_ex_pa ?? cfg.P_ex_design_pa;

    const inlet = SteamProperties.from_pt(P0, T0);
    const h0 = inlet.h;
    const u_reg = (Math.PI * cfg.d_mean_reg_m * cfg.rpm) / 60.0;

    let P_chamber = StodolaOffDesign.inlet_pressure_at_part_load({
      m_dot_design: cfg.m_dot_design_kg_s,
      m_dot_new: flow_kg_s,
      P_in_design: cfg.P_chamber_design_pa,
      P_out_design: cfg.P_ex_design_pa,
      P_out_new: P_ex,
      T_in_design: cfg.T_in_design_k,
      T_in_new: T0,
    });

    let dp_rel_full_open: number;
    let dp_rel_design: number;
    if (cfg.valves.length > 0 && cfg.valves.every((v) => v.geometry != null)) {
      const geoms = cfg.valves.map((v) => v.geometry as ValveGeometry);
      const flows = cfg.valves.map((v) => v.max_flow_kg_s);
      dp_rel_full_open = ValveSizing.weighted_full_open_dp_rel({
        valves: geoms,
        flows_kg_s: flows,
        P_in_pa: P0,
        T_in_k: T0,
      });
      dp_rel_design = ValveSizing.weighted_full_open_dp_rel({
        valves: geoms,
        flows_kg_s: flows,
        P_in_pa: cfg.P_in_design_pa,
        T_in_k: cfg.T_in_design_k,
      });
    } else {
      dp_rel_full_open = default_dp;
      dp_rel_design = default_dp;
    }

    dp_rel_full_open = Math.min(Math.max(dp_rel_full_open, 0.0), 0.35);
    dp_rel_design = Math.min(Math.max(dp_rel_design, 0.0), 0.35);

    const P0_full = P0 * (1.0 - dp_rel_full_open);
    P_chamber = Math.min(P_chamber, P0_full * 0.995);

    const eps_1 = P_chamber / P0_full;
    const q_full = Math.max(this._q_shcheglyaev(1.0, eps_1, eps_cr), 1e-6);
    const cap_scale = (P0 / cfg.P_in_design_pa) * Math.sqrt(cfg.T_in_design_k / T0);
    const q_design = Math.max(
      this._q_shcheglyaev(
        1.0,
        cfg.P_chamber_design_pa / (cfg.P_in_design_pa * (1.0 - dp_rel_design)),
        eps_cr
      ),
      1e-6
    );

    let rem_flow = flow_kg_s;
    let G_A = 0.0;
    let G_B = 0.0;
    let P0_B = P0_full;
    const valves_state: ValveStateOut[] = [];

    for (const v of cfg.valves) {
      const v_cap_open = v.max_flow_kg_s * cap_scale * (q_full / q_design);
      if (rem_flow <= 1e-6) {
        valves_state.push({
          name: v.name,
          status: "closed",
          flow_kg_s: 0.0,
          P_after_valve_bar: P_chamber / 1e5,
        });
      } else if (rem_flow >= v_cap_open * 0.999) {
        G_A += v_cap_open;
        rem_flow -= v_cap_open;
        valves_state.push({
          name: v.name,
          status: "open",
          flow_kg_s: v_cap_open,
          P_after_valve_bar: P0_full / 1e5,
        });
      } else {
        G_B = rem_flow;
        const target_q = (G_B / Math.max(v_cap_open, 1e-6)) * q_full;
        const eps0_B = this._solve_throttled_eps0(target_q, eps_1, eps_cr);
        P0_B = eps0_B * P0_full;
        rem_flow = 0.0;
        valves_state.push({
          name: v.name,
          status: "throttling",
          flow_kg_s: G_B,
          P_after_valve_bar: P0_B / 1e5,
        });
      }
    }

    if (rem_flow > 1e-6) G_A += rem_flow;

    const regMinFactor = cfg.reg_min_factor ?? 0.15;

    let H_i_A = 0.0;
    if (G_A > 0.0) {
      const st_A_in = SteamProperties.from_ph(P0_full, h0);
      const st_A_iso = SteamProperties.from_ps(P_chamber, st_A_in.s);
      const H0_A = Math.max(h0 - st_A_iso.h, 0.0);
      const eta_A = this._reg_stage_eta(u_reg, H0_A, eta_reg_design, 0.42, regMinFactor);
      H_i_A = H0_A * eta_A;
    }

    let H_i_B = 0.0;
    if (G_B > 0.0) {
      const st_B_in = SteamProperties.from_ph(P0_B, h0);
      const st_B_iso = SteamProperties.from_ps(P_chamber, st_B_in.s);
      const H0_B = Math.max(h0 - st_B_iso.h, 0.0);
      const eta_B = this._reg_stage_eta(u_reg, H0_B, eta_reg_design, 0.42, regMinFactor);
      H_i_B = H0_B * eta_B;
    }

    const admission = cfg.injector_segments?.length
      ? injectorAdmission(cfg.injector_segments, cfg.d_mean_reg_m, cfg.e_partial_first_stage, valves_state)
      : undefined;
    if (admission && cfg.injector_segments) {
      const design = injectorAdmission(cfg.injector_segments, cfg.d_mean_reg_m, cfg.e_partial_first_stage);
      // Altura de referência por continuidade no ponto nominal, c_a = 95 m/s.
      const nominal = SteamProperties.from_pt(cfg.P_in_design_pa, cfg.T_in_design_k);
      const height = cfg.m_dot_design_kg_s * nominal.v / (95 * design.activeArcMm / 1000);
      const v = SteamProperties.from_ph(P_chamber, h0).v;
      const ventilation = StageLosses.partial_admission_loss(
        admission.e, cfg.d_mean_reg_m, height, u_reg, v, flow_kg_s, 1
      );
      const loss = ventilation + edgeLossJkg(admission, u_reg);
      H_i_A = Math.max(0, H_i_A - loss);
      H_i_B = Math.max(0, H_i_B - loss);
    }

    const h_chamber = h0 - (G_A * H_i_A + G_B * H_i_B) / flow_kg_s;
    const st_chamber = SteamProperties.from_ph(P_chamber, h_chamber);
    const power_reg_kw = (G_A * H_i_A + G_B * H_i_B) / 1e3;

    const st_ex_iso = SteamProperties.from_ps(P_ex, st_chamber.s);
    const H0_down = Math.max(st_chamber.h - st_ex_iso.h, 0.0);
    const load_frac = flow_kg_s / cfg.m_dot_design_kg_s;
    const eta_down = eta_down_design * downstreamLoadEfficiencyFactor(load_frac, cfg);
    const H_i_down = H0_down * eta_down;
    const h_exhaust = st_chamber.h - H_i_down;
    const st_exhaust = SteamProperties.from_ph(P_ex, h_exhaust);

    const power_down_kw = (flow_kg_s * H_i_down) / 1e3;
    const power_internal_kw = power_reg_kw + power_down_kw;

    let power_coupling_kw = power_internal_kw;
    let power_terminals_kw = power_internal_kw;
    if (cfg.power_train) {
      const pt = PowerTrainEvaluator.evaluate(power_internal_kw, cfg.power_train);
      power_coupling_kw = pt.coupling_power_kw;
      power_terminals_kw = pt.guaranteed_terminals_kw;
    }

    return {
      flow_kg_s,
      flow_t_h: flow_kg_s * 3.6,
      P_in_bar: P0 / 1e5,
      T_in_c: T0 - 273.15,
      P_chamber_bar: P_chamber / 1e5,
      T_chamber_c: st_chamber.T - 273.15,
      h_chamber_kj_kg: st_chamber.h / 1e3,
      T_exhaust_c: st_exhaust.T - 273.15,
      h_exhaust_kj_kg: st_exhaust.h / 1e3,
      x_exhaust: st_exhaust.x,
      power_reg_kw,
      power_downstream_kw: power_down_kw,
      power_internal_kw,
      power_coupling_kw,
      power_terminals_kw,
      ...(admission && { admission }),
      valves_state,
    };
  }
}
