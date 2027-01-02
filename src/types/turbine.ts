import type { InjectorSegment, InjectorRing, InjectorAdmission } from "@/lib/turbine/injector";
export type { InjectorSegment, InjectorRing };
import type { ExhaustLossConfig, ExhaustLossResult } from "@/lib/turbine/exhaustLoss";
import type { GlandSealIn, GlandSealsSummary } from "@/lib/turbine/glandSeals";
import type { MaterialId, SafetyEvaluation } from "@/lib/turbine/materials";
import type {
  AxialThrustResult,
  RotorInertiaResult,
  ShaftTorsionResult,
  ShroudSpec,
  ShroudStressResult,
} from "@/lib/turbine/mechanics";
import type {
  RotorDynamicsInput,
  RotorDynamicsResult,
  ThermalClearanceResult,
} from "@/lib/turbine/rotorDynamics";
import type { RadialEquilibriumResult } from "@/lib/turbine/radialEquilibrium";
import type { StageCascadeIn, StatorRole } from "@/lib/turbine/stage1d";

export type {
  StageCascadeIn,
  StatorRole,
  RadialEquilibriumResult,
  ExhaustLossConfig,
  ExhaustLossResult,
  GlandSealIn,
  GlandSealsSummary,
};

export interface ExtractionIn {
  pressure_pa: number;
  mass_flow_kg_s: number;
}

export interface PowerTrainIn {
  bearing_loss_kw: number;
  auxiliary_loss_kw: number;
  gearbox_efficiency: number;
  generator_efficiency: number;
  safety_margin_pct: number;
  shaft_limit_kw?: number | null;
}

export interface BalancePistonIn {
  name: string;
  d_piston_m: number;
  d_shaft_m: number;
  n_teeth: number;
  radial_clearance_m: number;
  P_high_pa?: number | null;
  P_low_pa: number;
}

export interface DrumStepIn {
  name?: string;
  d_from_m: number;
  d_to_m: number;
  P_step_pa: number;
  P_ref_pa?: number;
}

export interface PowerTrainOut {
  internal_power_kw: number;
  coupling_power_kw: number;
  generator_terminals_kw: number;
  guaranteed_terminals_kw: number;
  overall_mech_elec_eff: number;
}

export type StageProfileRef =
  | { type: "TB"; size: number }
  | { type: "20R60"; size: number }
  | { type: "20A115"; size: number; fixationHG: 20 }
  | { type: "25A115"; size: number; fixationHG: 16 | 20 }
  | { type: "32A115"; size: number; fixationHG?: 20; fixationTB25?: 25 }
  | { type: "36A115"; size: number; fixationTB32: 32 }
  | { type: "50A127"; size: number; fixationTB40: 40 }
  | {
      type: "CUSTOM_COMBO";
      label: string;
      airfoilCode: string;
      rootCode: string;
      defaultRootAxialWidthMm?: number;
    };

export type DiameterRefMode = "mean" | "collar";

export interface SectionGeometryIn {
  d_mean_m: number[];
  reaction: number[];
  /** Referência dos diâmetros informados em d_mean_m: "mean" (Dm, padrão) ou "collar" (Dc) */
  diameter_mode?: DiameterRefMode;
  alpha1_deg?: number[] | null;
  beta2_deg?: number[] | null;
  delta_tip_m?: number[] | null;
  profile_ref?: (StageProfileRef | null)[] | null;
  /** Largura axial da ranhura/raiz no disco [mm] — opcional (fallback: largura do pé) */
  root_axial_width_mm?: (number | null)[] | null;
  /** Parâmetros opcionais de cascata por estágio (Fase 2) */
  cascade?: (StageCascadeIn | null)[] | null;
  /** Override opcional de altura fixa da palheta l2 [m] por estágio (Fase 7.1) */
  fixed_blade_heights_m?: (number | null)[] | null;
  /** Especificação opcional de bandagem (shroud) por estágio (Fase 7.2) */
  shroud?: (ShroudSpec | null)[] | null;
}

export interface PersistedValveRow {
  name: string;
  seat_type: ValveSeatType;
  flow_t_h: number;
  d1_mm: number;
  d2_mm: number | null;
  d2_minus_d1_mm: number;
  d_stem_mm: number;
  l_cone1_mm: number | null;
  alpha_cone1_deg: number | null;
  l_cone2_mm: number | null;
  alpha_cone2_deg: number | null;
  l_cone3_mm: number | null;
  alpha_cone3_deg: number | null;
  stroke_mm: number | null;
  zeta_open: number;
  n_nozzles: number | null;
}

export interface PersistedValvePanelState {
  profileMode: "auto" | "modelo_1_ap" | "modelo_1_bp" | "modelo_2" | "custom";
  mode: ValveSizingMode;
  pInBar: number;
  tInC: number;
  pDownBar: number | null;
  cTarget: number;
  cAlert: number;
  maxDpPct: number;
  valves: PersistedValveRow[];
  nozzleEnabled: boolean;
  nozzleName: string;
  nozzleIdMm: number;
  nozzleVelLimit: number;
}

export interface PersistedNozzleGoverningState {
  profileMode: "auto" | "modelo_1" | "modelo_2" | "custom";
  pInBar: number;
  tInC: number;
  pExBar: number;
}

export interface FullTurbineRequest {
  P_in_pa: number;
  T_in_k: number;
  P_ex_pa: number;
  m_dot_in_kg_s: number;
  rpm: number;
  extractions: ExtractionIn[];
  sections_geometry: SectionGeometryIn[];
  e_partial_first_stage: number;
  injector_segments?: InjectorSegment[];
  injector_ring?: InjectorRing;
  P_chamber_pa?: number | null;
  power_train?: PowerTrainIn | null;
  balance_pistons?: BalancePistonIn[];
  drum_steps?: DrumStepIn[];
  blade_material_id?: MaterialId;
  shaft_material_id?: MaterialId;
  /** Bloco opcional de dinâmica do rotor (Fase 7.3) */
  rotor_dynamics?: Partial<RotorDynamicsInput> | null;
  /** Vão centro a centro entre mancais [mm] (opcional; sobrescreve estimativa) */
  bearing_span_mm?: number | null;
  /** Diâmetro do mancal anterior / lado AP [mm] (opcional) */
  front_journal_diameter_mm?: number | null;
  /** Diâmetro do mancal posterior / lado BP ou acoplamento [mm] (opcional) */
  rear_journal_diameter_mm?: number | null;
  /** Diâmetro equivalente do eixo [mm] (opcional; sobrescreve estimativa) */
  shaft_equivalent_diameter_mm?: number | null;
  /** Vida de projeto para fluência [h] (padrão: 100000) */
  design_life_hours?: number;
  /** Capacidade máxima do mancal axial [kN] (padrão: 120) */
  bearing_max_thrust_kn?: number;
  /** Curva opcional de perda de escape (Fase 4) */
  exhaust_loss?: ExhaustLossConfig;
  /** Selagens de eixo / gland steam opcionais (Fase 4) */
  gland_seals?: GlandSealIn[];
  deduct_gland_leakage?: boolean;
  /** Estado persistido dos painéis de válvulas AP/BP (opcional, retrocompatível) */
  valveSizingState?: {
    hp?: PersistedValvePanelState | null;
    lp?: PersistedValvePanelState | null;
  } | null;
  /** Estado persistido do gráfico de regulação por bocais (opcional, retrocompatível) */
  nozzleGoverningState?: PersistedNozzleGoverningState | null;
}

export interface StageBladeStress {
  stressBladeCount?: number;
  usedCatalog: boolean;
  airfoilCode?: string;
  fixationCode?: string;
  bladeMassKg: number;
  centrifugalForceN: number;
  airfoilRootStressMPa?: number;
  neckStressMPa?: number;
  bearingStressMPa?: number;
  shearStressMPa?: number;
  bendingStressMPa?: number;
  combinedStressMPa?: number;
  safety?: SafetyEvaluation;
  shroudStress?: ShroudStressResult;
  governingMode?: "yield" | "creep";
  creep?: {
    larsonMillerP?: number | null;
    allowableCreepMPa: number | null;
    ruptureHours: number | null;
    lifeFractionPct: number | null;
    status: "ok" | "warning" | "fail";
  };
  fatigue?: {
    alternatingStressMPa: number;
    goodmanSafetyFactor: number;
    status: "ok" | "warning" | "fail";
  };
}

export interface StageSummaryOut {
  inletStaticK?: number;
  inletStaticPa?: number;
  p0InPa?: number;
  t0InK?: number;
  massFlowKgS?: number;
  p1StaticPa?: number;
  t1StaticK?: number;
  alpha1_deg?: number;
  beta2_deg?: number;
  mach2?: number;
  reynolds1?: number;
  admission?: InjectorAdmission;
  section: number;
  stage_global: number;
  d_mean_m: number;
  d_collar_m?: number;
  diameter_mode?: DiameterRefMode;
  heightMode?: "auto" | "fixed";
  l1_mm: number;
  l2_mm: number;
  u_m_s: number;
  u_over_c0: number;
  c1_m_s: number;
  mach1: number;
  w1_m_s: number;
  beta1_deg: number;
  w2_m_s: number;
  c2_m_s: number;
  alpha2_deg: number;
  eta_blading: number;
  eta_oi: number;
  power_kw: number;
  P_out_bar: number;
  T_out_c: number;
  x_out: number | null;
  axial_thrust_kn: number;
  centrifugal_stress_mpa: number;
  bladeStress?: StageBladeStress;
  radialEquilibrium?: RadialEquilibriumResult;
}

export interface MollierPoint {
  stage: number;
  section?: number;
  P_bar: number;
  h_kj_kg: number;
  s_kj_kgk: number;
  x: number | null;
}

export interface MechanicalSummaryOut {
  axialThrust?: AxialThrustResult;
  shaftTorsion?: ShaftTorsionResult;
  shaftSafety?: SafetyEvaluation;
  bearingMaxThrustN?: number;
}

export interface FullTurbineResponse {
  total_power_mw: number;
  macro_power_mw: number;
  exhaust_T_c: number;
  exhaust_x: number | null;
  max_energy_balance_error_pct: number;
  total_axial_thrust_kn: number;
  max_centrifugal_stress_mpa: number;
  power_train?: PowerTrainOut | null;
  piston_relief_kn?: number;
  residual_axial_thrust_kn?: number;
  total_piston_leakage_kg_s?: number;
  mechanicalSummary?: MechanicalSummaryOut;
  thermalClearances?: ThermalClearanceResult[];
  rotorDynamics?: RotorDynamicsResult;
  rotorInertia?: RotorInertiaResult;
  exhaustLoss?: ExhaustLossResult;
  glandSealsSummary?: GlandSealsSummary;
  stages: StageSummaryOut[];
  mollier_points: MollierPoint[];
  alerts: string[];
}

export interface CurtisStageRequest {
  P_in_pa: number;
  T_in_k: number;
  P_out_pa: number;
  mass_flow_kg_s: number;
  rpm: number;
  d_mean_m: number;
  e_partial: number;
  alpha1_deg: number;
  beta2_deg: number;
  alpha1_prime_deg: number;
  beta2_prime_deg: number;
}

export interface CurtisStageResponse {
  u_m_s: number;
  u_over_c0: number;
  c1_m_s: number;
  mach1: number;
  c2_m_s: number;
  c1_prime_m_s: number;
  c2_prime_m_s: number;
  Lu_row1_kj_kg: number;
  Lu_row2_kj_kg: number;
  Lu_total_kj_kg: number;
  eta_blading: number;
  eta_oi: number;
  power_kw: number;
  l1_mm: number;
  l2_prime_mm: number;
  T_out_c: number;
  x_out: number | null;
  energy_closure_error_pct: number;
  alerts: string[];
}

export interface StageOffDesignRequest {
  design: FullTurbineRequest;
  load_ratio: number;
  P_ex_new_pa: number;
  T_in_new_k: number;
  rpm_new?: number;
}

export interface StageOffDesignItemOut {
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

export interface StageOffDesignResponse {
  load_ratio: number;
  stages: StageOffDesignItemOut[];
  negative_reaction_count: number;
}

export interface ValveGroupIn {
  name: string;
  max_flow_kg_s: number;
  n_nozzles?: number;
}

export interface HpValveInput extends ValveGroupIn {
  dp_rel?: number;
}

export interface NozzleGoverningRequest {
  injector_segments?: InjectorSegment[];
  e_partial_first_stage?: number;
  P_in_design_pa: number;
  T_in_design_k: number;
  P_chamber_design_pa: number;
  P_ex_design_pa: number;
  m_dot_design_kg_s: number;
  valves: ValveGroupIn[];
  d_mean_reg_m: number;
  rpm: number;
  valve_dp_rel_full_open?: number;
  eta_reg_design: number;
  eta_downstream_design: number;
  power_train?: PowerTrainIn | null;
  flow_points_kg_s: number[];
  P_in_op_pa?: number | null;
  T_in_op_k?: number | null;
  P_ex_op_pa?: number | null;
}

export interface ValveStateOut {
  name: string;
  status: "open" | "throttling" | "closed";
  flow_kg_s: number;
  P_after_valve_bar: number;
}

export interface NozzleGoverningPoint {
  admission?: InjectorAdmission;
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
  valves_state: ValveStateOut[];
}

export type ValveResults = Partial<Record<"hp" | "lp", Pick<ValveSizingResponse, "weighted_dp_rel" | "max_velocity_m_s">>>;

export interface RevampBaseline {
  valveResults?: ValveResults;
  label: string;
  capturedAt: string;
  req: FullTurbineRequest;
  data: FullTurbineResponse;
}

export type ValveSizingMode = "evaluate" | "size";
export type ValveSeatType = "double" | "single";

export interface ValveConeIn {
  l_cone_m: number;
  alpha_cone_deg: number;
}

export interface ValveItemIn {
  name: string;
  flow_kg_s: number;
  seat_type: ValveSeatType;
  d1_m?: number | null;
  d2_m?: number | null;
  stroke_m?: number | null;
  lift_m?: number | null;
  d2_minus_d1_mm?: number;
  d_stem_m?: number;
  l_cone_m?: number | null;
  alpha_cone_deg?: number | null;
  cones?: ValveConeIn[] | null;
  zeta_open?: number;
  n_nozzles?: number | null;
}

export interface PipeNozzleIn {
  name: string;
  inner_diameter_m: number;
  flow_kg_s?: number | null;
  velocity_limit_m_s: number;
}

export interface ValveSizingRequest {
  mode: ValveSizingMode;
  P_in_pa: number;
  T_in_k: number;
  P_downstream_pa?: number | null;
  c_target_m_s: number;
  c_warn_m_s: number;
  max_dp_rel: number;
  round_to_mm: number;
  stroke_margin_factor: number;
  valves: ValveItemIn[];
  pipe_nozzle?: PipeNozzleIn | null;
}

export interface ValveEvaluationOut {
  name: string;
  seat_type: ValveSeatType;
  flow_kg_s: number;
  volumetric_flow_m3_s: number;
  seat_area_m2: number;
  curtain_area_m2: number | null;
  effective_area_m2: number;
  governing_section: "seat" | "curtain";
  min_full_open_lift_mm: number;
  velocity_m_s: number;
  mach_number: number;
  dp_pa: number;
  dp_bar: number;
  dp_rel: number;
  unbalanced_force_n: number;
  cone_count?: number;
  active_cone_index?: number | null;
  alerts: string[];
}

export interface ValveSizingOut {
  name: string;
  seat_type: ValveSeatType;
  target_flow_kg_s: number;
  limiting_criterion: "velocity" | "pressure_drop";
  effective_velocity_limit_m_s: number;
  required_area_m2: number;
  d1_mm: number;
  d2_mm: number | null;
  min_full_open_lift_mm: number;
  recommended_stroke_mm: number;
  evaluation: ValveEvaluationOut;
}

export interface PipeNozzleOut {
  name: string;
  inner_diameter_mm: number;
  area_m2: number;
  flow_kg_s: number;
  volumetric_flow_m3_s: number;
  velocity_m_s: number;
  mach_number: number;
  velocity_limit_m_s: number;
  exceeds_limit: boolean;
  alerts: string[];
}

export interface ValveItemResultOut {
  evaluation: ValveEvaluationOut;
  sizing: ValveSizingOut | null;
}

export interface ValveSizingResponse {
  mode: ValveSizingMode;
  total_flow_kg_s: number;
  weighted_dp_rel: number;
  max_velocity_m_s: number;
  max_velocity_valve: string;
  results: ValveItemResultOut[];
  pipe_nozzle: PipeNozzleOut | null;
  alerts: string[];
}
