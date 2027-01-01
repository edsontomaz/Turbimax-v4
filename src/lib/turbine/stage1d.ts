import { injectorAdmission, edgeLossJkg, type InjectorSegment, type InjectorAdmission } from "./injector";
import { StageLosses } from "./losses";
import { SteamProperties, SteamState } from "./steamProps";

export type DiameterRefMode = "mean" | "collar";

export interface AnnulusGeometry {
  dCollarM: number;
  dMeanM: number;
  dTipM: number;
  bladeHeightM: number;
}

/**
 * Resolve altura de palheta e diâmetros (Dc, Dm, D_ponta) a partir da área anular
 * total (A = pi * Dm * h), suportando entrada por diâmetro médio (Dm) ou colar (Dc).
 */
export function resolveAnnulusFromArea(params: {
  areaM2: number;
  diameterM: number;
  mode: DiameterRefMode;
}): AnnulusGeometry {
  const { areaM2, diameterM, mode } = params;
  const safeArea = Math.max(areaM2, 0);

  if (mode === "collar") {
    const hM =
      (-diameterM + Math.sqrt(diameterM * diameterM + (4 * safeArea) / Math.PI)) / 2;
    const dMeanM = diameterM + hM;
    return {
      dCollarM: diameterM,
      dMeanM,
      dTipM: diameterM + 2 * hM,
      bladeHeightM: hM,
    };
  }

  const hM = safeArea / (Math.PI * diameterM);
  return {
    dCollarM: diameterM - hM,
    dMeanM: diameterM,
    dTipM: diameterM + hM,
    bladeHeightM: hM,
  };
}

export type StatorRole = "injector_segment" | "diaphragm" | "reverser_ring";

export interface StageCascadeIn {
  stator_role?: StatorRole;
  stator_profile_code?: string;
  stator_chord_axial_mm?: number;
  /** Corda axial b [mm] */
  chord_axial_mm?: number | null;
  /** Número de palhetas fixas (estator) Z1 */
  blade_count_nozzle?: number | null;
  /** Número de palhetas móveis (rotor) Z2 */
  blade_count_rotor?: number | null;
  /** Passo t [mm] (caso informado diretamente) */
  pitch_mm?: number | null;
  /** Garganta O [mm] */
  throat_mm?: number | null;
  /** Espessura do bordo de fuga Δ_kr [mm] */
  trailing_edge_mm?: number | null;
  /** Ângulo construtivo de entrada β_1sk [deg] (para perda de incidência) */
  inlet_blade_angle_deg?: number | null;
}

export interface CascadeDerivedParams {
  pitch_nozzle_mm: number | null;
  pitch_rotor_mm: number | null;
  effective_alpha1_deg: number | null;
  effective_beta2_deg: number | null;
  relative_pitch: number | null;
  relative_height: number | null;
  relative_trailing_edge: number | null;
  pitch_root_mm: number | null;
  pitch_tip_mm: number | null;
}

export function hasCascadeParams(cascade?: StageCascadeIn | null): boolean {
  if (!cascade) return false;
  return (
    (cascade.chord_axial_mm != null && cascade.chord_axial_mm > 0) ||
    (cascade.blade_count_nozzle != null && cascade.blade_count_nozzle > 0) ||
    (cascade.blade_count_rotor != null && cascade.blade_count_rotor > 0) ||
    (cascade.pitch_mm != null && cascade.pitch_mm > 0) ||
    (cascade.throat_mm != null && cascade.throat_mm > 0) ||
    (cascade.trailing_edge_mm != null && cascade.trailing_edge_mm > 0) ||
    cascade.inlet_blade_angle_deg != null
  );
}

/**
 * Calcula parâmetros adimensionais e ângulos efetivos de saída (sin α1 ≈ O1/t1, sin β2 ≈ O2/t2)
 * a partir da geometria real da cascata.
 */
export function computeCascadeDerivedParams(params: {
  d_mean_m: number;
  blade_height_m?: number;
  cascade?: StageCascadeIn | null;
}): CascadeDerivedParams {
  const { d_mean_m, blade_height_m = 0, cascade } = params;
  const dm_mm = d_mean_m * 1000.0;
  const l_mm = blade_height_m * 1000.0;

  const pitch_nozzle_mm =
    cascade?.blade_count_nozzle && cascade.blade_count_nozzle > 0
      ? (Math.PI * dm_mm) / cascade.blade_count_nozzle
      : cascade?.pitch_mm && cascade.pitch_mm > 0
        ? cascade.pitch_mm
        : null;

  const pitch_rotor_mm =
    cascade?.blade_count_rotor && cascade.blade_count_rotor > 0
      ? (Math.PI * dm_mm) / cascade.blade_count_rotor
      : cascade?.pitch_mm && cascade.pitch_mm > 0
        ? cascade.pitch_mm
        : null;

  const throat = cascade?.throat_mm && cascade.throat_mm > 0 ? cascade.throat_mm : null;
  const chord = cascade?.chord_axial_mm && cascade.chord_axial_mm > 0 ? cascade.chord_axial_mm : null;
  const te = cascade?.trailing_edge_mm && cascade.trailing_edge_mm > 0 ? cascade.trailing_edge_mm : null;

  const sinToDeg = (o: number | null, t: number | null): number | null => {
    if (!o || !t || o <= 0 || t <= 0) return null;
    const ratio = o / t;
    if (ratio <= 0 || ratio >= 0.995) return null;
    return (Math.asin(ratio) * 180.0) / Math.PI;
  };

  const effective_alpha1_deg = sinToDeg(throat, pitch_nozzle_mm);
  const effective_beta2_deg = sinToDeg(throat, pitch_rotor_mm);

  const refPitch = pitch_rotor_mm ?? pitch_nozzle_mm;
  const refZ = cascade?.blade_count_rotor ?? cascade?.blade_count_nozzle ?? null;

  return {
    pitch_nozzle_mm,
    pitch_rotor_mm,
    effective_alpha1_deg,
    effective_beta2_deg,
    relative_pitch: refPitch && chord ? refPitch / chord : null,
    relative_height: l_mm > 0 && chord ? l_mm / chord : null,
    relative_trailing_edge: te && throat ? te / throat : null,
    pitch_root_mm: refZ && refZ > 0 && dm_mm > l_mm ? (Math.PI * (dm_mm - l_mm)) / refZ : null,
    pitch_tip_mm: refZ && refZ > 0 ? (Math.PI * (dm_mm + l_mm)) / refZ : null,
  };
}

export interface StageInput {
  inlet_state: SteamState;
  P_out: number;
  mass_flow: number;
  rpm: number;
  /** Diâmetro de referência [m]: Dm quando diameter_mode="mean", ou Dc quando "collar" */
  d_mean: number;
  diameter_mode?: DiameterRefMode;
  c0?: number;
  reaction?: number;
  alpha1_deg?: number;
  beta2_deg?: number;
  phi?: number;
  psi?: number;
  mu1?: number;
  mu2?: number;
  injector_segments?: InjectorSegment[];
  e_partial?: number;
  kappa_exit?: number;
  delta_tip?: number;
  d_shaft_seal?: number;
  delta_diaphragm?: number;
  n_teeth_diaphragm?: number;
  /** Parâmetros opcionais de cascata real (Fase 2) */
  cascade?: StageCascadeIn | null;
  /** Override opcional de altura fixa da palheta l2 [m] (Fase 7.1 — modo verificação/repotenciamento) */
  fixed_blade_height_m?: number | null;
}

export interface StageOutput {
  inletStaticK: number;
  inletStaticPa: number;
  inletH0: number;
  inletEntropy: number;
  massFlowKgS: number;
  t1StaticK: number;
  inletNu: number;
  admission?: InjectorAdmission;
  d_mean_m: number;
  d_collar_m: number;
  diameter_mode: DiameterRefMode;
  heightMode?: "auto" | "fixed";
  c2z_m_s?: number;
  reaction: number;
  u: number;
  u_over_c0: number;
  c1: number;
  mach1: number;
  mach2: number;
  sound_speed_1: number;
  w1: number;
  beta1_deg: number;
  w2: number;
  c2: number;
  alpha2_deg: number;
  l1_mm: number;
  l2_mm: number;
  euler_work_j_kg: number;
  eta_blading: number;
  eta_oi: number;
  power_kw: number;
  outlet_state: SteamState;
  P1_pa: number;
  alpha1_deg: number;
  beta2_deg: number;
  cascade_derived?: CascadeDerivedParams;
  alerts: string[];
}

export class Stage1DSolver {
  static solve(inp: StageInput): StageOutput {
    const c0 = inp.c0 ?? 50.0;
    const reaction = inp.reaction ?? 0.1;
    const cascadePre = hasCascadeParams(inp.cascade)
      ? computeCascadeDerivedParams({ d_mean_m: inp.d_mean, cascade: inp.cascade })
      : null;
    const alpha1_deg = cascadePre?.effective_alpha1_deg ?? inp.alpha1_deg ?? 14.0;
    const beta2_deg = cascadePre?.effective_beta2_deg ?? inp.beta2_deg ?? 20.0;
    const phi = inp.phi ?? 0.96;
    const psi = inp.psi ?? 0.92;
    const mu1 = inp.mu1 ?? 0.97;
    const mu2 = inp.mu2 ?? 0.95;
    const admission = inp.injector_segments?.length && inp.diameter_mode !== "collar"
      ? injectorAdmission(inp.injector_segments, inp.d_mean, inp.e_partial) : undefined;
    const e_partial = admission?.e ?? inp.e_partial ?? 1.0;
    const kappa_exit = inp.kappa_exit ?? 0.85;
    const delta_tip = inp.delta_tip ?? 0.0006;
    const d_shaft_seal = inp.d_shaft_seal ?? 0.0;
    const delta_diaphragm = inp.delta_diaphragm ?? 0.0;
    const n_teeth_diaphragm = inp.n_teeth_diaphragm ?? 8;
    const diameter_mode: DiameterRefMode = inp.diameter_mode ?? "mean";

    if (inp.d_mean <= 0.0) throw new Error("d_mean deve ser maior que zero.");
    if (e_partial <= 0.0) throw new Error("e_partial deve ser maior que zero.");

    // Se o diâmetro informado for do colar (Dc), iteramos Dm = Dc + h em 3 passos
    if (diameter_mode === "collar") {
      let d_mean_est = inp.d_mean;
      let res!: StageOutput;
      for (let k = 0; k < 3; k++) {
        res = Stage1DSolver.solve({
          ...inp,
          d_mean: d_mean_est,
          diameter_mode: "mean",
        });
        const areaTotalM2 = Math.PI * d_mean_est * (res.l2_mm / 1000.0);
        const ann = resolveAnnulusFromArea({
          areaM2: areaTotalM2,
          diameterM: inp.d_mean,
          mode: "collar",
        });
        d_mean_est = ann.dMeanM;
      }
      return {
        ...res,
        d_mean_m: d_mean_est,
        d_collar_m: inp.d_mean,
        diameter_mode: "collar",
      };
    }

    const u = (Math.PI * inp.d_mean * inp.rpm) / 60.0;

    // 1. Entalpia de estagnação e queda isentrópica disponível
    const h0_stag = inp.inlet_state.h + 0.5 * c0 * c0;
    const state_2t = SteamProperties.from_ps(inp.P_out, inp.inlet_state.s);
    const H0_bar = Math.max(h0_stag - state_2t.h, 1.0);
    const c_f = Math.sqrt(2.0 * H0_bar);

    // 2. Divisão entre Estator e Rotor
    const H0_nozzle = (1.0 - reaction) * H0_bar;
    const H0_rotor = reaction * H0_bar;

    // 3. Estator (Bocal)
    const h1t = h0_stag - H0_nozzle;
    const c1t = Math.sqrt(Math.max(2.0 * H0_nozzle, 0.0));
    const c1 = phi * c1t;
    const dH_nozzle = (1.0 - phi * phi) * H0_nozzle;
    const h1 = h1t + dH_nozzle;

    const state_1t = SteamProperties.from_hs(h1t, inp.inlet_state.s);
    const state_1 = SteamProperties.from_ph(state_1t.P, h1);
    const mach1 = c1 / state_1.a;

    // 4. Triângulo de velocidades na entrada do rotor
    const alpha1 = (alpha1_deg * Math.PI) / 180.0;
    const c1u = c1 * Math.cos(alpha1);
    const c1a = c1 * Math.sin(alpha1);
    const w1u = c1u - u;
    const w1 = Math.hypot(w1u, c1a);
    const beta1_deg = (Math.atan2(c1a, w1u) * 180.0) / Math.PI;

    // 5. Rotor
    const w2t = Math.sqrt(Math.max(2.0 * H0_rotor + w1 * w1, 0.0));
    const w2 = psi * w2t;
    const dH_rotor = (1.0 - psi * psi) * (H0_rotor + 0.5 * w1 * w1);
    const h2_blade = state_2t.h + dH_rotor;
    const state_2_blade = SteamProperties.from_ph(inp.P_out, h2_blade);

    // 6. Triângulo de velocidades na saída do rotor
    const beta2 = (beta2_deg * Math.PI) / 180.0;
    const w2u = w2 * Math.cos(beta2);
    const w2a = w2 * Math.sin(beta2);
    const c2u = w2u - u;
    const c2 = Math.hypot(c2u, w2a);
    const alpha2_deg = (Math.atan2(w2a, c2u) * 180.0) / Math.PI;

    // 7. Trabalho de Euler e eficiência de palhetamento
    const L_u = u * (c1u + c2u);
    const E0 = Math.max(H0_bar - kappa_exit * 0.5 * c2 * c2, 1.0);
    const eta_blading = L_u / E0;

    // 8. Continuidade e geometria das palhetas
    const F1 = (inp.mass_flow * state_1.v) / (mu1 * Math.max(c1 * Math.sin(alpha1), 1e-4));
    const l1 = F1 / (Math.PI * inp.d_mean * e_partial);

    const hasFixedHeight =
      inp.fixed_blade_height_m != null &&
      Number.isFinite(inp.fixed_blade_height_m) &&
      inp.fixed_blade_height_m > 0;
    const F2 =
      (inp.mass_flow * state_2_blade.v) / (mu2 * Math.max(w2 * Math.sin(beta2), 1e-4));
    const l2 = hasFixedHeight
      ? (inp.fixed_blade_height_m as number)
      : F2 / (Math.PI * inp.d_mean * e_partial);
    const heightMode: "auto" | "fixed" = hasFixedHeight ? "fixed" : "auto";
    const c2z_eff = hasFixedHeight
      ? (inp.mass_flow * state_2_blade.v) /
        Math.max(Math.PI * inp.d_mean * l2 * e_partial * mu2, 1e-6)
      : w2a;
    const c2_eff = hasFixedHeight ? Math.hypot(c2u, c2z_eff) : c2;
    const alpha2_deg_eff = hasFixedHeight
      ? (Math.atan2(c2z_eff, c2u) * 180.0) / Math.PI
      : alpha2_deg;

    // 9. Perdas adicionais internas
    const zeta_tip = StageLosses.tip_leakage_loss(
      inp.d_mean,
      l2,
      delta_tip,
      F1,
      reaction,
      eta_blading
    );
    const zeta_diaph =
      reaction < 0.35 && delta_diaphragm > 0.0 && d_shaft_seal > 0.0
        ? StageLosses.diaphragm_leakage_loss(
            d_shaft_seal,
            delta_diaphragm,
            n_teeth_diaphragm,
            F1,
            eta_blading,
            0.7,
            mu1
          )
        : 0.0;
    const zeta_part = StageLosses.partial_admission_loss(
      e_partial,
      inp.d_mean,
      l2,
      u,
      state_2_blade.v,
      inp.mass_flow,
      E0
    );
    const zeta_edges = admission ? edgeLossJkg(admission, u) / E0 : 0;
    const zeta_disk = StageLosses.disk_friction_loss(
      inp.d_mean,
      u,
      state_2_blade.v,
      inp.mass_flow,
      E0
    );
    const zeta_wet = StageLosses.wetness_loss(inp.inlet_state.x, state_2_blade.x);

    const eta_oi = Math.max(
      eta_blading - zeta_tip - zeta_diaph - zeta_part - zeta_edges - zeta_disk - zeta_wet,
      0.0
    );
    const H_i = E0 * eta_oi;
    const power_kw = (inp.mass_flow * H_i) / 1e3;

    const h2_real = h0_stag - H_i - kappa_exit * 0.5 * c2 * c2;
    const outlet_state = SteamProperties.from_ph(inp.P_out, h2_real);

    // 10. Alertas de Engenharia
    const alerts: string[] = [];
    const ratio_l_d = l2 / inp.d_mean;
    if (ratio_l_d >= 1.0) {
      alerts.push(
        `CRÍTICO: l2/Dm = ${ratio_l_d.toFixed(3)} >= 1.00 (cubo negativo: r_hub < 0). Aumentar Dm, reduzir vazão ou elevar pressão de exaustão.`
      );
    } else if (ratio_l_d > 0.75) {
      alerts.push(
        `CRÍTICO: l2/Dm = ${ratio_l_d.toFixed(3)} > 0.75 (cubo extremamente estreito). Revisar diâmetro médio do estágio.`
      );
    } else if (ratio_l_d > 0.25) {
      alerts.push(
        `l2/Dm = ${ratio_l_d.toFixed(3)} > 0.25: exige palheta torcida (perfilamento radial).`
      );
    }
    if (l1 * 1000 < 12.0 || l2 * 1000 < 12.0) {
      alerts.push(
        `Altura de palheta baixa (l1=${(l1 * 1000).toFixed(1)} mm, l2=${(l2 * 1000).toFixed(1)} mm < 12 mm): perdas secundárias elevadas.`
      );
    }
    if (outlet_state.x !== null && outlet_state.x < 0.88) {
      alerts.push(
        `Título final x = ${outlet_state.x.toFixed(3)} < 0.88: risco elevado de erosão por umidade.`
      );
    }
    if (mach1 > 1.0) {
      alerts.push(
        `Mach na saída do bocal = ${mach1.toFixed(2)} > 1.0: regime supersônico (avaliar bocal convergente-divergente).`
      );
    }

    const mach2 = w2 / Math.max(state_2_blade.a, 1.0);
    const cascade_derived = hasCascadeParams(inp.cascade)
      ? computeCascadeDerivedParams({
          d_mean_m: inp.d_mean,
          blade_height_m: l2,
          cascade: inp.cascade,
        })
      : undefined;

    return {
      inletStaticK: inp.inlet_state.T,
      inletStaticPa: inp.inlet_state.P,
      inletH0: h0_stag,
      inletEntropy: inp.inlet_state.s,
      massFlowKgS: inp.mass_flow,
      t1StaticK: state_1.T,
      inletNu: inp.inlet_state.mu * inp.inlet_state.v,
      ...(admission && { admission }),
      d_mean_m: inp.d_mean,
      d_collar_m: inp.d_mean - l2,
      diameter_mode: "mean",
      heightMode,
      c2z_m_s: c2z_eff,
      reaction,
      u,
      u_over_c0: u / c_f,
      c1,
      mach1,
      mach2,
      sound_speed_1: state_1.a,
      w1,
      beta1_deg,
      w2,
      c2: c2_eff,
      alpha2_deg: alpha2_deg_eff,
      l1_mm: l1 * 1000.0,
      l2_mm: l2 * 1000.0,
      euler_work_j_kg: L_u,
      eta_blading,
      eta_oi,
      power_kw,
      outlet_state,
      P1_pa: state_1.P,
      alpha1_deg,
      beta2_deg,
      cascade_derived,
      alerts,
    };
  }
}
