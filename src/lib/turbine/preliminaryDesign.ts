import { CycleBalance, Extraction } from "./cycleBalance";
import { interpolateMaterialAtTemp, MATERIALS, type MaterialId, type SafetyStatus } from "./materials";
import { type DiameterRefMode } from "./stage1d";
import { SteamProperties } from "./steamProps";
import {
  type PipeNozzleResult,
  type SeatType,
  ValveSizing,
  type ValveSizingResult,
} from "./valveSizing";

export type PreliminaryArchitecture = "action" | "reaction" | "curtis_action";

export interface PreliminaryDesignInput {
  P_in_pa: number;
  T_in_k: number;
  P_ex_pa: number;
  m_dot_in_kg_s: number;
  rpm: number;
  extractions?: Array<{ pressure_pa: number; mass_flow_kg_s: number }>;
  architecture: PreliminaryArchitecture;
  /** Referência de diâmetro padrão das seções geradas: "mean" (Dm, padrão) ou "collar" (Dc constante) */
  diameterMode?: DiameterRefMode;
  /** Referência de diâmetro por seção (sobrescreve diameterMode quando informado) */
  sectionDiameterModes?: DiameterRefMode[];
  blade_material_id?: MaterialId;
  targetTipSpeedMaxMs?: number;
  minBladeHeightMm?: number;
  maxL2OverDm?: number;
  maxCentrifugalStressMPa?: number;
  minSafetyFactor?: number;
  taperFactorK?: number;
  densityKgM3?: number;
  // Opções de válvulas
  includeValves?: boolean;
  valveCountHP?: number;
  valveSeatType?: SeatType;
  valveTargetVelocityMs?: number;
  valveMaxDpRel?: number;
  valveZetaOpen?: number;
}

export interface PreliminarySectionGeometry {
  d_mean_m: number[];
  reaction: number[];
  delta_tip_m: number[];
  diameter_mode: DiameterRefMode;
}

export interface SuggestedValveGroup {
  stageType: "HP" | "LP";
  P_in_pa: number;
  T_in_k: number;
  totalFlowKgS: number;
  valves: ValveSizingResult[];
  weightedDpRel: number;
  pipeNozzle?: PipeNozzleResult;
}

export interface PreliminaryDesignSummary {
  totalStages: number;
  estimatedPowerMW: number;
  uOverC0Target: number;
  maxEstimatedStressMPa: number;
  stressLimitMPa: number;
  criticalStageLabel: string;
  bladeMaterialId: MaterialId;
  stressStatus: SafetyStatus;
  hpValveCount?: number;
  hpWeightedDpPct?: number;
  lpValveCount?: number;
  lpWeightedDpPct?: number;
}

export interface PreliminaryDesignResult {
  sections_geometry: PreliminarySectionGeometry[];
  suggestedValves?: {
    hp: SuggestedValveGroup;
    lp?: SuggestedValveGroup;
  };
  summary: PreliminaryDesignSummary;
  warnings: string[];
}

export function generatePreliminaryDesign(
  input: PreliminaryDesignInput
): PreliminaryDesignResult {
  if (input.P_in_pa <= input.P_ex_pa) {
    throw new Error("Pressão de admissão (P_in_pa) deve ser maior que exaustão (P_ex_pa).");
  }
  if (input.m_dot_in_kg_s <= 0) {
    throw new Error("Vazão mássica (m_dot_in_kg_s) deve ser maior que zero.");
  }
  if (input.rpm <= 0) {
    throw new Error("Rotação (rpm) deve ser maior que zero.");
  }

  const architecture = input.architecture ?? "action";
  const diameterMode: DiameterRefMode = input.diameterMode ?? "mean";
  const materialId: MaterialId = input.blade_material_id ?? "X20CrMo13";
  const matSpec = MATERIALS[materialId] ?? MATERIALS.X20CrMo13;
  const rho = input.densityKgM3 ?? matSpec.densityKgM3;
  const targetTipSpeedMax = input.targetTipSpeedMaxMs ?? 280;
  const minBladeHeightM = (input.minBladeHeightMm ?? 12) / 1000;
  const maxL2OverDm = input.maxL2OverDm ?? 0.25;
  const minSafetyFactor = input.minSafetyFactor ?? 1.5;
  const taperFactorK = input.taperFactorK ?? 0.75;
  const omega = (2 * Math.PI * input.rpm) / 60;

  const uOverC0Target =
    architecture === "reaction" ? 0.7 : architecture === "curtis_action" ? 0.48 : 0.48;

  const extractions: Extraction[] = (input.extractions ?? []).map((e) => ({
    pressure: e.pressure_pa,
    mass_flow: e.mass_flow_kg_s,
  }));

  const cycle = CycleBalance.solve(
    input.P_in_pa,
    input.T_in_k,
    input.P_ex_pa,
    input.m_dot_in_kg_s,
    extractions
  );

  const sections_geometry: PreliminarySectionGeometry[] = [];
  const warnings: string[] = [];

  let globalStageIdx = 0;
  let maxEstimatedStressMPa = 0;
  let governingStressLimitMPa = input.maxCentrifugalStressMPa ?? 450;
  let criticalStageLabel = "E1";

  // Velocidade axial de referência aproximada para estimativa de área anular (A = m_dot * v / c_a)
  const caRef = 95; // m/s

  for (let secIdx = 0; secIdx < cycle.sections.length; secIdx++) {
    const sec = cycle.sections[secIdx];
    const dhIsen = Math.max(sec.h_drop_iso, 20_000); // J/kg
    const tempSecC = Math.max(sec.inlet.T - 273.15, 40);
    const matAtTemp = interpolateMaterialAtTemp(materialId, tempSecC);
    const matLimitMPa = matAtTemp.yieldMPa / Math.max(minSafetyFactor, 1.0);
    const sigmaLimitMPa = Math.min(
      input.maxCentrifugalStressMPa ?? 450,
      matLimitMPa
    );
    if (secIdx === 0 || sigmaLimitMPa < governingStressLimitMPa) {
      governingStressLimitMPa = sigmaLimitMPa;
    }

    // 1. Diâmetro médio inicial limitado por U_max e altura mínima na entrada
    const dmMaxByU = (60 * targetTipSpeedMax) / (Math.PI * input.rpm);
    const vDotIn = sec.mass_flow * sec.inlet.v;
    const areaIn = vDotIn / caRef;
    const dmMaxByMinH = areaIn / (Math.PI * minBladeHeightM);
    let dmBase = Math.min(dmMaxByU * 0.85, Math.max(0.24, Math.min(dmMaxByMinH, dmMaxByU)));
    dmBase = Math.max(0.2, Math.min(dmBase, dmMaxByU));

    const uBase = (Math.PI * dmBase * input.rpm) / 60;

    // 2. Número de estágios Z
    let zSection: number;
    let hasRegulatingFirst = false;

    if (architecture === "curtis_action" && secIdx === 0) {
      hasRegulatingFirst = true;
      const dhCurtis = Math.pow(uBase / (0.24 * Math.SQRT2), 2);
      const dhRem = Math.max(0, dhIsen - dhCurtis);
      const dhRateau = Math.max(Math.pow(uBase / (0.48 * Math.SQRT2), 2), 25_000);
      const zRem = dhRem > 0 ? Math.max(1, Math.round(dhRem / dhRateau)) : 0;
      zSection = Math.min(18, Math.max(1, 1 + zRem));
    } else {
      const dhStageTarget = Math.max(
        Math.pow(uBase / (uOverC0Target * Math.SQRT2), 2),
        20_000
      );
      zSection = Math.min(18, Math.max(1, Math.round(dhIsen / dhStageTarget)));
    }

    const d_mean_m: number[] = [];
    const reaction: number[] = [];
    const delta_tip_m: number[] = [];

    // 3. Progressão estágio a estágio + verificação de tensão centrífuga
    for (let stIdx = 0; stIdx < zSection; stIdx++) {
      globalStageIdx++;
      const frac = zSection > 1 ? stIdx / (zSection - 1) : 1.0;

      // Volume específico interpolado em escala logarítmica ao longo da seção
      const vStage =
        sec.inlet.v *
        Math.pow(Math.max(sec.outlet.v / Math.max(sec.inlet.v, 1e-5), 1.0), frac);
      const areaStage = (sec.mass_flow * vStage) / caRef;

      let dmStage =
        hasRegulatingFirst && stIdx === 0
          ? Math.min(dmMaxByU, dmBase * 1.12)
          : dmBase * (1 + 0.08 * frac);

      let l2Stage = areaStage / (Math.PI * dmStage);

      // Se l2 / Dm > maxL2OverDm, tenta crescer Dm dentro de targetTipSpeedMax
      if (l2Stage / dmStage > maxL2OverDm && dmStage < dmMaxByU) {
        const dmNeeded = Math.sqrt(areaStage / (Math.PI * maxL2OverDm));
        dmStage = Math.min(dmMaxByU, Math.max(dmStage, dmNeeded));
        l2Stage = areaStage / (Math.PI * dmStage);
      }

      // Tensão centrífuga estimada: sigma_cf = k * rho * omega^2 * r_m * l2
      let sigmaCfMPa = (taperFactorK * rho * omega * omega * (dmStage / 2) * l2Stage) / 1e6;

      // Se exceder limite e houver folga de velocidade periférica, tenta aliviar l2 ajustando Dm
      if (sigmaCfMPa > sigmaLimitMPa && dmStage < dmMaxByU) {
        dmStage = dmMaxByU;
        l2Stage = areaStage / (Math.PI * dmStage);
        sigmaCfMPa = (taperFactorK * rho * omega * omega * (dmStage / 2) * l2Stage) / 1e6;
      }

      if (sigmaCfMPa > maxEstimatedStressMPa) {
        maxEstimatedStressMPa = sigmaCfMPa;
        criticalStageLabel = `E${globalStageIdx}`;
      }

      if (sigmaCfMPa > sigmaLimitMPa) {
        warnings.push(
          `[CRÍTICO | E${globalStageIdx}] Tensão centrífuga estimada (${sigmaCfMPa.toFixed(1)} MPa) excede o limite de ${sigmaLimitMPa.toFixed(1)} MPa (${materialId}, FS=${minSafetyFactor}). Recomenda-se palheta afilada/torcida (reduzir k) ou reduzir RPM.`
        );
      }

      if (l2Stage < minBladeHeightM) {
        warnings.push(
          `[E${globalStageIdx}] Altura estimada da palheta (${(l2Stage * 1000).toFixed(1)} mm) abaixo do mínimo (${(minBladeHeightM * 1000).toFixed(0)} mm).`
        );
      }

      if (l2Stage / dmStage > maxL2OverDm) {
        warnings.push(
          `[E${globalStageIdx}] Esbeltez estimada l2/Dm = ${(l2Stage / dmStage).toFixed(2)} > ${maxL2OverDm.toFixed(2)} (exige perfilamento radial / palheta torcida).`
        );
      }

      const reactVal =
        hasRegulatingFirst && stIdx === 0
          ? 0.05
          : architecture === "reaction"
            ? Number((0.48 + 0.02 * frac).toFixed(2))
            : Number((0.08 + 0.1 * frac).toFixed(2));

      const secDiameterMode: DiameterRefMode =
        input.sectionDiameterModes?.[secIdx] ?? diameterMode;

      if (secDiameterMode === "collar") {
        // Em modo Ø colar, mantemos Dc constante ao longo da seção (referência no 1º estágio)
        const dcRef =
          d_mean_m.length === 0
            ? Math.max(dmStage - l2Stage, 0.05)
            : d_mean_m[0];
        d_mean_m.push(Number(dcRef.toFixed(4)));
      } else {
        d_mean_m.push(Number(dmStage.toFixed(4)));
      }
      reaction.push(reactVal);
      delta_tip_m.push(architecture === "reaction" ? 0.0003 : 0.0004);
    }

    if (sec.outlet.x !== null && sec.outlet.x < 0.88) {
      warnings.push(
        `[Seção ${secIdx + 1}] Título estimado na saída x = ${sec.outlet.x.toFixed(3)} < 0,88 (risco de erosão por umidade).`
      );
    }

    sections_geometry.push({
      d_mean_m,
      reaction,
      delta_tip_m,
      diameter_mode: input.sectionDiameterModes?.[secIdx] ?? diameterMode,
    });
  }

  // 4. Sugestão automática de válvulas (AP e BP)
  let suggestedValves: PreliminaryDesignResult["suggestedValves"];
  let hpValveCount: number | undefined;
  let hpWeightedDpPct: number | undefined;
  let lpValveCount: number | undefined;
  let lpWeightedDpPct: number | undefined;

  if (input.includeValves !== false) {
    const seatType: SeatType = input.valveSeatType ?? "double";
    const cTarget = input.valveTargetVelocityMs ?? 55;
    const maxDpRel = input.valveMaxDpRel ?? 0.04;
    const zetaOpen = input.valveZetaOpen ?? 3.0;

    const HP_VALVE_FRACTIONS: Record<1 | 2 | 3 | 4, number[]> = {
      1: [1.0],
      2: [0.6, 0.4],
      3: [0.42, 0.43, 0.15],
      4: [0.35, 0.35, 0.15, 0.15],
    };

    const rawCountHP = input.valveCountHP ?? (input.m_dot_in_kg_s <= 25 ? 3 : 4);
    const countHP = Math.min(4, Math.max(1, Math.round(rawCountHP))) as 1 | 2 | 3 | 4;
    const fracsHP = HP_VALVE_FRACTIONS[countHP];

    const hpValves: ValveSizingResult[] = fracsHP.map((f, idx) =>
      ValveSizing.size_valve({
        name: `V${idx + 1}`,
        flow_kg_s: input.m_dot_in_kg_s * f,
        P_in_pa: input.P_in_pa,
        T_in_k: input.T_in_k,
        seat_type: seatType,
        c_target_m_s: cTarget,
        max_dp_rel: maxDpRel,
        zeta_open: zetaOpen,
        round_to_mm: 5,
        stroke_margin_factor: 1.15,
      })
    );

    const hpWeightedDpRel = ValveSizing.weighted_full_open_dp_rel({
      valves: hpValves.map((v) => v.recommended_geometry),
      flows_kg_s: hpValves.map((v) => v.target_flow_kg_s),
      P_in_pa: input.P_in_pa,
      T_in_k: input.T_in_k,
    });

    // Bocal de admissão preliminar (V_lim = 55 m/s)
    const stIn = SteamProperties.from_pt(input.P_in_pa, input.T_in_k);
    const pipeAreaReq = (input.m_dot_in_kg_s * stIn.v) / cTarget;
    const pipeDiamMm = Math.ceil((Math.sqrt((4 * pipeAreaReq) / Math.PI) * 1000) / 10) * 10;
    const hpNozzle = ValveSizing.evaluate_pipe_nozzle({
      name: "Bocal Admissão AP",
      inner_diameter_m: Math.max(pipeDiamMm, 50) / 1000,
      flow_kg_s: input.m_dot_in_kg_s,
      P_pa: input.P_in_pa,
      T_k: input.T_in_k,
      velocity_limit_m_s: cTarget,
    });

    hpValveCount = hpValves.length;
    hpWeightedDpPct = Number((hpWeightedDpRel * 100).toFixed(2));

    let lpGroup: SuggestedValveGroup | undefined;
    if (extractions.length > 0) {
      const totalExtFlow = extractions.reduce((acc, e) => acc + e.mass_flow, 0);
      const bpFlowKgS = Math.max(0, input.m_dot_in_kg_s - totalExtFlow);
      if (bpFlowKgS > 0.05) {
        const bpP = extractions[0].pressure;
        const bpT = cycle.sections[0].outlet.T;
        const lpValves: ValveSizingResult[] = [0.5, 0.5].map((f, idx) =>
          ValveSizing.size_valve({
            name: idx === 0 ? "EXT1_A" : "EXT1_B",
            flow_kg_s: bpFlowKgS * f,
            P_in_pa: bpP,
            T_in_k: bpT,
            seat_type: seatType,
            c_target_m_s: cTarget,
            max_dp_rel: maxDpRel,
            zeta_open: zetaOpen,
            round_to_mm: 5,
            stroke_margin_factor: 1.15,
          })
        );
        const lpWeightedDpRel = ValveSizing.weighted_full_open_dp_rel({
          valves: lpValves.map((v) => v.recommended_geometry),
          flows_kg_s: lpValves.map((v) => v.target_flow_kg_s),
          P_in_pa: bpP,
          T_in_k: bpT,
        });

        // Bocal de admissão BP preliminar (V_lim = cTarget)
        const stBpIn = SteamProperties.from_pt(bpP, bpT);
        const bpPipeAreaReq = (bpFlowKgS * stBpIn.v) / cTarget;
        const bpPipeDiamMm =
          Math.ceil((Math.sqrt((4 * bpPipeAreaReq) / Math.PI) * 1000) / 10) * 10;
        const lpNozzle = ValveSizing.evaluate_pipe_nozzle({
          name: "Bocal Admissão BP",
          inner_diameter_m: Math.max(bpPipeDiamMm, 50) / 1000,
          flow_kg_s: bpFlowKgS,
          P_pa: bpP,
          T_k: bpT,
          velocity_limit_m_s: cTarget,
        });

        lpValveCount = lpValves.length;
        lpWeightedDpPct = Number((lpWeightedDpRel * 100).toFixed(2));
        lpGroup = {
          stageType: "LP",
          P_in_pa: bpP,
          T_in_k: bpT,
          totalFlowKgS: bpFlowKgS,
          valves: lpValves,
          weightedDpRel: lpWeightedDpRel,
          pipeNozzle: lpNozzle,
        };
      }
    }

    suggestedValves = {
      hp: {
        stageType: "HP",
        P_in_pa: input.P_in_pa,
        T_in_k: input.T_in_k,
        totalFlowKgS: input.m_dot_in_kg_s,
        valves: hpValves,
        weightedDpRel: hpWeightedDpRel,
        pipeNozzle: hpNozzle,
      },
      ...(lpGroup ? { lp: lpGroup } : {}),
    };
  }

  const stressStatus: SafetyStatus =
    maxEstimatedStressMPa > governingStressLimitMPa
      ? "fail"
      : maxEstimatedStressMPa > governingStressLimitMPa * 0.85
        ? "warning"
        : "ok";

  return {
    sections_geometry,
    ...(suggestedValves ? { suggestedValves } : {}),
    summary: {
      totalStages: globalStageIdx,
      estimatedPowerMW: Number(cycle.total_internal_power_mw.toFixed(2)),
      uOverC0Target,
      maxEstimatedStressMPa: Number(maxEstimatedStressMPa.toFixed(1)),
      stressLimitMPa: Number(governingStressLimitMPa.toFixed(1)),
      criticalStageLabel,
      bladeMaterialId: materialId,
      stressStatus,
      ...(hpValveCount !== undefined ? { hpValveCount, hpWeightedDpPct } : {}),
      ...(lpValveCount !== undefined ? { lpValveCount, lpWeightedDpPct } : {}),
    },
    warnings,
  };
}
