import { NextResponse } from "next/server";

import { ValveGeometry, ValveSizing } from "@/lib/turbine";
import type {
  PipeNozzleOut,
  ValveItemResultOut,
  ValveSizingRequest,
  ValveSizingResponse,
} from "@/types/turbine";

export async function POST(request: Request) {
  try {
    const req = (await request.json()) as ValveSizingRequest;
    const results: ValveItemResultOut[] = [];
    const geoms_for_dp: ValveGeometry[] = [];
    const flows_for_dp: number[] = [];
    const lifts_for_dp: (number | null)[] = [];
    const alerts: string[] = [];

    for (const item of req.valves) {
      const cones = item.cones ?? [];
      if (req.mode === "evaluate") {
        if (item.d1_m == null) {
          throw new Error(`[${item.name}] Informe d1_m no modo 'evaluate'.`);
        }
        const geom: ValveGeometry = {
          name: item.name,
          d1_m: item.d1_m,
          d2_m: item.d2_m ?? null,
          seat_type: item.seat_type,
          l_cone_m: item.l_cone_m ?? null,
          alpha_cone_deg: item.alpha_cone_deg ?? null,
          cones,
          stroke_m: item.stroke_m ?? null,
          d_stem_m: item.d_stem_m ?? 0.0,
          zeta_open: item.zeta_open ?? 3.0,
          n_nozzles: item.n_nozzles ?? null,
        };
        const ev = ValveSizing.evaluate_valve({
          geom,
          flow_kg_s: item.flow_kg_s,
          P_in_pa: req.P_in_pa,
          T_in_k: req.T_in_k,
          lift_m: item.lift_m ?? null,
          P_downstream_pa: req.P_downstream_pa ?? null,
          c_warn_m_s: req.c_warn_m_s,
          max_dp_rel: req.max_dp_rel,
        });
        results.push({ evaluation: ev, sizing: null });
        alerts.push(...ev.alerts);
        geoms_for_dp.push(geom);
        flows_for_dp.push(item.flow_kg_s);
        lifts_for_dp.push(item.lift_m ?? null);
      } else {
        const sz = ValveSizing.size_valve({
          name: item.name,
          flow_kg_s: item.flow_kg_s,
          P_in_pa: req.P_in_pa,
          T_in_k: req.T_in_k,
          seat_type: item.seat_type,
          c_target_m_s: req.c_target_m_s,
          max_dp_rel: req.max_dp_rel,
          zeta_open: item.zeta_open ?? 3.0,
          d2_minus_d1_mm: item.d2_minus_d1_mm ?? 1.0,
          d_stem_m: item.d_stem_m ?? 0.0,
          l_cone_m: item.l_cone_m ?? null,
          alpha_cone_deg: item.alpha_cone_deg ?? 23.0,
          cones,
          round_to_mm: req.round_to_mm,
          stroke_margin_factor: req.stroke_margin_factor,
          n_nozzles: item.n_nozzles ?? null,
          P_downstream_pa: req.P_downstream_pa ?? null,
        });
        results.push({
          evaluation: sz.evaluation,
          sizing: {
            name: sz.name,
            seat_type: sz.seat_type,
            target_flow_kg_s: sz.target_flow_kg_s,
            limiting_criterion: sz.limiting_criterion,
            effective_velocity_limit_m_s: sz.effective_velocity_limit_m_s,
            required_area_m2: sz.required_area_m2,
            d1_mm: sz.d1_mm,
            d2_mm: sz.d2_mm,
            min_full_open_lift_mm: sz.min_full_open_lift_mm,
            recommended_stroke_mm: sz.recommended_stroke_mm,
            evaluation: sz.evaluation,
          },
        });
        alerts.push(...sz.evaluation.alerts);
        geoms_for_dp.push(sz.recommended_geometry);
        flows_for_dp.push(item.flow_kg_s);
        lifts_for_dp.push(sz.recommended_geometry.stroke_m ?? null);
      }
    }

    const total_flow = flows_for_dp.reduce((a, b) => a + b, 0.0);
    const weighted_dp_rel =
      total_flow > 0
        ? ValveSizing.weighted_full_open_dp_rel({
            valves: geoms_for_dp,
            flows_kg_s: flows_for_dp,
            P_in_pa: req.P_in_pa,
            T_in_k: req.T_in_k,
            lifts_m: lifts_for_dp,
          })
        : 0.0;

    let pipe_nozzle: PipeNozzleOut | null = null;
    if (req.pipe_nozzle) {
      const noz = ValveSizing.evaluate_pipe_nozzle({
        name: req.pipe_nozzle.name,
        inner_diameter_m: req.pipe_nozzle.inner_diameter_m,
        flow_kg_s: req.pipe_nozzle.flow_kg_s ?? total_flow,
        P_pa: req.P_in_pa,
        T_k: req.T_in_k,
        velocity_limit_m_s: req.pipe_nozzle.velocity_limit_m_s,
      });
      pipe_nozzle = noz;
      alerts.push(...noz.alerts);
    }

    let max_velocity_m_s = 0.0;
    let max_velocity_valve = "";
    for (const r of results) {
      if (r.evaluation.velocity_m_s >= max_velocity_m_s) {
        max_velocity_m_s = r.evaluation.velocity_m_s;
        max_velocity_valve = r.evaluation.name;
      }
    }

    const resp: ValveSizingResponse = {
      mode: req.mode,
      total_flow_kg_s: total_flow,
      weighted_dp_rel,
      max_velocity_m_s,
      max_velocity_valve,
      results,
      pipe_nozzle,
      alerts,
    };

    return NextResponse.json(resp);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro no dimensionamento de válvulas.";
    return NextResponse.json({ detail: message }, { status: 422 });
  }
}
