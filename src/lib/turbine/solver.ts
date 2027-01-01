import type { InjectorSegment } from "./injector";
import { CycleBalance, CycleBalanceResult, Extraction } from "./cycleBalance";
import { StageLosses } from "./losses";
import {
  type DiameterRefMode,
  type StageCascadeIn,
  hasCascadeParams,
  Stage1DSolver,
  StageOutput,
} from "./stage1d";
import { SteamProperties, SteamState } from "./steamProps";

export interface SectionChannelConfig {
  inlet_state: SteamState;
  P_out: number;
  mass_flow: number;
  rpm: number;
  d_mean_list: number[];
  reaction_list: number[];
  diameter_mode?: DiameterRefMode;
  alpha1_deg?: number;
  beta2_deg?: number;
  alpha1_deg_list?: number[] | null;
  beta2_deg_list?: number[] | null;
  delta_tip_list?: number[] | null;
  d_shaft_seal_list?: number[] | null;
  delta_diaphragm_list?: number[] | null;
  cascade_list?: (StageCascadeIn | null)[] | null;
  fixed_blade_height_list?: (number | null)[] | null;
  chord_nozzle_m?: number;
  chord_rotor_m?: number;
  zeta_profile_nozzle?: number;
  zeta_profile_rotor?: number;
  injector_segments?: InjectorSegment[];
  e_partial_first?: number;
  c0_inlet?: number;
  P_chamber_pa?: number | null;
  mass_flow_after_first?: number | null;
}

export interface MollierPointInternal {
  stage: number;
  section?: number;
  P_bar: number;
  h_kj_kg: number;
  s_kj_kgk: number;
  x: number | null;
}

export interface ChannelResult {
  stages: StageOutput[];
  total_power_mw: number;
  h_in: number;
  h_out: number;
  energy_balance_error_pct: number;
  mollier_points: MollierPointInternal[];
}

export class MultiStageSolver {
  static solve_section(cfg: SectionChannelConfig): ChannelResult {
    const z = cfg.d_mean_list.length;
    if (z === 0 || cfg.reaction_list.length !== z) {
      throw new Error("d_mean_list e reaction_list devem ter o mesmo tamanho (> 0).");
    }

    const alpha1_default = cfg.alpha1_deg ?? 14.0;
    const beta2_default = cfg.beta2_deg ?? 20.0;
    const chord_nozzle = cfg.chord_nozzle_m ?? 0.045;
    const chord_rotor = cfg.chord_rotor_m ?? 0.035;
    const zeta_nozzle = cfg.zeta_profile_nozzle ?? 0.035;
    const zeta_rotor = cfg.zeta_profile_rotor ?? 0.065;
    const e_partial_first = cfg.e_partial_first ?? 1.0;
    const c0_inlet = cfg.c0_inlet ?? 50.0;

    const use_chamber =
      cfg.P_chamber_pa !== null &&
      cfg.P_chamber_pa !== undefined &&
      z >= 2 &&
      cfg.P_out < cfg.P_chamber_pa &&
      cfg.P_chamber_pa < cfg.inlet_state.P;

    const m_after =
      cfg.mass_flow_after_first !== null && cfg.mass_flow_after_first !== undefined
        ? cfg.mass_flow_after_first
        : cfg.mass_flow;

    const h_in_stag_0 = cfg.inlet_state.h + 0.5 * c0_inlet * c0_inlet;
    let h_stag_after_stage0 = h_in_stag_0;

    const stage_pressures: number[] = [];
    let stage_p_outs: number[] | null = null;
    if (use_chamber) {
      stage_p_outs = [cfg.P_chamber_pa as number];
    } else {
      const iso_end = SteamProperties.from_ps(cfg.P_out, cfg.inlet_state.s);
      const dh_iso_stage = (cfg.inlet_state.h - iso_end.h) / z;
      for (let i = 1; i < z; i++) {
        const h_target = cfg.inlet_state.h - i * dh_iso_stage;
        const st_i = SteamProperties.from_hs(h_target, cfg.inlet_state.s);
        stage_pressures.push(st_i.P);
      }
      stage_pressures.push(cfg.P_out);
    }

    const stages_out: StageOutput[] = [];
    const mollier_points: MollierPointInternal[] = [
      {
        stage: 0,
        P_bar: cfg.inlet_state.P / 1e5,
        h_kj_kg: cfg.inlet_state.h / 1e3,
        s_kj_kgk: cfg.inlet_state.s / 1e3,
        x: cfg.inlet_state.x,
      },
    ];

    let current_state = cfg.inlet_state;
    let current_c0 = c0_inlet;
    let total_power_kw = 0.0;

    for (let idx = 0; idx < z; idx++) {
      const e_part = idx === 0 ? e_partial_first : 1.0;
      const kappa = idx === z - 1 ? 0.0 : 0.85;
      const alpha1_i = cfg.alpha1_deg_list ? cfg.alpha1_deg_list[idx] : alpha1_default;
      const beta2_i = cfg.beta2_deg_list ? cfg.beta2_deg_list[idx] : beta2_default;
      const delta_tip_i = cfg.delta_tip_list ? cfg.delta_tip_list[idx] : 0.0006;
      const d_seal_i = cfg.d_shaft_seal_list ? cfg.d_shaft_seal_list[idx] : 0.0;
      const delta_diaph_i = cfg.delta_diaphragm_list ? cfg.delta_diaphragm_list[idx] : 0.0;
      const cascade_i = cfg.cascade_list ? (cfg.cascade_list[idx] ?? null) : null;
      const fixed_h_i = cfg.fixed_blade_height_list
        ? (cfg.fixed_blade_height_list[idx] ?? null)
        : null;
      const useCascadeBreakdown = hasCascadeParams(cascade_i);
      const stage_m_dot = idx === 0 ? cfg.mass_flow : m_after;

      let p_stage_out: number;
      if (use_chamber && idx === 0) {
        p_stage_out = cfg.P_chamber_pa as number;
      } else if (use_chamber && stage_p_outs !== null) {
        if (idx === 1) {
          const s_ch = current_state.s;
          const st_end_iso = SteamProperties.from_ps(cfg.P_out, s_ch);
          const dH_rem = (current_state.h - st_end_iso.h) / (z - 1);
          for (let k = 1; k < z - 1; k++) {
            const h_target = current_state.h - dH_rem * k;
            stage_p_outs.push(SteamProperties.from_hs(h_target, s_ch).P);
          }
          stage_p_outs.push(cfg.P_out);
        }
        p_stage_out = stage_p_outs[idx];
      } else {
        p_stage_out = stage_pressures[idx];
      }

      let phi_est = 0.96;
      let psi_est = 0.92;
      let res!: StageOutput;
      for (let iter = 0; iter < 2; iter++) {
        res = Stage1DSolver.solve({
          inlet_state: current_state,
          P_out: p_stage_out,
          mass_flow: stage_m_dot,
          rpm: cfg.rpm,
          d_mean: cfg.d_mean_list[idx],
          diameter_mode: cfg.diameter_mode ?? "mean",
          c0: current_c0,
          reaction: cfg.reaction_list[idx],
          alpha1_deg: alpha1_i,
          beta2_deg: beta2_i,
          phi: phi_est,
          psi: psi_est,
          injector_segments: idx === 0 ? cfg.injector_segments : undefined,
          e_partial: e_part,
          kappa_exit: kappa,
          delta_tip: delta_tip_i,
          d_shaft_seal: d_seal_i,
          delta_diaphragm: delta_diaph_i,
          cascade: cascade_i,
          fixed_blade_height_m: fixed_h_i,
        });
        if (useCascadeBreakdown && cascade_i) {
          const chord_i =
            cascade_i.chord_axial_mm && cascade_i.chord_axial_mm > 0
              ? cascade_i.chord_axial_mm / 1000.0
              : null;
          const throat_m =
            cascade_i.throat_mm && cascade_i.throat_mm > 0
              ? cascade_i.throat_mm / 1000.0
              : null;
          const te_m =
            cascade_i.trailing_edge_mm && cascade_i.trailing_edge_mm > 0
              ? cascade_i.trailing_edge_mm / 1000.0
              : null;
          const pitch_nozzle_m = res.cascade_derived?.pitch_nozzle_mm
            ? res.cascade_derived.pitch_nozzle_mm / 1000.0
            : null;
          const pitch_rotor_m = res.cascade_derived?.pitch_rotor_mm
            ? res.cascade_derived.pitch_rotor_mm / 1000.0
            : null;

          phi_est = StageLosses.cascade_loss_breakdown({
            zeta_profile: zeta_nozzle,
            chord_b: chord_i ?? chord_nozzle,
            blade_height_l: res.l1_mm / 1000.0,
            pitch_t: pitch_nozzle_m,
            throat_o: throat_m,
            trailing_edge_m: te_m,
            mach: res.mach1,
            velocity_m_s: res.c1,
            kinematic_viscosity_m2_s: current_state.mu * current_state.v,
            deflection_deg: 90 - res.alpha1_deg,
          }).velocity_coeff;

          psi_est = StageLosses.cascade_loss_breakdown({
            zeta_profile: zeta_rotor,
            chord_b: chord_i ?? chord_rotor,
            blade_height_l: res.l2_mm / 1000.0,
            pitch_t: pitch_rotor_m,
            throat_o: throat_m,
            trailing_edge_m: te_m,
            mach: res.mach2,
            inlet_blade_angle_deg: cascade_i.inlet_blade_angle_deg ?? null,
            inlet_flow_angle_deg: res.beta1_deg,
            velocity_m_s: res.w2,
            kinematic_viscosity_m2_s: res.outlet_state.mu * res.outlet_state.v,
            deflection_deg:
              cascade_i.inlet_blade_angle_deg != null
                ? Math.max(180 - (cascade_i.inlet_blade_angle_deg + res.beta2_deg), 0)
                : null,
          }).velocity_coeff;
        } else {
          phi_est = StageLosses.cascade_velocity_coeff(zeta_nozzle, chord_nozzle, res.l1_mm / 1000.0);
          psi_est = StageLosses.cascade_velocity_coeff(zeta_rotor, chord_rotor, res.l2_mm / 1000.0);
        }
      }

      stages_out.push(res);
      total_power_kw += res.power_kw;
      current_state = res.outlet_state;
      current_c0 = Math.sqrt(kappa) * res.c2;
      if (idx === 0) {
        h_stag_after_stage0 = current_state.h + 0.5 * current_c0 * current_c0;
      }

      mollier_points.push({
        stage: idx + 1,
        P_bar: current_state.P / 1e5,
        h_kj_kg: current_state.h / 1e3,
        s_kj_kgk: current_state.s / 1e3,
        x: current_state.x,
      });
    }

    const global_power_kw =
      (cfg.mass_flow * (h_in_stag_0 - h_stag_after_stage0) +
        m_after * (h_stag_after_stage0 - current_state.h)) /
      1e3;
    const err_pct =
      (Math.abs(total_power_kw - global_power_kw) / Math.max(Math.abs(global_power_kw), 1e-6)) *
      100.0;

    return {
      stages: stages_out,
      total_power_mw: total_power_kw / 1e3,
      h_in: cfg.inlet_state.h,
      h_out: current_state.h,
      energy_balance_error_pct: err_pct,
      mollier_points,
    };
  }
}

export class StodolaOffDesign {
  static inlet_pressure_at_part_load(params: {
    m_dot_design: number;
    m_dot_new: number;
    P_in_design: number;
    P_out_design: number;
    P_out_new: number;
    T_in_design: number;
    T_in_new: number;
  }): number {
    const flow_ratio = params.m_dot_new / params.m_dot_design;
    const temp_factor = params.T_in_new / params.T_in_design;
    const p_in_sq =
      flow_ratio *
        flow_ratio *
        temp_factor *
        (params.P_in_design * params.P_in_design - params.P_out_design * params.P_out_design) +
      params.P_out_new * params.P_out_new;
    return Math.sqrt(Math.max(p_in_sq, params.P_out_new * params.P_out_new));
  }
}

export interface TurbineResult {
  macro_balance: CycleBalanceResult;
  sections_channel: ChannelResult[];
  total_power_mw: number;
  mollier_points: MollierPointInternal[];
  alerts: string[];
}

export class TurbineSolver {
  static solve_full_turbine(params: {
    P_in: number;
    T_in: number;
    P_ex: number;
    m_dot_in: number;
    extractions: Extraction[];
    rpm: number;
    section_diameters: number[][];
    section_reactions: number[][];
    section_diameter_modes?: (DiameterRefMode | undefined)[];
    injector_segments?: InjectorSegment[];
    e_partial_first_stage?: number;
    section_alpha1_deg?: (number[] | null | undefined)[];
    section_beta2_deg?: (number[] | null | undefined)[];
    section_delta_tip_m?: (number[] | null | undefined)[];
    section_d_shaft_seal_m?: (number[] | null | undefined)[];
    section_delta_diaphragm_m?: (number[] | null | undefined)[];
    section_cascade?: ((StageCascadeIn | null)[] | null | undefined)[];
    section_fixed_blade_heights_m?: ((number | null)[] | null | undefined)[];
    P_chamber_pa?: number | null;
    first_stage_bypass_kg_s?: number;
    section_leakage_kg_s?: number[];
  }): TurbineResult {
    const macro = CycleBalance.solve(
      params.P_in,
      params.T_in,
      params.P_ex,
      params.m_dot_in,
      params.extractions
    );
    const sections_0d = macro.sections;

    if (
      params.section_diameters.length !== sections_0d.length ||
      params.section_reactions.length !== sections_0d.length
    ) {
      throw new Error(`Número de seções incompatível: esperado ${sections_0d.length}.`);
    }

    const channels: ChannelResult[] = [];
    const all_mollier: MollierPointInternal[] = [];
    const all_alerts: string[] = [];
    let total_power_mw = 0.0;

    let current_state = sections_0d[0].inlet;
    let stage_counter = 0;
    const e_part_first = params.e_partial_first_stage ?? 1.0;
    const first_bypass = params.first_stage_bypass_kg_s ?? 0.0;

    for (let sec_idx = 0; sec_idx < sections_0d.length; sec_idx++) {
      const sec = sections_0d[sec_idx];
      const sec_leak =
        params.section_leakage_kg_s && sec_idx < params.section_leakage_kg_s.length
          ? params.section_leakage_kg_s[sec_idx]
          : 0.0;
      const m_sec_eff = Math.max(sec.mass_flow - sec_leak, 0.05);
      const m_after_first =
        sec_idx === 0 && first_bypass > 0.0 ? Math.max(m_sec_eff - first_bypass, 0.05) : null;

      const ch_res = MultiStageSolver.solve_section({
        inlet_state: current_state,
        P_out: sec.outlet.P,
        mass_flow: m_sec_eff,
        mass_flow_after_first: m_after_first,
        P_chamber_pa: sec_idx === 0 ? (params.P_chamber_pa ?? null) : null,
        rpm: params.rpm,
        d_mean_list: params.section_diameters[sec_idx],
        reaction_list: params.section_reactions[sec_idx],
        diameter_mode: params.section_diameter_modes?.[sec_idx] ?? "mean",
        alpha1_deg_list: params.section_alpha1_deg?.[sec_idx] ?? null,
        beta2_deg_list: params.section_beta2_deg?.[sec_idx] ?? null,
        delta_tip_list: params.section_delta_tip_m?.[sec_idx] ?? null,
        d_shaft_seal_list: params.section_d_shaft_seal_m?.[sec_idx] ?? null,
        delta_diaphragm_list: params.section_delta_diaphragm_m?.[sec_idx] ?? null,
        cascade_list: params.section_cascade?.[sec_idx] ?? null,
        fixed_blade_height_list: params.section_fixed_blade_heights_m?.[sec_idx] ?? null,
        injector_segments: sec_idx === 0 ? params.injector_segments : undefined,
        e_partial_first: sec_idx === 0 ? e_part_first : 1.0,
        c0_inlet: 50.0,
      });

      channels.push(ch_res);
      total_power_mw += ch_res.total_power_mw;
      current_state = ch_res.stages[ch_res.stages.length - 1].outlet_state;

      for (let i = 0; i < ch_res.mollier_points.length; i++) {
        if (sec_idx > 0 && i === 0) continue;
        all_mollier.push({
          ...ch_res.mollier_points[i],
          stage: stage_counter,
          section: sec_idx + 1,
        });
        stage_counter++;
      }

      for (let st_idx = 0; st_idx < ch_res.stages.length; st_idx++) {
        for (const alert of ch_res.stages[st_idx].alerts) {
          all_alerts.push(`[Seção ${sec_idx + 1} | Estágio ${st_idx + 1}] ${alert}`);
        }
      }
    }

    return {
      macro_balance: macro,
      sections_channel: channels,
      total_power_mw,
      mollier_points: all_mollier,
      alerts: all_alerts,
    };
  }
}
