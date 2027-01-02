import { readCatalog } from "@/db/catalog";
import { setCatalogSnapshot } from "@/lib/turbine/catalogRegistry";
import { NextResponse } from "next/server";

import {
  computeCombinedRootStressMPa,
  computeExhaustLoss,
  computeRadialEquilibrium,
  computeRotorInertia,
  computeShaftTorsion,
  thrustStatusFor,
  computeStageAeroForces,
  CycleBalance,
  evaluateBladeRootStressFromCatalog,
  evaluateGlandSeals,
  evaluateGoodmanFatigue,
  evaluateGoverningAllowable,
  evaluateHG20RootDetails,
  evaluateRotorDynamics,
  evaluateSafetyFactor,
  evaluateShroudStress,
  evaluateTB25RootDetails,
  evaluateTB32RootDetails,
  evaluateTB40RootDetails,
  evaluateThermalClearance,
  Extraction,
  resolveStageCatalog,
  getSerieASectionProperties,
  PowerTrainEvaluator,
  StageMechanics,
  SteamProperties,
  TurbineSolver,
} from "@/lib/turbine";
import type {
  FullTurbineRequest,
  FullTurbineResponse,
  StageBladeStress,
  StageSummaryOut,
} from "@/types/turbine";

export async function POST(request: Request) {
  try {
    const req = (await request.json()) as FullTurbineRequest & {
      deduct_piston_leakage?: boolean;
      P_chamber_pa?: number | null;
    };

    const exts: Extraction[] = (req.extractions ?? []).map((e) => ({
      pressure: e.pressure_pa,
      mass_flow: e.mass_flow_kg_s,
    }));

    const macro_pre = CycleBalance.solve(
      req.P_in_pa,
      req.T_in_k,
      req.P_ex_pa,
      req.m_dot_in_kg_s,
      exts
    );
    const sections_pre = macro_pre.sections;
    setCatalogSnapshot(await readCatalog());
    const inlet_pre = SteamProperties.from_pt(req.P_in_pa, req.T_in_k);
    const s_in = inlet_pre.s;

    const piston_leaks: Array<[number, number, number]> = [];
    if (req.deduct_piston_leakage && req.balance_pistons && req.balance_pistons.length > 0) {
      for (const bp_in of req.balance_pistons) {
        const p_high = bp_in.P_high_pa ?? req.P_in_pa;
        const st_high =
          Math.abs(p_high - req.P_in_pa) < 1.0
            ? inlet_pre
            : SteamProperties.from_ps(p_high, s_in);
        const bp_pre = StageMechanics.evaluate_balance_piston({
          total_stage_thrust_kn: 0.0,
          P_high_pa: p_high,
          v_high_m3_kg: st_high.v,
          P_low_pa: bp_in.P_low_pa,
          d_piston_m: bp_in.d_piston_m,
          d_shaft_m: bp_in.d_shaft_m,
          n_teeth: bp_in.n_teeth,
          radial_clearance_m: bp_in.radial_clearance_m,
        });
        piston_leaks.push([p_high, bp_in.P_low_pa, bp_pre.leakage_flow_kg_s]);
      }
    }

    let first_stage_bypass_kg_s = 0.0;
    const section_leakage_kg_s = sections_pre.map(() => 0.0);
    for (const [p_high, p_low, leak] of piston_leaks) {
      for (let sec_idx = 0; sec_idx < sections_pre.length; sec_idx++) {
        const p_sec_in = sections_pre[sec_idx].inlet.P;
        if (
          sec_idx === 0 &&
          req.P_chamber_pa != null &&
          p_high <= req.P_chamber_pa * 1.01 &&
          p_low < req.P_chamber_pa * 0.95
        ) {
          first_stage_bypass_kg_s += leak;
        } else if (p_high >= p_sec_in * 0.99 && p_low < p_sec_in * 0.95) {
          section_leakage_kg_s[sec_idx] += leak;
        }
      }
    }

    const glandSealsSummary =
      req.gland_seals && req.gland_seals.length > 0
        ? evaluateGlandSeals(req.gland_seals, inlet_pre)
        : undefined;

    if (glandSealsSummary && req.deduct_gland_leakage && section_leakage_kg_s.length > 0) {
      section_leakage_kg_s[0] += glandSealsSummary.externalLossKgS;
    }

    const res = TurbineSolver.solve_full_turbine({
      P_in: req.P_in_pa,
      T_in: req.T_in_k,
      P_ex: req.P_ex_pa,
      m_dot_in: req.m_dot_in_kg_s,
      extractions: exts,
      rpm: req.rpm,
      section_diameters: req.sections_geometry.map((s) => s.d_mean_m),
      section_reactions: req.sections_geometry.map((s) => s.reaction),
      section_diameter_modes: req.sections_geometry.map((s) => s.diameter_mode ?? "mean"),
      injector_segments: req.injector_segments,
      e_partial_first_stage: req.e_partial_first_stage,
      section_alpha1_deg: req.sections_geometry.map((s) => s.alpha1_deg),
      section_beta2_deg: req.sections_geometry.map((s) => s.beta2_deg),
      section_delta_tip_m: req.sections_geometry.map((s) => s.delta_tip_m),
      section_cascade: req.sections_geometry.map((s) => s.cascade),
      section_fixed_blade_heights_m: req.sections_geometry.map(
        (s) => s.fixed_blade_heights_m
      ),
      P_chamber_pa: req.P_chamber_pa ?? null,
      first_stage_bypass_kg_s,
      section_leakage_kg_s,
    });

    const stages_out: StageSummaryOut[] = [];
    let stage_global = 0;
    let total_axial_thrust_kn = 0.0;
    let max_stress_mpa = 0.0;
    const combined_alerts = [...res.alerts];

    for (let sec_idx = 0; sec_idx < res.sections_channel.length; sec_idx++) {
      const ch = res.sections_channel[sec_idx];
      const d_list = req.sections_geometry[sec_idx].d_mean_m;
      const sec_mass_flow = res.macro_balance.sections[sec_idx].mass_flow;

      for (let st_idx = 0; st_idx < ch.stages.length; st_idx++) {
        const st = ch.stages[st_idx];
        const dMeanResolved = st.d_mean_m ?? d_list[st_idx];
        stage_global++;
        const mech = StageMechanics.evaluate_stage({
          mass_flow_kg_s: sec_mass_flow,
          rpm: req.rpm,
          d_mean_m: dMeanResolved,
          l2_m: st.l2_mm / 1000.0,
          c1_m_s: st.c1,
          alpha1_deg: st.alpha1_deg,
          c2_m_s: st.c2,
          alpha2_deg: st.alpha2_deg,
          P1_pa: st.P1_pa,
          P2_pa: st.outlet_state.P,
        });
        total_axial_thrust_kn += mech.axial_thrust_kn;
        max_stress_mpa = Math.max(max_stress_mpa, mech.centrifugal_stress_mpa);
        for (const a of mech.alerts) {
          combined_alerts.push(`[Seção ${sec_idx + 1} | Estágio ${st_idx + 1}] ${a}`);
        }

        const ref = req.sections_geometry[sec_idx].profile_ref?.[st_idx];
        const catalog = resolveStageCatalog(ref);
        const rootAxialWidthMm =
          req.sections_geometry[sec_idx].root_axial_width_mm?.[st_idx] ?? (ref?.type === 'CUSTOM_COMBO' ? ref.defaultRootAxialWidthMm : undefined);
        const baseStress = evaluateBladeRootStressFromCatalog({
          dMeanM: dMeanResolved,
          bladeHeightM: st.l2_mm / 1000.0,
          rpm: req.rpm,
          profileRef: req.sections_geometry[sec_idx].profile_ref?.[st_idx] ?? null,
          rootAxialWidthMm,
        });

        let bladeStress: StageBladeStress | undefined;
        if (baseStress?.usedCatalog && baseStress.airfoilCode) {
          let neckStressMPa = baseStress.neckStressMPa ?? 0;
          let bearingStressMPa: number | undefined;
          let shearStressMPa: number | undefined;

          if (catalog.fixationTB40) {
            const tb40Details = evaluateTB40RootDetails({
              centrifugalForceN: baseStress.centrifugalForceN,
              tb40: catalog.fixationTB40,
              rootAxialWidthMm,
            });
            neckStressMPa = tb40Details.governingTensileStressMPa;
            bearingStressMPa = tb40Details.bearingStressMPa;
            shearStressMPa = tb40Details.shearStressMPa;
          } else if (catalog.fixationTB32) {
            const tb32Details = evaluateTB32RootDetails({
              centrifugalForceN: baseStress.centrifugalForceN,
              tb32: catalog.fixationTB32,
              rootAxialWidthMm,
            });
            neckStressMPa = tb32Details.governingTensileStressMPa;
            bearingStressMPa = tb32Details.bearingStressMPa;
            shearStressMPa = tb32Details.shearStressMPa;
          } else if (catalog.fixationTB25) {
            const tb25Details = evaluateTB25RootDetails({
              centrifugalForceN: baseStress.centrifugalForceN,
              tb25: catalog.fixationTB25,
              rootAxialWidthMm,
            });
            neckStressMPa = tb25Details.governingTensileStressMPa;
            bearingStressMPa = tb25Details.bearingStressMPa;
            shearStressMPa = tb25Details.shearStressMPa;
          } else if (catalog.fixationHG) {
            const hg = catalog.fixationHG;
            const rootDetails = evaluateHG20RootDetails({
              centrifugalForceN: baseStress.centrifugalForceN,
              hg,
              rootAxialWidthMm,
            });
            neckStressMPa = rootDetails.neckStressMPa;
            bearingStressMPa = rootDetails.bearingStressMPa;
            shearStressMPa = rootDetails.shearStressMPa;
          }

          const estimatedBladeCount = Math.max(
            Math.round((Math.PI * d_list[st_idx]) / 0.025),
            24
          );
          const aero = computeStageAeroForces({
            massFlowKgS: sec_mass_flow,
            c1MS: st.c1,
            alpha1Deg: st.alpha1_deg,
            c2MS: st.c2,
            alpha2Deg: st.alpha2_deg,
            p1StaticPa: st.P1_pa,
            p2StaticPa: st.outlet_state.P,
            annulusAreaM2: mech.annular_area_m2,
            bladeCount: estimatedBladeCount,
          });

          let combined:
            | { bendingStressMPa: number; combinedStressMPa: number }
            | undefined;
          try {
            const section = getSerieASectionProperties(
              baseStress.airfoilCode as "20A115" | "25A115" | "32A115" | "36A115" | "50A127"
            );
            combined = computeCombinedRootStressMPa({
              centrifugalStressMPa: baseStress.airfoilRootStressMPa ?? 0,
              tangentialForcePerBladeN: aero.tangentialPerBladeN ?? 0,
              axialForcePerBladeN: aero.axialPerBladeN ?? 0,
              bladeHeightM: st.l2_mm / 1000.0,
              section,
            });
          } catch {
            // Perfil ainda sem tabela de pontos cadastrada
          }

          const criticalStressMPa = Math.max(
            combined?.combinedStressMPa ?? baseStress.airfoilRootStressMPa ?? 0,
            neckStressMPa
          );

          const bladeMatId = req.blade_material_id ?? "X20CrMo13";
          const stageTempC = st.outlet_state.T - 273.15;

          const safety = evaluateSafetyFactor({
            materialId: bladeMatId,
            tempC: stageTempC,
            stressMPa: criticalStressMPa,
            mode: "tension",
          });

          const governing = evaluateGoverningAllowable({
            materialId: bladeMatId,
            tempC: stageTempC,
            stressMPa: criticalStressMPa,
            designLifeHours: req.design_life_hours ?? 100_000,
          });

          const fatigue = evaluateGoodmanFatigue({
            steadyStressMPa:
              combined?.combinedStressMPa ?? baseStress.airfoilRootStressMPa ?? 0,
            bendingStressMPa: combined?.bendingStressMPa ?? 0,
            materialId: bladeMatId,
            tempC: stageTempC,
          });

          bladeStress = {
            ...baseStress,
            stressBladeCount: estimatedBladeCount,
            bearingStressMPa,
            shearStressMPa,
            bendingStressMPa: combined?.bendingStressMPa,
            combinedStressMPa: combined?.combinedStressMPa,
            safety: {
              ...safety,
              allowableMPa: governing.effectiveAllowableMPa,
              safetyFactor: governing.safetyFactor,
              status: governing.status,
            },
            governingMode: governing.governingMode,
            creep: {
              allowableCreepMPa: governing.allowableCreepMPa,
              ruptureHours: governing.ruptureHours,
              larsonMillerP: governing.larsonMillerP,
              lifeFractionPct: governing.lifeFractionPct,
              status: governing.status,
            },
            fatigue: {
              alternatingStressMPa: fatigue.alternatingStressMPa,
              goodmanSafetyFactor: fatigue.goodmanSafetyFactor,
              status: fatigue.status,
            },
          };
        }

        const l2OverDm = (st.l2_mm / 1000.0) / Math.max(st.d_mean_m, 1e-4);
        const radialEquilibrium =
          l2OverDm > 0.25
            ? computeRadialEquilibrium({
                d_mean_m: st.d_mean_m,
                blade_height_m: st.l2_mm / 1000.0,
                rpm: req.rpm,
                reaction_mean: st.reaction,
                c1_m_s: st.c1,
                alpha1_deg: st.alpha1_deg,
                w2_m_s: st.w2,
                beta2_deg: st.beta2_deg,
                sound_speed_1_m_s: st.sound_speed_1,
              })
            : undefined;

        if (radialEquilibrium && radialEquilibrium.root.reaction < 0) {
          combined_alerts.push(
            `[Seção ${sec_idx + 1} | Estágio ${st_idx + 1}] Equilíbrio radial: reação negativa na raiz (ρ_raiz = ${(radialEquilibrium.root.reaction * 100).toFixed(1)}%).`
          );
        }

        const totalIn = SteamProperties.from_hs(st.inletH0, st.inletEntropy);
        const chord = req.sections_geometry[sec_idx].cascade?.[st_idx]?.chord_axial_mm;
        stages_out.push({
          inletStaticK: st.inletStaticK,
          inletStaticPa: st.inletStaticPa,
          p0InPa: totalIn.P,
          t0InK: totalIn.T,
          massFlowKgS: st.massFlowKgS,
          p1StaticPa: st.P1_pa,
          t1StaticK: st.t1StaticK,
          alpha1_deg: st.alpha1_deg,
          beta2_deg: st.beta2_deg,
          mach2: st.mach2,
          reynolds1: st.c1 * (chord && chord > 0 ? chord / 1000 : 0.045) / st.inletNu,
          admission: st.admission,
          section: sec_idx + 1,
          stage_global,
          d_mean_m: dMeanResolved,
          d_collar_m: st.d_collar_m,
          diameter_mode: st.diameter_mode,
          heightMode: st.heightMode,
          l1_mm: st.l1_mm,
          l2_mm: st.l2_mm,
          u_m_s: st.u,
          u_over_c0: st.u_over_c0,
          c1_m_s: st.c1,
          mach1: st.mach1,
          w1_m_s: st.w1,
          beta1_deg: st.beta1_deg,
          w2_m_s: st.w2,
          c2_m_s: st.c2,
          alpha2_deg: st.alpha2_deg,
          eta_blading: st.eta_blading,
          eta_oi: st.eta_oi,
          power_kw: st.power_kw,
          P_out_bar: st.outlet_state.P / 1e5,
          T_out_c: st.outlet_state.T - 273.15,
          x_out: st.outlet_state.x,
          axial_thrust_kn: mech.axial_thrust_kn,
          centrifugal_stress_mpa: mech.centrifugal_stress_mpa,
          ...(bladeStress
            ? {
                bladeStress: (() => {
                  const shroudSpec = req.sections_geometry[sec_idx].shroud?.[st_idx] ?? null;
                  if (!shroudSpec) return bladeStress;
                  const shroudStress = evaluateShroudStress({
                    shroud: shroudSpec,
                    dMeanM: dMeanResolved,
                    bladeHeightM: st.l2_mm / 1000.0,
                    rpm: req.rpm,
                    materialId: req.blade_material_id ?? "X20CrMo13",
                    tempC: st.outlet_state.T - 273.15,
                  });
                  return {
                    ...bladeStress,
                    centrifugalForceN:
                      bladeStress.centrifugalForceN + shroudStress.shroudCentrifugalForceN,
                    shroudStress,
                  };
                })(),
              }
            : {}),
          ...(radialEquilibrium ? { radialEquilibrium } : {}),
        });
      }
    }

    const last_ch = res.sections_channel[res.sections_channel.length - 1];
    const last_stage = last_ch.stages[last_ch.stages.length - 1];
    const last_state = last_stage.outlet_state;
    const max_err = Math.max(...res.sections_channel.map((ch) => ch.energy_balance_error_pct));

    let exhaustLoss;
    let total_power_mw_net = res.total_power_mw;
    let exhaust_T_c = last_state.T - 273.15;
    let exhaust_x = last_state.x;

    if (req.exhaust_loss?.enabled) {
      const c2zMs = Math.abs(
        last_stage.c2 * Math.sin((last_stage.alpha2_deg * Math.PI) / 180.0)
      );
      const lastSecMassFlow =
        res.macro_balance.sections[res.macro_balance.sections.length - 1]?.mass_flow ??
        req.m_dot_in_kg_s;
      exhaustLoss = computeExhaustLoss({
        c2zMs,
        massFlowKgS: lastSecMassFlow,
        outletEnthalpyJkg: last_state.h,
        config: req.exhaust_loss,
      });
      total_power_mw_net = Math.max(res.total_power_mw - exhaustLoss.exhaustLossKw / 1000, 0);
      const effExhaustState = SteamProperties.from_ph(
        last_state.P,
        exhaustLoss.effectiveOutletEnthalpyJkg
      );
      exhaust_T_c = effExhaustState.T - 273.15;
      exhaust_x = effExhaustState.x;
    }

    let drum_steps_thrust_kn = 0.0;
    for (const step of req.drum_steps ?? []) {
      const stepKn = StageMechanics.drum_step_thrust_kn(
        step.d_from_m,
        step.d_to_m,
        step.P_step_pa,
        step.P_ref_pa ?? 0.0
      );
      drum_steps_thrust_kn += stepKn;
      total_axial_thrust_kn += stepKn;
    }

    const inlet_state = res.macro_balance.sections[0].inlet;
    let piston_relief_kn = 0.0;
    let total_piston_leakage_kg_s = 0.0;
    for (const piston of req.balance_pistons ?? []) {
      const p_high = piston.P_high_pa ?? req.P_in_pa;
      const v_high =
        piston.P_high_pa == null
          ? inlet_state.v
          : SteamProperties.from_ps(p_high, inlet_state.s).v;
      const p_res = StageMechanics.evaluate_balance_piston({
        total_stage_thrust_kn: total_axial_thrust_kn - piston_relief_kn,
        P_high_pa: p_high,
        v_high_m3_kg: v_high,
        P_low_pa: piston.P_low_pa,
        d_piston_m: piston.d_piston_m,
        d_shaft_m: piston.d_shaft_m,
        n_teeth: piston.n_teeth,
        radial_clearance_m: piston.radial_clearance_m,
      });
      piston_relief_kn += p_res.piston_force_kn;
      total_piston_leakage_kg_s += p_res.leakage_flow_kg_s;
    }

    const residual_axial_thrust_kn = total_axial_thrust_kn - piston_relief_kn;
    if (req.balance_pistons && req.balance_pistons.length > 0) {
      if (Math.abs(residual_axial_thrust_kn) > 120.0) {
        combined_alerts.push(
          `[Pistões] Empuxo residual no mancal de escora (${residual_axial_thrust_kn.toFixed(1)} kN) excede o limite (120 kN).`
        );
      }
      if (residual_axial_thrust_kn < 0.0) {
        combined_alerts.push(
          `[Pistões] Empuxo residual negativo (${residual_axial_thrust_kn.toFixed(1)} kN): pistões superdimensionados (inversão de carga no mancal de escora).`
        );
      }
    }

    let power_train_out = null;
    if (req.power_train) {
      const pt_res = PowerTrainEvaluator.evaluate(res.total_power_mw * 1e3, req.power_train);
      combined_alerts.push(...pt_res.alerts);
      power_train_out = {
        internal_power_kw: pt_res.internal_power_kw,
        coupling_power_kw: pt_res.coupling_power_kw,
        generator_terminals_kw: pt_res.generator_terminals_kw,
        guaranteed_terminals_kw: pt_res.guaranteed_terminals_kw,
        overall_mech_elec_eff: pt_res.overall_mech_elec_eff,
      };
    }

    const bearingMaxThrustN =
      req.bearing_max_thrust_kn && req.bearing_max_thrust_kn > 0
        ? req.bearing_max_thrust_kn * 1000
        : 120_000;
    const netThrustN = residual_axial_thrust_kn * 1000;
    const thrustUtilPct = (Math.abs(netThrustN) / bearingMaxThrustN) * 100;
    const axialThrust = {
      stagesAxialThrustN: (total_axial_thrust_kn - drum_steps_thrust_kn) * 1000,
      ...(req.drum_steps && req.drum_steps.length > 0
        ? { drumStepsThrustN: drum_steps_thrust_kn * 1000 }
        : {}),
      balancePistonForceN: -piston_relief_kn * 1000,
      netThrustN,
      utilizationPct: thrustUtilPct,
      status: thrustStatusFor(thrustUtilPct) as "ok" | "warning" | "fail",
    };

    const shaftDiameterMm = (req.balance_pistons?.[0]?.d_shaft_m ?? 0.2) * 1000;
    const shaftTorsion = computeShaftTorsion({
      powerWatts: res.total_power_mw * 1e6,
      rpm: req.rpm,
      shaftDiameterMm,
      kt: 1.5,
    });
    const shaftSafety = evaluateSafetyFactor({
      materialId: req.shaft_material_id ?? "28CrMoNiV4-9",
      tempC: Math.max(last_state.T - 273.15, 100),
      stressMPa: shaftTorsion.peakShearMPa,
      mode: "shear",
    });

    // Fase 7.3 — Dinâmica do Rotor, Inércia (GD²) e Folgas Térmicas
    const nStagesTotal = Math.max(stages_out.length, 1);
    const defaultSpanM = Math.max(0.8, 0.35 + nStagesTotal * 0.12);
    const userSpanM =
      req.bearing_span_mm != null && Number.isFinite(req.bearing_span_mm) && req.bearing_span_mm > 0
        ? req.bearing_span_mm / 1000.0
        : undefined;
    const bearingSpanM = userSpanM ?? req.rotor_dynamics?.bearingSpanM ?? defaultSpanM;

    const frontJournalMm =
      req.front_journal_diameter_mm != null &&
      Number.isFinite(req.front_journal_diameter_mm) &&
      req.front_journal_diameter_mm > 0
        ? req.front_journal_diameter_mm
        : undefined;
    const rearJournalMm =
      req.rear_journal_diameter_mm != null &&
      Number.isFinite(req.rear_journal_diameter_mm) &&
      req.rear_journal_diameter_mm > 0
        ? req.rear_journal_diameter_mm
        : undefined;
    const journalAvgM =
      frontJournalMm != null && rearJournalMm != null
        ? (frontJournalMm + rearJournalMm) / 2000.0
        : frontJournalMm != null
          ? frontJournalMm / 1000.0
          : rearJournalMm != null
            ? rearJournalMm / 1000.0
            : undefined;
    const userShaftEqM =
      req.shaft_equivalent_diameter_mm != null &&
      Number.isFinite(req.shaft_equivalent_diameter_mm) &&
      req.shaft_equivalent_diameter_mm > 0
        ? req.shaft_equivalent_diameter_mm / 1000.0
        : undefined;
    const shaftDiaM =
      userShaftEqM ?? req.rotor_dynamics?.shaftDiameterM ?? journalAvgM ?? shaftDiameterMm / 1000.0;
    const inertiaStages = stages_out.map((st, idx) => ({
      dMeanM: st.d_mean_m,
      bladeHeightM: st.l2_mm / 1000.0,
      axialPosM: ((idx + 1) / (nStagesTotal + 1)) * bearingSpanM,
    }));
    const rotorInertia = computeRotorInertia({
      bearingSpanM,
      shaftDiameterM: shaftDiaM,
      stages: inertiaStages,
    });
    const rotorDynamics = evaluateRotorDynamics({
      bearingSpanM,
      shaftDiameterM: shaftDiaM,
      nominalRpm: req.rpm,
      tripRpm: req.rotor_dynamics?.tripRpm ?? req.rpm * 1.1,
      youngModulusPa: req.rotor_dynamics?.youngModulusPa,
      shearModulusPa: req.rotor_dynamics?.shearModulusPa,
      densityKgM3: req.rotor_dynamics?.densityKgM3,
      disks:
        req.rotor_dynamics?.disks ??
        inertiaStages.map((s) => ({
          massKg:
            7850 *
            Math.PI *
            Math.max(Math.pow(s.dMeanM / 2, 2) - Math.pow(shaftDiaM / 2, 2), 0.001) *
            Math.max(s.bladeHeightM * 0.35, 0.025),
          axialPosM: s.axialPosM,
          outerDiameterM: s.dMeanM,
        })),
    });
    const firstStageOut = stages_out[0];
    const lastStageOut = stages_out[stages_out.length - 1];
    const thermalClearances = [firstStageOut, lastStageOut]
      .filter((s): s is StageSummaryOut => Boolean(s))
      .map((s) =>
        evaluateThermalClearance({
          coldClearanceMm: 0.6,
          characteristicLengthMm: (s.d_mean_m * 1000) / 2,
          rotorTempC: s.T_out_c,
        })
      );

    const response: FullTurbineResponse = {
      total_power_mw: total_power_mw_net,
      macro_power_mw: res.macro_balance.total_internal_power_mw,
      exhaust_T_c,
      exhaust_x,
      max_energy_balance_error_pct: max_err,
      total_axial_thrust_kn,
      max_centrifugal_stress_mpa: max_stress_mpa,
      power_train: power_train_out,
      piston_relief_kn,
      residual_axial_thrust_kn,
      total_piston_leakage_kg_s,
      mechanicalSummary: {
        axialThrust,
        shaftTorsion,
        shaftSafety,
        bearingMaxThrustN,
      },
      thermalClearances,
      rotorDynamics,
      rotorInertia,
      ...(exhaustLoss ? { exhaustLoss } : {}),
      ...(glandSealsSummary ? { glandSealsSummary } : {}),
      stages: stages_out,
      mollier_points: res.mollier_points,
      alerts: combined_alerts,
    };

    return NextResponse.json(response);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao resolver turbina.";
    return NextResponse.json({ detail: message }, { status: 422 });
  }
}
