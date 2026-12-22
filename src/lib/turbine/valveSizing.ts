import { SteamProperties } from "./steamProps";

export type SeatType = "double" | "single";

export interface ValveCone {
  l_cone_m: number;
  alpha_cone_deg: number;
}

export interface ValveGeometry {
  name: string;
  d1_m: number;
  d2_m?: number | null;
  seat_type?: SeatType;
  l_cone_m?: number | null;
  alpha_cone_deg?: number | null;
  cones?: ValveCone[];
  stroke_m?: number | null;
  d_stem_m?: number;
  zeta_open?: number;
  n_nozzles?: number | null;
}

export interface ValveEvaluationResult {
  name: string;
  seat_type: SeatType;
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
  cone_count: number;
  active_cone_index: number | null;
  alerts: string[];
}

export interface ValveSizingResult {
  name: string;
  seat_type: SeatType;
  target_flow_kg_s: number;
  limiting_criterion: "velocity" | "pressure_drop";
  effective_velocity_limit_m_s: number;
  required_area_m2: number;
  d1_mm: number;
  d2_mm: number | null;
  min_full_open_lift_mm: number;
  recommended_stroke_mm: number;
  recommended_geometry: ValveGeometry;
  evaluation: ValveEvaluationResult;
}

export interface PipeNozzleResult {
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

function validateGeometry(geom: ValveGeometry): void {
  const seat_type = geom.seat_type ?? "double";
  const d_stem = geom.d_stem_m ?? 0.0;
  const zeta = geom.zeta_open ?? 3.0;
  if (seat_type !== "double" && seat_type !== "single") {
    throw new Error(`seat_type inválido: ${seat_type}. Use 'double' ou 'single'.`);
  }
  if (geom.d1_m <= 0.0) throw new Error("d1_m deve ser maior que zero.");
  if (geom.d2_m !== null && geom.d2_m !== undefined && geom.d2_m <= 0.0) {
    throw new Error("d2_m deve ser maior que zero.");
  }
  if (d_stem < 0.0) throw new Error("d_stem_m não pode ser negativo.");
  if (seat_type === "single" && d_stem >= geom.d1_m) {
    throw new Error("d_stem_m deve ser menor que d1_m.");
  }
  if (seat_type === "double") {
    const d2_eff = geom.d2_m ?? geom.d1_m;
    if (d_stem >= Math.min(geom.d1_m, d2_eff)) {
      throw new Error("d_stem_m deve ser menor que d1_m e d2_m na válvula de sede dupla.");
    }
  }
  if (geom.cones && geom.cones.length > 3) {
    throw new Error("Suportado até 3 cones sequenciais por haste (1, 2 ou 3).");
  }
  if (geom.cones) {
    for (const c of geom.cones) {
      if (c.l_cone_m <= 0.0) throw new Error("l_cone_m deve ser maior que zero.");
      if (!(c.alpha_cone_deg > 0.0 && c.alpha_cone_deg < 90.0)) {
        throw new Error("alpha_cone_deg deve estar entre 0° e 90°.");
      }
    }
  }
  if (zeta <= 0.0) throw new Error("zeta_open deve ser maior que zero.");
}

export class ValveSizing {
  private static _seat_areas(geom: ValveGeometry): [number, number, number] {
    const seat_type = geom.seat_type ?? "double";
    const d_stem = geom.d_stem_m ?? 0.0;
    const d1 = geom.d1_m;
    if (seat_type === "double") {
      const d2 = geom.d2_m ?? d1;
      const a_net = 0.25 * Math.PI * (d1 * d1 + d2 * d2 - d_stem * d_stem);
      return [d1, d2, a_net];
    }
    const a_net = 0.25 * Math.PI * (d1 * d1 - d_stem * d_stem);
    return [d1, d1, a_net];
  }

  private static _effective_cones(geom: ValveGeometry): ValveCone[] {
    if (geom.cones && geom.cones.length > 0) return geom.cones;
    if (
      geom.l_cone_m !== null &&
      geom.l_cone_m !== undefined &&
      geom.l_cone_m > 0.0 &&
      geom.alpha_cone_deg !== null &&
      geom.alpha_cone_deg !== undefined
    ) {
      return [{ l_cone_m: geom.l_cone_m, alpha_cone_deg: geom.alpha_cone_deg }];
    }
    return [];
  }

  private static _curtain_gap_and_cone(
    geom: ValveGeometry,
    lift_m: number
  ): [number, number | null] {
    if (lift_m <= 0.0) return [0.0, null];
    const cones = this._effective_cones(geom);
    if (cones.length > 0) {
      let rem = lift_m;
      let g_acc = 0.0;
      for (let i = 0; i < cones.length; i++) {
        const cone = cones[i];
        const sin_a = Math.sin((cone.alpha_cone_deg * Math.PI) / 180.0);
        if (rem <= cone.l_cone_m) {
          return [g_acc + rem * sin_a, i + 1];
        }
        g_acc += cone.l_cone_m * sin_a;
        rem -= cone.l_cone_m;
      }
      return [g_acc + rem, null];
    }
    if (geom.alpha_cone_deg !== null && geom.alpha_cone_deg !== undefined) {
      return [lift_m * Math.sin((geom.alpha_cone_deg * Math.PI) / 180.0), 1];
    }
    return [lift_m, null];
  }

  private static _curtain_area(geom: ValveGeometry, lift_m: number): [number, number | null] {
    const seat_type = geom.seat_type ?? "double";
    const d1 = geom.d1_m;
    const d2 = geom.d2_m ?? d1;
    const sum_d = seat_type === "double" ? d1 + d2 : d1;
    const [g_eff, active_cone] = this._curtain_gap_and_cone(geom, lift_m);
    return [Math.PI * sum_d * g_eff, active_cone];
  }

  static min_full_open_lift_m(geom: ValveGeometry): number {
    const seat_type = geom.seat_type ?? "double";
    const [d1, d2, a_seat] = this._seat_areas(geom);
    const sum_d = seat_type === "double" ? d1 + d2 : d1;
    const g_req = a_seat / (Math.PI * sum_d);

    const cones = this._effective_cones(geom);
    if (cones.length > 0) {
      let g_rem = g_req;
      let h_acc = 0.0;
      for (const cone of cones) {
        const sin_a = Math.sin((cone.alpha_cone_deg * Math.PI) / 180.0);
        const g_cone_cap = cone.l_cone_m * sin_a;
        if (g_rem <= g_cone_cap) {
          return h_acc + g_rem / sin_a;
        }
        g_rem -= g_cone_cap;
        h_acc += cone.l_cone_m;
      }
      return h_acc + g_rem;
    }

    if (geom.alpha_cone_deg !== null && geom.alpha_cone_deg !== undefined) {
      return g_req / Math.sin((geom.alpha_cone_deg * Math.PI) / 180.0);
    }
    return g_req;
  }

  static evaluate_valve(params: {
    geom: ValveGeometry;
    flow_kg_s: number;
    P_in_pa: number;
    T_in_k: number;
    lift_m?: number | null;
    P_downstream_pa?: number | null;
    c_warn_m_s?: number;
    max_dp_rel?: number;
  }): ValveEvaluationResult {
    validateGeometry(params.geom);
    const { geom, flow_kg_s, P_in_pa, T_in_k } = params;
    const c_warn_m_s = params.c_warn_m_s ?? 70.0;
    const max_dp_rel = params.max_dp_rel ?? 0.05;
    const seat_type = geom.seat_type ?? "double";
    const zeta_open = geom.zeta_open ?? 3.0;

    if (flow_kg_s < 0.0) throw new Error("flow_kg_s não pode ser negativo.");
    if (P_in_pa <= 0.0 || T_in_k <= 273.15) {
      throw new Error("P_in_pa e T_in_k devem ser fisicamente válidos.");
    }

    const st = SteamProperties.from_pt(P_in_pa, T_in_k);
    const v_dot = flow_kg_s * st.v;

    const [d1, d2, a_seat] = this._seat_areas(geom);
    const h_min_m = this.min_full_open_lift_m(geom);
    const h_eff_m = params.lift_m ?? geom.stroke_m ?? null;

    let curtain_area: number | null = null;
    let active_cone: number | null = null;
    const cone_count = this._effective_cones(geom).length;
    let a_eff = a_seat;
    let governing: "seat" | "curtain" = "seat";

    if (h_eff_m !== null) {
      if (h_eff_m <= 0.0) {
        throw new Error("lift_m deve ser maior que zero para verificação em escoamento.");
      }
      const [ca, ac] = this._curtain_area(geom, h_eff_m);
      curtain_area = ca;
      active_cone = ac;
      if (curtain_area < a_seat) {
        a_eff = curtain_area;
        governing = "curtain";
      }
    }

    const velocity = v_dot / a_eff;
    const mach = st.a > 0.0 ? velocity / st.a : 0.0;
    const dp_pa = (zeta_open * velocity * velocity) / (2.0 * st.v);
    const dp_rel = dp_pa / P_in_pa;

    const dp_force =
      params.P_downstream_pa !== null && params.P_downstream_pa !== undefined
        ? Math.max(P_in_pa - params.P_downstream_pa, 0.0)
        : dp_pa;

    const a_unbal =
      seat_type === "double"
        ? 0.25 * Math.PI * Math.abs(d2 * d2 - d1 * d1)
        : 0.25 * Math.PI * d1 * d1;
    const unbalanced_force_n = dp_force * a_unbal;

    const alerts: string[] = [];
    if (governing === "curtain" && curtain_area !== null) {
      alerts.push(
        `[${geom.name}] Abertura limitada pela cortina (${(curtain_area * 1e4).toFixed(1)} cm² < ${(a_seat * 1e4).toFixed(1)} cm² das sedes); curso mínimo pleno = ${(h_min_m * 1000).toFixed(1)} mm.`
      );
    }
    if (velocity > c_warn_m_s) {
      alerts.push(
        `[${geom.name}] Velocidade elevada (${velocity.toFixed(1)} m/s > ${c_warn_m_s.toFixed(1)} m/s): avaliar aumento de sede ou válvula adicional.`
      );
    }
    if (dp_rel > max_dp_rel) {
      alerts.push(
        `[${geom.name}] Perda de carga estimada (${(dp_rel * 100).toFixed(2)}%) excede limite (${(max_dp_rel * 100).toFixed(2)}%).`
      );
    }
    if (mach >= 0.8) {
      alerts.push(
        `[${geom.name}] Escoamento próximo ao sônico/chocado (M = ${mach.toFixed(2)}): aplicar modelo compressível (Eq. 2.98).`
      );
    } else if (mach >= 0.3) {
      alerts.push(
        `[${geom.name}] Mach moderado (M = ${mach.toFixed(2)}): compressibilidade tende a elevar ΔP real acima da estimativa incompressível.`
      );
    }

    return {
      name: geom.name,
      seat_type,
      flow_kg_s,
      volumetric_flow_m3_s: v_dot,
      seat_area_m2: a_seat,
      curtain_area_m2: curtain_area,
      effective_area_m2: a_eff,
      governing_section: governing,
      min_full_open_lift_mm: h_min_m * 1000.0,
      velocity_m_s: velocity,
      mach_number: mach,
      dp_pa,
      dp_bar: dp_pa / 1e5,
      dp_rel,
      unbalanced_force_n,
      cone_count,
      active_cone_index: active_cone,
      alerts,
    };
  }

  static size_valve(params: {
    name: string;
    flow_kg_s: number;
    P_in_pa: number;
    T_in_k: number;
    seat_type?: SeatType;
    c_target_m_s?: number;
    max_dp_rel?: number;
    zeta_open?: number;
    d2_minus_d1_mm?: number;
    d_stem_m?: number;
    l_cone_m?: number | null;
    alpha_cone_deg?: number | null;
    cones?: ValveCone[];
    round_to_mm?: number;
    stroke_margin_factor?: number;
    n_nozzles?: number | null;
    P_downstream_pa?: number | null;
  }): ValveSizingResult {
    const seat_type = params.seat_type ?? "double";
    const c_target = params.c_target_m_s ?? 55.0;
    const max_dp_rel = params.max_dp_rel ?? 0.04;
    const zeta_open = params.zeta_open ?? 3.0;
    const d2_minus_d1_mm = params.d2_minus_d1_mm ?? 1.0;
    const d_stem_m = params.d_stem_m ?? 0.0;
    const round_to_mm = params.round_to_mm ?? 5.0;
    const stroke_margin = params.stroke_margin_factor ?? 1.15;

    if (params.flow_kg_s <= 0.0) throw new Error("flow_kg_s deve ser maior que zero.");
    if (c_target <= 0.0) throw new Error("c_target_m_s deve ser maior que zero.");

    const st = SteamProperties.from_pt(params.P_in_pa, params.T_in_k);
    const v_dot = params.flow_kg_s * st.v;

    const c_from_dp = Math.sqrt((2.0 * st.v * max_dp_rel * params.P_in_pa) / zeta_open);
    const limiting: "velocity" | "pressure_drop" =
      c_from_dp < c_target ? "pressure_drop" : "velocity";
    const c_lim = Math.min(c_from_dp, c_target);
    const a_req = v_dot / c_lim;

    let d1_mm: number;
    let d2_mm: number | null;
    let d2_m: number | null;

    if (seat_type === "double") {
      const delta_d = d2_minus_d1_mm / 1000.0;
      const a_coef = 2.0;
      const b_coef = 2.0 * delta_d;
      const c_coef = delta_d * delta_d - d_stem_m * d_stem_m - (4.0 * a_req) / Math.PI;
      const disc = Math.max(b_coef * b_coef - 4.0 * a_coef * c_coef, 0.0);
      let d1_raw = (-b_coef + Math.sqrt(disc)) / (2.0 * a_coef);
      if (d_stem_m > 0.0) d1_raw = Math.max(d1_raw, d_stem_m + 0.002);
      d1_mm = Math.ceil((d1_raw * 1000.0) / round_to_mm) * round_to_mm;
      d2_mm = d1_mm + d2_minus_d1_mm;
      d2_m = d2_mm / 1000.0;
    } else {
      let d1_raw = Math.sqrt((4.0 * a_req) / Math.PI + d_stem_m * d_stem_m);
      if (d_stem_m > 0.0) d1_raw = Math.max(d1_raw, d_stem_m + 0.002);
      d1_mm = Math.ceil((d1_raw * 1000.0) / round_to_mm) * round_to_mm;
      d2_mm = null;
      d2_m = null;
    }

    const cones_list = params.cones && params.cones.length > 0 ? params.cones : [];
    const eff_l_cone = cones_list.length > 0 ? null : (params.l_cone_m ?? null);
    const eff_alpha = cones_list.length > 0 ? null : (params.alpha_cone_deg ?? 23.0);

    const geom_tmp: ValveGeometry = {
      name: params.name,
      d1_m: d1_mm / 1000.0,
      d2_m,
      seat_type,
      l_cone_m: eff_l_cone,
      alpha_cone_deg: eff_alpha,
      cones: cones_list,
      d_stem_m,
      zeta_open,
      n_nozzles: params.n_nozzles ?? null,
    };
    const h_min_mm = this.min_full_open_lift_m(geom_tmp) * 1000.0;
    const rec_stroke_mm = Math.ceil(h_min_mm * stroke_margin);

    const geom: ValveGeometry = {
      ...geom_tmp,
      stroke_m: rec_stroke_mm / 1000.0,
    };

    const ev = this.evaluate_valve({
      geom,
      flow_kg_s: params.flow_kg_s,
      P_in_pa: params.P_in_pa,
      T_in_k: params.T_in_k,
      lift_m: geom.stroke_m,
      P_downstream_pa: params.P_downstream_pa,
      c_warn_m_s: c_target * 1.1,
      max_dp_rel,
    });

    return {
      name: params.name,
      seat_type,
      target_flow_kg_s: params.flow_kg_s,
      limiting_criterion: limiting,
      effective_velocity_limit_m_s: c_lim,
      required_area_m2: a_req,
      d1_mm,
      d2_mm,
      min_full_open_lift_mm: h_min_mm,
      recommended_stroke_mm: rec_stroke_mm,
      recommended_geometry: geom,
      evaluation: ev,
    };
  }

  static evaluate_pipe_nozzle(params: {
    name: string;
    inner_diameter_m: number;
    flow_kg_s: number;
    P_pa: number;
    T_k: number;
    velocity_limit_m_s?: number;
  }): PipeNozzleResult {
    const v_lim = params.velocity_limit_m_s ?? 55.0;
    if (params.inner_diameter_m <= 0.0) {
      throw new Error("inner_diameter_m deve ser maior que zero.");
    }
    const st = SteamProperties.from_pt(params.P_pa, params.T_k);
    const area = 0.25 * Math.PI * params.inner_diameter_m * params.inner_diameter_m;
    const v_dot = params.flow_kg_s * st.v;
    const velocity = v_dot / area;
    const mach = st.a > 0.0 ? velocity / st.a : 0.0;
    const exceeds = velocity > v_lim;

    const alerts: string[] = [];
    if (exceeds) {
      alerts.push(
        `[${params.name}] Velocidade no bocal DN${(params.inner_diameter_m * 1000).toFixed(0)} (${velocity.toFixed(2)} m/s) excede limite (${v_lim.toFixed(1)} m/s).`
      );
    }

    return {
      name: params.name,
      inner_diameter_mm: params.inner_diameter_m * 1000.0,
      area_m2: area,
      flow_kg_s: params.flow_kg_s,
      volumetric_flow_m3_s: v_dot,
      velocity_m_s: velocity,
      mach_number: mach,
      velocity_limit_m_s: v_lim,
      exceeds_limit: exceeds,
      alerts,
    };
  }

  static weighted_full_open_dp_rel(params: {
    valves: ValveGeometry[];
    flows_kg_s: number[];
    P_in_pa: number;
    T_in_k: number;
    lifts_m?: (number | null)[];
  }): number {
    const total_flow = params.flows_kg_s.reduce((acc, f) => (f > 0 ? acc + f : acc), 0.0);
    if (total_flow <= 0.0) {
      throw new Error("A vazão total positiva deve ser maior que zero.");
    }
    let weighted = 0.0;
    for (let i = 0; i < params.valves.length; i++) {
      const flow = params.flows_kg_s[i];
      if (flow <= 0.0) continue;
      const lift = params.lifts_m ? params.lifts_m[i] : null;
      const ev = this.evaluate_valve({
        geom: params.valves[i],
        flow_kg_s: flow,
        P_in_pa: params.P_in_pa,
        T_in_k: params.T_in_k,
        lift_m: lift,
      });
      weighted += flow * ev.dp_rel;
    }
    return weighted / total_flow;
  }
}
