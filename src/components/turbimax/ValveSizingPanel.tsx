"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { SuggestedValveGroup } from "@/lib/turbine";
import { sizeOrEvaluateValves } from "@/services/turbineApi";
import type {
  FullTurbineRequest,
  HpValveInput,
  PersistedValvePanelState,
  ValveSeatType,
  ValveSizingMode,
  ValveSizingRequest,
  ValveSizingResponse,
} from "@/types/turbine";

import { cycleDownstreamBar } from "@/lib/turbine/cycleSync";
import { syncHpAdmission } from "@/lib/turbine/syncHpAdmission";
import { HpFlowNotice, resizeHpValves } from "./HpFlowNotice";
import { AlertIcon, CheckCircleIcon, PlayIcon, PlusIcon, TrashIcon } from "./Icons";

interface Props {
  req: FullTurbineRequest;
  projectName: string;
  title?: string;
  stageType?: "HP" | "LP";
  defaultPinBar?: number;
  defaultTinC?: number;
  defaultFlowTH?: number;
  hasSolverData?: boolean;
  /** Grupo de válvulas sugerido pelo Pré-Projeto Automático (sincroniza geometria e cones) */
  suggestedValveGroup?: SuggestedValveGroup | null;
  /** Estado restaurado de um projeto salvo no SQLite */
  initialState?: PersistedValvePanelState | null;
  onStateChange?: (state: PersistedValvePanelState) => void;
  syncingAdmission?: boolean;
  onSyncAdmission?: (next: FullTurbineRequest) => Promise<void>;
  onHpValvesChange?: (valves: HpValveInput[] | null) => void;
  onSizingResultChange?: (result: ValveSizingResponse | null) => void;
}

type ValveProfile = "auto" | "modelo_1_ap" | "modelo_1_bp" | "modelo_2" | "custom";

interface ValveRowState {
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

interface PresetBundle {
  pInBar: number;
  tInC: number;
  pDownBar: number | null;
  valves: ValveRowState[];
  nozzleEnabled: boolean;
  nozzleName: string;
  nozzleIdMm: number;
  nozzleVelLimit: number;
}

function autoValveProfile(projectName: string, stageType: "HP" | "LP") {
  const lower = projectName.toLowerCase();
  if (lower.includes("modelo 1") || lower.includes("modelo_1")) {
    return stageType === "LP" ? "modelo_1_bp" : "modelo_1_ap";
  }
  if (lower.includes("modelo 2") || lower.includes("modelo_2")) return "modelo_2";
  return "custom";
}

export function defaultHpValves(projectName: string, req: FullTurbineRequest) {
  return buildPreset(autoValveProfile(projectName, "HP"), req).valves;
}

export function suggestedValveRows(suggestedValveGroup: SuggestedValveGroup): ValveRowState[] {
  return suggestedValveGroup.valves.map((v) => {
    const g = v.recommended_geometry;
    const d1Mm = Number((g.d1_m * 1000).toFixed(1));
    const d2Mm = g.d2_m != null ? Number((g.d2_m * 1000).toFixed(1)) : null;
    const strokeMm = Number(((g.stroke_m ?? 0.03) * 1000).toFixed(1));
    const cones = g.cones ?? [];
    // Cones sequenciais proporcionais ao curso quando não vierem explícitos na geometria
    const lCone1 =
      cones[0]?.l_cone_m != null
        ? Number((cones[0].l_cone_m * 1000).toFixed(1))
        : Number(Math.max(2.0, strokeMm * 0.15).toFixed(1));
    const aCone1 = cones[0]?.alpha_cone_deg ?? 20.0;
    const lCone2 =
      cones[1]?.l_cone_m != null
        ? Number((cones[1].l_cone_m * 1000).toFixed(1))
        : Number(Math.max(3.0, strokeMm * 0.25).toFixed(1));
    const aCone2 = cones[1]?.alpha_cone_deg ?? 26.0;
    const lCone3 =
      cones[2]?.l_cone_m != null ? Number((cones[2].l_cone_m * 1000).toFixed(1)) : null;
    const aCone3 = cones[2]?.alpha_cone_deg ?? null;

    return {
      name: v.name,
      seat_type: g.seat_type ?? "double",
      flow_t_h: Number((v.target_flow_kg_s * 3.6).toFixed(2)),
      d1_mm: d1Mm,
      d2_mm: d2Mm,
      d2_minus_d1_mm: d2Mm != null ? Number(Math.max(0, d2Mm - d1Mm).toFixed(1)) : 1,
      d_stem_mm: Number(((g.d_stem_m ?? 0) * 1000).toFixed(1)),
      l_cone1_mm: lCone1,
      alpha_cone1_deg: aCone1,
      l_cone2_mm: lCone2,
      alpha_cone2_deg: aCone2,
      l_cone3_mm: lCone3,
      alpha_cone3_deg: aCone3,
      stroke_mm: strokeMm,
      zeta_open: g.zeta_open ?? 3.0,
      n_nozzles: g.n_nozzles ?? null,
    };
  });
}

function buildPreset(
  profile: Exclude<ValveProfile, "auto">,
  req: FullTurbineRequest
): PresetBundle {
  if (profile === "modelo_2") {
    return {
      pInBar: 42.68,
      tInC: 460.0,
      pDownBar: 22.58,
      valves: [
        { name: "V1", seat_type: "double", flow_t_h: 67.0, d1_mm: 120, d2_mm: 121, d2_minus_d1_mm: 1, d_stem_mm: 0, l_cone1_mm: 6.0, alpha_cone1_deg: 20.0, l_cone2_mm: 9.0, alpha_cone2_deg: 26.0, l_cone3_mm: null, alpha_cone3_deg: null, stroke_mm: 40, zeta_open: 3.0, n_nozzles: 26 },
        { name: "V2", seat_type: "double", flow_t_h: 65.0, d1_mm: 120, d2_mm: 121, d2_minus_d1_mm: 1, d_stem_mm: 0, l_cone1_mm: 6.0, alpha_cone1_deg: 20.0, l_cone2_mm: 9.0, alpha_cone2_deg: 26.0, l_cone3_mm: null, alpha_cone3_deg: null, stroke_mm: 40, zeta_open: 3.0, n_nozzles: 25 },
        { name: "V3", seat_type: "double", flow_t_h: 28.0, d1_mm: 90, d2_mm: 91, d2_minus_d1_mm: 1, d_stem_mm: 0, l_cone1_mm: 4.0, alpha_cone1_deg: 20.0, l_cone2_mm: 7.0, alpha_cone2_deg: 26.0, l_cone3_mm: null, alpha_cone3_deg: null, stroke_mm: 25, zeta_open: 3.0, n_nozzles: 10 },
        { name: "V4", seat_type: "double", flow_t_h: 28.611, d1_mm: 90, d2_mm: 91, d2_minus_d1_mm: 1, d_stem_mm: 0, l_cone1_mm: 4.0, alpha_cone1_deg: 20.0, l_cone2_mm: 7.0, alpha_cone2_deg: 26.0, l_cone3_mm: null, alpha_cone3_deg: null, stroke_mm: 25, zeta_open: 3.0, n_nozzles: 12 },
      ],
      nozzleEnabled: true,
      nozzleName: "Admissão DN12 (600#)",
      nozzleIdMm: 300,
      nozzleVelLimit: 55.0,
    };
  }
  if (profile === "modelo_1_ap") {
    return {
      pInBar: 69.0,
      tInC: 485.0,
      pDownBar: 63.3,
      valves: [
        { name: "V1", seat_type: "double", flow_t_h: 25.0, d1_mm: 60, d2_mm: 61, d2_minus_d1_mm: 1, d_stem_mm: 0, l_cone1_mm: null, alpha_cone1_deg: null, l_cone2_mm: null, alpha_cone2_deg: null, l_cone3_mm: null, alpha_cone3_deg: null, stroke_mm: 22.5, zeta_open: 3.0, n_nozzles: 13 },
        { name: "V2", seat_type: "double", flow_t_h: 27.0, d1_mm: 60, d2_mm: 61, d2_minus_d1_mm: 1, d_stem_mm: 0, l_cone1_mm: null, alpha_cone1_deg: null, l_cone2_mm: null, alpha_cone2_deg: null, l_cone3_mm: null, alpha_cone3_deg: null, stroke_mm: 22.0, zeta_open: 3.0, n_nozzles: 13 },
        { name: "V3", seat_type: "double", flow_t_h: 8.0, d1_mm: 60, d2_mm: 61, d2_minus_d1_mm: 1, d_stem_mm: 0, l_cone1_mm: null, alpha_cone1_deg: null, l_cone2_mm: null, alpha_cone2_deg: null, l_cone3_mm: null, alpha_cone3_deg: null, stroke_mm: 14.0, zeta_open: 3.0, n_nozzles: 7 },
      ],
      nozzleEnabled: false,
      nozzleName: 'Admissão DN6"',
      nozzleIdMm: 150,
      nozzleVelLimit: 55.0,
    };
  }
  if (profile === "modelo_1_bp") {
    return {
      pInBar: 7.0,
      tInC: 207.0,
      pDownBar: null,
      valves: [
        { name: "EXT1_A", seat_type: "double", flow_t_h: 14.0, d1_mm: 130, d2_mm: 131, d2_minus_d1_mm: 1, d_stem_mm: 0, l_cone1_mm: 11.5, alpha_cone1_deg: 17.5, l_cone2_mm: null, alpha_cone2_deg: null, l_cone3_mm: null, alpha_cone3_deg: null, stroke_mm: 47.0, zeta_open: 3.0, n_nozzles: null },
        { name: "EXT1_B", seat_type: "double", flow_t_h: 14.0, d1_mm: 133, d2_mm: 134, d2_minus_d1_mm: 1, d_stem_mm: 0, l_cone1_mm: 11.5, alpha_cone1_deg: 17.5, l_cone2_mm: null, alpha_cone2_deg: null, l_cone3_mm: null, alpha_cone3_deg: null, stroke_mm: 47.0, zeta_open: 3.0, n_nozzles: null },
      ],
      nozzleEnabled: false,
      nozzleName: 'Extração I DN8"',
      nozzleIdMm: 200,
      nozzleVelLimit: 55.0,
    };
  }
  const mTH = Number(((req.m_dot_in_kg_s > 0 ? req.m_dot_in_kg_s : 50) * 3.6).toFixed(2));
  const pIn = req.P_in_pa > 0 ? req.P_in_pa : 42.68e5;
  const tIn = req.T_in_k > 300 ? req.T_in_k : 723.15;
  const pEx = req.P_ex_pa > 0 ? req.P_ex_pa : 2.5e5;
  return {
    pInBar: Number((pIn / 1e5).toFixed(2)),
    tInC: Number((tIn - 273.15).toFixed(1)),
    pDownBar: Number(((pEx + 0.65 * (pIn - pEx)) / 1e5).toFixed(2)),
    valves: [
      { name: "V1", seat_type: "double", flow_t_h: Number((mTH * 0.35).toFixed(2)), d1_mm: 100, d2_mm: 101, d2_minus_d1_mm: 1, d_stem_mm: 0, l_cone1_mm: 7.0, alpha_cone1_deg: 23.0, l_cone2_mm: null, alpha_cone2_deg: null, l_cone3_mm: null, alpha_cone3_deg: null, stroke_mm: 35, zeta_open: 3.0, n_nozzles: 12 },
      { name: "V2", seat_type: "double", flow_t_h: Number((mTH * 0.35).toFixed(2)), d1_mm: 100, d2_mm: 101, d2_minus_d1_mm: 1, d_stem_mm: 0, l_cone1_mm: 7.0, alpha_cone1_deg: 23.0, l_cone2_mm: null, alpha_cone2_deg: null, l_cone3_mm: null, alpha_cone3_deg: null, stroke_mm: 35, zeta_open: 3.0, n_nozzles: 12 },
      { name: "V3", seat_type: "double", flow_t_h: Number((mTH * 0.15).toFixed(2)), d1_mm: 75, d2_mm: 76, d2_minus_d1_mm: 1, d_stem_mm: 0, l_cone1_mm: 7.0, alpha_cone1_deg: 23.0, l_cone2_mm: null, alpha_cone2_deg: null, l_cone3_mm: null, alpha_cone3_deg: null, stroke_mm: 25, zeta_open: 3.0, n_nozzles: 6 },
      { name: "V4", seat_type: "double", flow_t_h: Number((mTH * 0.15).toFixed(2)), d1_mm: 75, d2_mm: 76, d2_minus_d1_mm: 1, d_stem_mm: 0, l_cone1_mm: 7.0, alpha_cone1_deg: 23.0, l_cone2_mm: null, alpha_cone2_deg: null, l_cone3_mm: null, alpha_cone3_deg: null, stroke_mm: 25, zeta_open: 3.0, n_nozzles: 6 },
    ],
    nozzleEnabled: false,
    nozzleName: "Admissão",
    nozzleIdMm: 250,
    nozzleVelLimit: 55.0,
  };
}

function parseOptNum(raw: string): number | null {
  if (raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function ValveSizingPanel({
  req,
  projectName,
  title = "Dimensionamento e Verificação Hidráulica de Válvulas (1–3 Cones)",
  stageType = "HP",
  defaultPinBar,
  defaultTinC,
  defaultFlowTH,
  hasSolverData = true,
  suggestedValveGroup,
  initialState = null,
  onStateChange,
  onSizingResultChange,
  onHpValvesChange,
  syncingAdmission,
  onSyncAdmission,
}: Props) {
  const [profileMode, setProfileMode] = useState<ValveProfile>(
    initialState?.profileMode ?? "auto"
  );
  const [mode, setMode] = useState<ValveSizingMode>(initialState?.mode ?? "evaluate");

  const effectiveProfile = useMemo<Exclude<ValveProfile, "auto">>(() => {
    if (profileMode !== "auto") return profileMode;
    return autoValveProfile(projectName, stageType);
  }, [profileMode, projectName, stageType]);

  const [pInBar, setPInBar] = useState(initialState?.pInBar ?? 0);
  const [tInC, setTInC] = useState(initialState?.tInC ?? 0);
  const [pDownBar, setPDownBar] = useState<number | null>(initialState?.pDownBar ?? null);
  const [cTarget, setCTarget] = useState(initialState?.cTarget ?? 55.0);
  const [cWarn, setCWarn] = useState(initialState?.cAlert ?? 70.0);
  const [maxDpPct, setMaxDpPct] = useState(initialState?.maxDpPct ?? 5.0);
  const [valves, setValves] = useState<ValveRowState[]>(initialState?.valves ?? []);

  const [nozzleEnabled, setNozzleEnabled] = useState(initialState?.nozzleEnabled ?? false);
  const [nozzleName, setNozzleName] = useState(initialState?.nozzleName ?? "Admissão");
  const [nozzleIdMm, setNozzleIdMm] = useState(initialState?.nozzleIdMm ?? 250);
  const [nozzleVelLimit, setNozzleVelLimit] = useState(initialState?.nozzleVelLimit ?? 55.0);

  const [result, setResult] = useState<ValveSizingResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const appliedGroup = useRef<SuggestedValveGroup | null>(null);
  const cycleProfile = effectiveProfile !== "custom" ? effectiveProfile :
    /modelo[ _]1/i.test(projectName) ? "modelo_1_ap" :
    /modelo[ _]2/i.test(projectName) ? "modelo_2" : "custom";
  const cycleDown = cycleDownstreamBar(req, stageType, defaultPinBar ?? 0, cycleProfile);
  const installedTH = valves.reduce((sum, row) => sum + row.flow_t_h, 0);
  const targetDiffers = profileMode === "custom" && defaultFlowTH != null &&
    Math.abs(installedTH - defaultFlowTH) > defaultFlowTH * 0.01;
  const conditionsDiffer = profileMode === "custom" && (
    (defaultPinBar != null && Math.abs(defaultPinBar - pInBar) > 0.00001) ||
    (defaultTinC != null && Math.abs(defaultTinC - tInC) > 0.00001) ||
    (cycleDown != null && cycleDown !== pDownBar)
  );
  function applyCycle() {
    if (defaultPinBar != null) setPInBar(defaultPinBar);
    if (defaultTinC != null) setTInC(defaultTinC);
    if (cycleDown != null) setPDownBar(cycleDown);
  }
  const [lastSync, setLastSync] = useState<FullTurbineRequest | null>(null);
  const revision = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const [pending, setPending] = useState(false);

  // Propaga alterações do painel para persistência no Dashboard
  useEffect(() => {
    onStateChange?.({
      profileMode,
      mode,
      pInBar,
      tInC,
      pDownBar,
      cTarget,
      cAlert: cWarn,
      maxDpPct,
      valves,
      nozzleEnabled,
      nozzleName,
      nozzleIdMm,
      nozzleVelLimit,
    });
  }, [
    onStateChange,
    profileMode,
    mode,
    pInBar,
    tInC,
    pDownBar,
    cTarget,
    cWarn,
    maxDpPct,
    valves,
    nozzleEnabled,
    nozzleName,
    nozzleIdMm,
    nozzleVelLimit,
  ]);

  useEffect(() => {
    // Ao personalizar, preserve as linhas do perfil que deu origem à edição.
    if (profileMode === "custom") return;
    if (effectiveProfile === "custom" && !hasSolverData) {
      setPInBar(0);
      setTInC(0);
      setPDownBar(null);
      setValves([]);
      setNozzleEnabled(false);
      setResult(null);
      setError(null);
      return;
    }
    const bundle = buildPreset(effectiveProfile, req);
    setPInBar(
      defaultPinBar !== undefined && Number.isFinite(defaultPinBar) && defaultPinBar > 0
        ? defaultPinBar
        : bundle.pInBar
    );
    setTInC(
      defaultTinC !== undefined && Number.isFinite(defaultTinC)
        ? defaultTinC
        : bundle.tInC
    );
    setPDownBar(cycleDown ?? bundle.pDownBar);
    if (
      defaultFlowTH !== undefined &&
      Number.isFinite(defaultFlowTH) &&
      defaultFlowTH > 0
    ) {
      const sumPreset = bundle.valves.reduce((acc, v) => acc + v.flow_t_h, 0);
      setValves(
        bundle.valves.map((v) => ({
          ...v,
          flow_t_h:
            sumPreset > 0
              ? Number(((v.flow_t_h / sumPreset) * defaultFlowTH).toFixed(2))
              : Number((defaultFlowTH / bundle.valves.length).toFixed(2)),
        }))
      );
    } else {
      setValves(bundle.valves);
    }
    setNozzleEnabled(bundle.nozzleEnabled);
    setNozzleName(bundle.nozzleName);
    setNozzleIdMm(bundle.nozzleIdMm);
    setNozzleVelLimit(bundle.nozzleVelLimit);
  }, [
    profileMode,
    effectiveProfile,
    hasSolverData,
    req.P_in_pa,
    req.T_in_k,
    req.P_ex_pa,
    req.m_dot_in_kg_s,
    defaultPinBar,
    defaultTinC,
    defaultFlowTH,
    cycleDown,
  ]);

  // Sincroniza válvulas e cones sequenciais quando o Pré-Projeto Automático sugere um grupo AP/BP
  useEffect(() => {
    if (!suggestedValveGroup || !suggestedValveGroup.valves.length || appliedGroup.current === suggestedValveGroup) return;
    appliedGroup.current = suggestedValveGroup;

    setProfileMode("custom");
    setPDownBar(cycleDown);
    setPInBar(Number((suggestedValveGroup.P_in_pa / 1e5).toFixed(2)));
    setTInC(Number((suggestedValveGroup.T_in_k - 273.15).toFixed(1)));

    setValves(suggestedValveRows(suggestedValveGroup));

    if (suggestedValveGroup.pipeNozzle) {
      setNozzleEnabled(true);
      setNozzleName(suggestedValveGroup.pipeNozzle.name);
      setNozzleIdMm(Number(suggestedValveGroup.pipeNozzle.inner_diameter_mm.toFixed(0)));
      setNozzleVelLimit(suggestedValveGroup.pipeNozzle.velocity_limit_m_s);
    }
  }, [suggestedValveGroup, cycleDown]);

  const runCalc = useCallback(async () => {
    if (valves.length === 0) return;
    window.clearTimeout(timer.current);
    const current = ++revision.current;
    setPending(false);
    setLoading(true);
    setError(null);

    const payload: ValveSizingRequest = {
      mode,
      P_in_pa: pInBar * 1e5,
      T_in_k: tInC + 273.15,
      P_downstream_pa: pDownBar !== null && pDownBar > 0 ? pDownBar * 1e5 : null,
      c_target_m_s: cTarget,
      c_warn_m_s: cWarn,
      max_dp_rel: maxDpPct / 100,
      round_to_mm: 5,
      stroke_margin_factor: 1.15,
      valves: valves.map((v, i) => {
        const cones = [
          { l: v.l_cone1_mm, a: v.alpha_cone1_deg },
          { l: v.l_cone2_mm, a: v.alpha_cone2_deg },
          { l: v.l_cone3_mm, a: v.alpha_cone3_deg },
        ]
          .filter(
            (c): c is { l: number; a: number } =>
              c.l !== null && c.l > 0 && c.a !== null && c.a > 0 && c.a < 90
          )
          .map((c) => ({ l_cone_m: c.l / 1000, alpha_cone_deg: c.a }));

        return {
          name: v.name.trim() || "V" + (i + 1),
          flow_kg_s: v.flow_t_h / 3.6,
          seat_type: v.seat_type,
          d1_m: mode === "evaluate" ? v.d1_mm / 1000 : null,
          d2_m:
            mode === "evaluate" && v.seat_type === "double" && v.d2_mm !== null
              ? v.d2_mm / 1000
              : null,
          d2_minus_d1_mm: v.d2_minus_d1_mm,
          d_stem_m: v.d_stem_mm / 1000,
          l_cone_m: null,
          alpha_cone_deg: null,
          cones: cones.length > 0 ? cones : null,
          stroke_m: mode === "evaluate" && v.stroke_mm !== null ? v.stroke_mm / 1000 : null,
          zeta_open: v.zeta_open,
          n_nozzles: v.n_nozzles,
        };
      }),
      pipe_nozzle: nozzleEnabled
        ? {
            name: nozzleName || "Bocal",
            inner_diameter_m: nozzleIdMm / 1000,
            velocity_limit_m_s: nozzleVelLimit,
          }
        : null,
    };

    try {
      const res = await sizeOrEvaluateValves(payload);
      if (current !== revision.current) return;
      setResult(res);
      onSizingResultChange?.(res);
    } catch (e) {
      if (current !== revision.current) return;
      setError(e instanceof Error ? e.message : "Erro ao calcular válvulas.");
      setResult(null);
      onSizingResultChange?.(null);
    } finally {
      if (current === revision.current) setLoading(false);
    }
  }, [
    mode,
    pInBar,
    tInC,
    pDownBar,
    cTarget,
    cWarn,
    maxDpPct,
    valves,
    nozzleEnabled,
    nozzleName,
    nozzleIdMm,
    nozzleVelLimit,
  ]);

  useEffect(() => {
    setLoading(false);
    setResult(null);
    onSizingResultChange?.(null);
    setPending(valves.length > 0);
    setError(null);
    if (!valves.length) return;
    timer.current = window.setTimeout(() => void runCalc(), 250);
    return () => {
      revision.current++;
      window.clearTimeout(timer.current);
    };
  }, [runCalc, valves.length]);

  const hpRows = useMemo(() => valves.map((v, i) => ({
    name: v.name.trim() || "V" + (i + 1),
    max_flow_kg_s: v.flow_t_h / 3.6,
    n_nozzles: v.n_nozzles ?? undefined,
    dp_rel: result?.results[i]?.evaluation.dp_rel,
  })), [valves, result]);

  useEffect(() => {
    if (stageType === "HP") onHpValvesChange?.(profileMode === "custom" ? hpRows : null);
  }, [stageType, profileMode, hpRows, onHpValvesChange]);

  const preview = useMemo(() => {
    if (stageType !== "HP" || !hpRows.length || !onSyncAdmission) return null;
    try {
      return syncHpAdmission(req, hpRows);
    } catch (err) {
      return err instanceof Error ? err.message : "Revise os dados de E1.";
    }
  }, [stageType, req, hpRows, onSyncAdmission]);

  function updateValve<K extends keyof ValveRowState>(
    idx: number,
    field: K,
    value: ValveRowState[K]
  ) {
    setProfileMode("custom");
    setValves((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  }

  function addValve(flowTH = 15) {
    setProfileMode("custom");
    let next = valves.length + 1;
    while (valves.some(v => v.name === "V" + next)) next++;
    setValves((prev) => [
      ...prev,
      {
        name: "V" + next,
        seat_type: "double",
        flow_t_h: flowTH,
        d1_mm: 90,
        d2_mm: 91,
        d2_minus_d1_mm: 1,
        d_stem_mm: 0,
        l_cone1_mm: 7.0,
        alpha_cone1_deg: 23.0,
        l_cone2_mm: null,
        alpha_cone2_deg: null,
        l_cone3_mm: null,
        alpha_cone3_deg: null,
        stroke_mm: 30,
        zeta_open: 3.0,
        n_nozzles: null,
      },
    ]);
  }

  function removeValve(idx: number) {
    setProfileMode("custom");
    setValves((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  }

  function applySizedToEvaluate() {
    if (!result || result.mode !== "size") return;
    setProfileMode("custom");
    setValves((prev) =>
      prev.map((row, i) => {
        const sz = result.results[i]?.sizing;
        if (!sz) return row;
        return {
          ...row,
          d1_mm: sz.d1_mm,
          d2_mm: sz.d2_mm,
          stroke_mm: sz.recommended_stroke_mm,
        };
      })
    );
    setMode("evaluate");
  }

  const inputCls =
    "bg-surface-2 border border-border rounded-xs px-1 py-0.5 text-right tabular-nums text-foreground";

  return (
    <div className="bg-surface border border-border rounded-[3px] overflow-hidden">
      <div className="px-3 py-2 bg-surface-2 border-b border-border flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-foreground">
            {title}
          </h3>
          <span
            className={`px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded-xs border ${
              stageType === "HP"
                ? "border-[#f59e0b]/50 text-[#b45309] dark:text-[#fbbf24] bg-[#fef3c7] dark:bg-[#451a03]/50"
                : "border-[#0284c7]/50 text-[#0369a1] dark:text-[#38bdf8] bg-[#e0f2fe] dark:bg-[#082f49]/50"
            }`}
          >
            {stageType === "HP" ? "AP" : "BP"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <select
            value={profileMode}
            onChange={(e) => setProfileMode(e.target.value as ValveProfile)}
            className="bg-surface-2 border border-border rounded-[3px] px-2 py-0.5"
          >
            <option value="auto">Perfil: Auto ({effectiveProfile})</option>
            <option value="modelo_1_ap">Modelo 1 (AP)</option>
            <option value="modelo_1_bp">Modelo 1 (Extração BP)</option>
            <option value="modelo_2">Modelo 2 (V1–V4)</option>
            <option value="custom">Personalizado</option>
          </select>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as ValveSizingMode)}
            className="bg-surface-2 border border-border rounded-[3px] px-2 py-0.5"
          >
            <option value="evaluate">Verificar Existentes</option>
            <option value="size">Dimensionar do Zero</option>
          </select>
          {targetDiffers && <span className="text-neutral">Meta do ciclo: {defaultFlowTH.toLocaleString("pt-BR", {minimumFractionDigits:2})} t/h</span>}
          {conditionsDiffer && (
            <button type="button" onClick={applyCycle}
              title="Atualiza as pressões e a temperatura sem alterar hastes ou vazões"
              className="cursor-pointer rounded-xs border border-border px-2 py-1 text-primary">
              Atualizar condições do ciclo
            </button>
          )}
          <button
            onClick={() => void runCalc()}
            disabled={!valves.length || (loading && !pending)}
            className="inline-flex items-center gap-1 bg-primary-solid hover:bg-primary-strong disabled:opacity-50 text-white font-semibold px-2.5 py-1 rounded-[3px] cursor-pointer"
          >
            <PlayIcon className="w-3 h-3" />
            {pending && profileMode === "custom" ? "Recalcular • pendente" : loading ? "Calculando..." : "Recalcular"}
          </button>
        </div>
      </div>

      <div className="p-3 space-y-3">
        {/* Parâmetros de Entrada & Critérios */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] bg-surface-2 border border-border rounded-xs px-2.5 py-1.5">
          <label className="flex items-center gap-1">
            <span>P₀ (bar):</span>
            <input type="number" step={0.5} value={pInBar} onChange={(e) => { setProfileMode("custom"); setPInBar(Number(e.target.value)); }} className={`w-16 ${inputCls}`} />
          </label>
          <label className="flex items-center gap-1">
            <span>T₀ (°C):</span>
            <input type="number" step={1} value={tInC} onChange={(e) => { setProfileMode("custom"); setTInC(Number(e.target.value)); }} className={`w-16 ${inputCls}`} />
          </label>
          <label className="flex items-center gap-1">
            <span title="Pressão de câmara do projeto ou estimativa do ciclo">P_jus (bar):</span>
            <input
              type="number"
              step={0.5}
              value={pDownBar ?? ""}
              placeholder="—"
              onChange={(e) => { setProfileMode("custom"); setPDownBar(parseOptNum(e.target.value)); }}
              className={`w-16 ${inputCls}`}
            />
          </label>
          <label className="flex items-center gap-1">
            <span>c_alvo (m/s):</span>
            <input type="number" value={cTarget} onChange={(e) => setCTarget(Number(e.target.value))} className={`w-14 ${inputCls}`} />
          </label>
          <label className="flex items-center gap-1">
            <span>c_alerta:</span>
            <input type="number" value={cWarn} onChange={(e) => setCWarn(Number(e.target.value))} className={`w-14 ${inputCls}`} />
          </label>
          <label className="flex items-center gap-1">
            <span>ΔP/P₀ máx (%):</span>
            <input type="number" step={0.5} value={maxDpPct} onChange={(e) => setMaxDpPct(Number(e.target.value))} className={`w-14 ${inputCls}`} />
          </label>
        </div>

        {/* Tabela: Geometria e Vazões de Entrada */}
        <div className="border border-border rounded-xs overflow-hidden">
          <div className="px-2.5 py-1.5 bg-surface-2 border-b border-border flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-foreground">
              Geometria e Vazões de Entrada
            </span>
            <button
              type="button"
              onClick={() => addValve()}
              className="inline-flex items-center gap-1 text-[10px] font-semibold bg-surface-2 border border-border text-primary px-2 py-0.5 rounded-xs cursor-pointer"
            >
              <PlusIcon className="w-3 h-3" /> Válvula
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] tabular-nums">
              <thead className="bg-[#f8f9fa] dark:bg-[#222830] border-b border-border text-neutral">
                <tr>
                  <th className="py-1 px-1.5 text-left">Válvula</th>
                  <th className="py-1 px-1.5 text-left">Sede</th>
                  <th className="py-1 px-1.5 text-right">Vazão (t/h)</th>
                  <th className="py-1 px-1.5 text-right">d₁ (mm)</th>
                  <th className="py-1 px-1.5 text-right">d₂ (mm)</th>
                  <th className="py-1 px-1.5 text-right">Curso (mm)</th>
                  <th className="py-1 px-1.5 text-right">Comp. C1 (mm)</th>
                  <th className="py-1 px-1.5 text-right">Âng. C1 (°)</th>
                  <th className="py-1 px-1.5 text-right">Comp. C2 (mm)</th>
                  <th className="py-1 px-1.5 text-right">Âng. C2 (°)</th>
                  <th className="py-1 px-1.5 text-right">Comp. C3 (mm)</th>
                  <th className="py-1 px-1.5 text-right">Âng. C3 (°)</th>
                  <th className="py-1 px-1.5 text-right">ζ_open</th>
                  <th className="py-1 px-1.5 text-right">Boc.</th>
                  <th className="py-1 px-1" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {valves.map((v, idx) => (
                  <tr key={idx}>
                    <td className="py-1 px-1.5">
                      <input
                        value={v.name}
                        onChange={(e) => updateValve(idx, "name", e.target.value)}
                        className="w-16 bg-surface-2 border border-border rounded-xs px-1 py-0.5"
                      />
                    </td>
                    <td className="py-1 px-1.5">
                      <select
                        value={v.seat_type}
                        onChange={(e) => updateValve(idx, "seat_type", e.target.value as ValveSeatType)}
                        className="bg-surface-2 border border-border rounded-xs px-1 py-0.5"
                      >
                        <option value="double">Dupla</option>
                        <option value="single">Simples</option>
                      </select>
                    </td>
                    <td className="py-1 px-1.5 text-right">
                      <input type="number" step={0.01} value={v.flow_t_h} onChange={(e) => updateValve(idx, "flow_t_h", Number(e.target.value))} className={`w-16 ${inputCls}`} />
                    </td>
                    <td className="py-1 px-1.5 text-right">
                      <input type="number" value={v.d1_mm} disabled={mode === "size"} onChange={(e) => updateValve(idx, "d1_mm", Number(e.target.value))} className={`w-14 ${inputCls} disabled:opacity-40`} />
                    </td>
                    <td className="py-1 px-1.5 text-right">
                      <input type="number" value={v.d2_mm ?? ""} disabled={mode === "size" || v.seat_type === "single"} onChange={(e) => updateValve(idx, "d2_mm", parseOptNum(e.target.value))} className={`w-14 ${inputCls} disabled:opacity-40`} />
                    </td>
                    <td className="py-1 px-1.5 text-right">
                      <input type="number" step={0.5} value={v.stroke_mm ?? ""} disabled={mode === "size"} onChange={(e) => updateValve(idx, "stroke_mm", parseOptNum(e.target.value))} className={`w-14 ${inputCls} disabled:opacity-40`} />
                    </td>
                    <td className="py-1 px-1.5 text-right">
                      <input type="number" step={0.5} value={v.l_cone1_mm ?? ""} placeholder="—" onChange={(e) => updateValve(idx, "l_cone1_mm", parseOptNum(e.target.value))} className={`w-14 ${inputCls}`} />
                    </td>
                    <td className="py-1 px-1.5 text-right">
                      <input type="number" step={0.5} value={v.alpha_cone1_deg ?? ""} placeholder="—" onChange={(e) => updateValve(idx, "alpha_cone1_deg", parseOptNum(e.target.value))} className={`w-14 ${inputCls}`} />
                    </td>
                    <td className="py-1 px-1.5 text-right">
                      <input type="number" step={0.5} value={v.l_cone2_mm ?? ""} placeholder="—" onChange={(e) => updateValve(idx, "l_cone2_mm", parseOptNum(e.target.value))} className={`w-14 ${inputCls}`} />
                    </td>
                    <td className="py-1 px-1.5 text-right">
                      <input type="number" step={0.5} value={v.alpha_cone2_deg ?? ""} placeholder="—" onChange={(e) => updateValve(idx, "alpha_cone2_deg", parseOptNum(e.target.value))} className={`w-14 ${inputCls}`} />
                    </td>
                    <td className="py-1 px-1.5 text-right">
                      <input type="number" step={0.5} value={v.l_cone3_mm ?? ""} placeholder="—" onChange={(e) => updateValve(idx, "l_cone3_mm", parseOptNum(e.target.value))} className={`w-14 ${inputCls}`} />
                    </td>
                    <td className="py-1 px-1.5 text-right">
                      <input type="number" step={0.5} value={v.alpha_cone3_deg ?? ""} placeholder="—" onChange={(e) => updateValve(idx, "alpha_cone3_deg", parseOptNum(e.target.value))} className={`w-14 ${inputCls}`} />
                    </td>
                    <td className="py-1 px-1.5 text-right">
                      <input type="number" step={0.1} value={v.zeta_open} onChange={(e) => updateValve(idx, "zeta_open", Number(e.target.value))} className={`w-12 ${inputCls}`} />
                    </td>
                    <td className="py-1 px-1.5 text-right">
                      <input type="number" step={1} value={v.n_nozzles ?? ""} placeholder="—" onChange={(e) => updateValve(idx, "n_nozzles", parseOptNum(e.target.value))} className={`w-12 ${inputCls}`} />
                    </td>
                    <td className="py-1 px-1 text-center">
                      {valves.length > 1 && (
                        <button type="button" onClick={() => removeValve(idx)} className="text-gray-400 hover:text-red-500 cursor-pointer">
                          <TrashIcon className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <HpFlowNotice
              stageType={stageType}
              rows={valves}
              targetTH={defaultFlowTH}
              onAdd={addValve}
              onResize={(target) => {
                setProfileMode("custom");
                setMode("size");
                setValves(prev => resizeHpValves(prev, target));
              }}
            />
          {typeof preview === "string" ? (
            <p role="status" className="border-t border-border p-2 text-xs text-amber-700 dark:text-amber-300">{preview}</p>
          ) : preview && onSyncAdmission && (preview.changed || lastSync === req) && (
            <div role="status" className="flex flex-wrap items-center gap-2 border-t border-border bg-surface-2 px-3 py-2 text-[11px]">
              {preview.changed ? (
                <>
                  <span>Admissão de E1 divergente. Proposta{preview.fallback ? " proporcional" : ""}: {preview.counts.join(" / ")} bocais, Z₁ = {preview.z1}.</span>
                  <button type="button" disabled={syncingAdmission}
                    className="cursor-pointer rounded-xs border border-border bg-surface px-2 py-1 font-semibold text-primary disabled:opacity-50"
                    onClick={() => {
                      setProfileMode("custom");
                      setLastSync(preview.request);
                      void onSyncAdmission(preview.request);
                    }}>
                    Sincronizar admissão de E1
                  </button>
                </>
              ) : (
                <span>E1 atualizado: {preview.counts.length} segmentos ({preview.counts.join(" / ")}), Z₁ = {preview.z1}</span>
              )}
            </div>
          )}
        </div>

        {/* Bocal de Admissão */}
        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          <label className="inline-flex items-center gap-1.5 font-medium">
            <input type="checkbox" checked={nozzleEnabled} onChange={(e) => { setProfileMode("custom"); setNozzleEnabled(e.target.checked); }} />
            Verificar Bocal de Admissão
          </label>
          {nozzleEnabled && (
            <>
              <input value={nozzleName} onChange={(e) => { setProfileMode("custom"); setNozzleName(e.target.value); }} className="w-40 bg-surface-2 border border-border rounded-xs px-1.5 py-0.5" />
              <label className="flex items-center gap-1">
                <span>DI (mm):</span>
                <input type="number" value={nozzleIdMm} onChange={(e) => { setProfileMode("custom"); setNozzleIdMm(Number(e.target.value)); }} className={`w-16 ${inputCls}`} />
              </label>
              <label className="flex items-center gap-1">
                <span>Limite (m/s):</span>
                <input type="number" value={nozzleVelLimit} onChange={(e) => { setProfileMode("custom"); setNozzleVelLimit(Number(e.target.value)); }} className={`w-14 ${inputCls}`} />
              </label>
            </>
          )}
        </div>

        {error && (
          <div className="bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-red-800 dark:text-red-200 px-3 py-1.5 rounded-[3px] text-xs">
            {error}
          </div>
        )}

        {/* Resultados */}
        {result && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums bg-surface-2 px-3 py-1.5 rounded-xs">
              <div className="flex flex-wrap gap-4">
                <span>
                  Vazão total: <strong>{(result.total_flow_kg_s * 3.6).toFixed(2)} t/h</strong>
                </span>
                <span>
                  ΔP/P₀ ponderado: <strong>{(result.weighted_dp_rel * 100).toFixed(2)}%</strong>
                </span>
                <span>
                  Vel. máx.: <strong>{result.max_velocity_m_s.toFixed(1)} m/s ({result.max_velocity_valve})</strong>
                </span>
                {result.pipe_nozzle && (
                  <span className={result.pipe_nozzle.exceeds_limit ? "text-red-600 font-semibold" : "text-emerald-700 dark:text-emerald-400"}>
                    Bocal {result.pipe_nozzle.name}: {result.pipe_nozzle.velocity_m_s.toFixed(1)} m/s
                  </span>
                )}
              </div>
              {result.mode === "size" && (
                <button
                  type="button"
                  onClick={applySizedToEvaluate}
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-emerald-700 text-white rounded-xs cursor-pointer"
                >
                  <CheckCircleIcon className="w-3 h-3" /> Aplicar Dimensionamento
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-[11px] tabular-nums">
                <thead className="bg-[#f8f9fa] dark:bg-[#222830] border-b border-border">
                  <tr>
                    <th className="py-1 px-2 text-left">Válvula</th>
                    <th className="py-1 px-2 text-right">d₁ / d₂ (mm)</th>
                    <th className="py-1 px-2 text-center">Trecho</th>
                    <th className="py-1 px-2 text-right">Curso mín. (mm)</th>
                    <th className="py-1 px-2 text-right">Vel. (m/s)</th>
                    <th className="py-1 px-2 text-right">Mach</th>
                    <th className="py-1 px-2 text-right">ΔP (bar)</th>
                    <th className="py-1 px-2 text-right">ΔP/P₀ (%)</th>
                    <th className="py-1 px-2 text-right">Força (kN)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {result.results.map(({ evaluation: ev, sizing: sz }, idx) => (
                    <tr key={ev.name}>
                      <td className="py-1 px-2 font-semibold">{ev.name}</td>
                      <td className="py-1 px-2 text-right">
                        {sz
                          ? `${sz.d1_mm.toFixed(0)} / ${sz.d2_mm?.toFixed(0) ?? "—"}`
                          : `${valves[idx]?.d1_mm ?? "—"} / ${valves[idx]?.d2_mm ?? "—"}`}
                      </td>
                      <td className="py-1 px-2 text-center">
                        {ev.active_cone_index ? `Cone ${ev.active_cone_index}` : "Cil."}
                      </td>
                      <td className="py-1 px-2 text-right">{ev.min_full_open_lift_mm.toFixed(1)}</td>
                      <td className="py-1 px-2 text-right">{ev.velocity_m_s.toFixed(1)}</td>
                      <td className="py-1 px-2 text-right">{ev.mach_number.toFixed(3)}</td>
                      <td className="py-1 px-2 text-right">{ev.dp_bar.toFixed(3)}</td>
                      <td className="py-1 px-2 text-right">{(ev.dp_rel * 100).toFixed(2)}%</td>
                      <td className="py-1 px-2 text-right">{(ev.unbalanced_force_n / 1e3).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {result.alerts.length > 0 && (
              <div className="bg-[#fffbeb] dark:bg-[#451a03]/40 border border-[#f59e0b] border-l-4 rounded-xs p-2.5 text-[11px] text-[#78350f] dark:text-[#fde68a] space-y-0.5">
                <div className="flex items-center gap-1 font-bold text-[#92400e] dark:text-[#fcd34d]">
                  <AlertIcon className="w-3.5 h-3.5 text-[#d97706] dark:text-[#fbbf24]" /> Alertas (
                  {result.alerts.length})
                </div>
                {result.alerts.map((a, i) => (
                  <div key={i}>• {a}</div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
