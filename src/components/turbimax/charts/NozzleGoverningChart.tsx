"use client";

import { useEffect, useMemo, useState } from "react";

import { solveNozzleGoverning } from "@/services/turbineApi";
import type {
  FullTurbineRequest,
  HpValveInput,
  NozzleGoverningPoint,
  NozzleGoverningRequest,
} from "@/types/turbine";

interface Props {
  req: FullTurbineRequest;
  projectName: string;
  hasSolverData?: boolean;
  hpValves?: HpValveInput[] | null;
  defaultValveDpRelFullOpen?: number | null;
}

type MachineProfile = "auto" | "modelo_1" | "modelo_2" | "custom";

function buildModelo2Base(): Omit<NozzleGoverningRequest, "flow_points_kg_s"> {
  return {
    P_in_design_pa: 42.68e5,
    T_in_design_k: 450.0 + 273.15,
    P_chamber_design_pa: 22.58e5,
    P_ex_design_pa: 2.5e5,
    m_dot_design_kg_s: 188.611 / 3.6,
    valves: [
      { name: "V1", max_flow_kg_s: 67.0 / 3.6, n_nozzles: 26 },
      { name: "V2", max_flow_kg_s: 65.0 / 3.6, n_nozzles: 25 },
      { name: "V3", max_flow_kg_s: 28.0 / 3.6, n_nozzles: 10 },
      { name: "V4", max_flow_kg_s: 28.611 / 3.6, n_nozzles: 12 },
    ],
    d_mean_reg_m: 0.6725,
    rpm: 6000,
    eta_reg_design: 0.73,
    eta_downstream_design: 0.865,
    power_train: {
      bearing_loss_kw: 109.0,
      auxiliary_loss_kw: 0.0,
      gearbox_efficiency: 0.987511888,
      generator_efficiency: 0.957,
      safety_margin_pct: 2.05,
      shaft_limit_kw: 48114.0,
    },
  };
}

function buildModelo1Base(): Omit<NozzleGoverningRequest, "flow_points_kg_s"> {
  return {
    P_in_design_pa: 69.0e5,
    T_in_design_k: 485.0 + 273.15,
    P_chamber_design_pa: 63.3e5,
    P_ex_design_pa: 0.072e5,
    m_dot_design_kg_s: 60.0 / 3.6,
    valves: [
      { name: "V1", max_flow_kg_s: 25.0 / 3.6, n_nozzles: 13 },
      { name: "V2", max_flow_kg_s: 27.0 / 3.6, n_nozzles: 13 },
      { name: "V3", max_flow_kg_s: 8.0 / 3.6, n_nozzles: 7 },
    ],
    d_mean_reg_m: 0.402,
    rpm: 10880,
    eta_reg_design: 0.7,
    eta_downstream_design: 0.84,
    power_train: {
      bearing_loss_kw: 80.0,
      auxiliary_loss_kw: 19.0,
      gearbox_efficiency: 0.98389,
      generator_efficiency: 0.97,
      safety_margin_pct: 0.0,
      shaft_limit_kw: 14516.0,
    },
  };
}

function buildCustomBase(req: FullTurbineRequest): Omit<NozzleGoverningRequest, "flow_points_kg_s"> {
  const m = req.m_dot_in_kg_s > 0 ? req.m_dot_in_kg_s : 50;
  const pIn = req.P_in_pa > 0 ? req.P_in_pa : 42.68e5;
  const tIn = req.T_in_k > 300 ? req.T_in_k : 723.15;
  const pEx = req.P_ex_pa > 0 ? req.P_ex_pa : 2.5e5;
  const dReg = req.sections_geometry[0]?.d_mean_m[0] || 0.75;
  return {
    P_in_design_pa: pIn,
    T_in_design_k: tIn,
    P_chamber_design_pa: pEx + 0.65 * (pIn - pEx),
    P_ex_design_pa: pEx,
    m_dot_design_kg_s: m,
    valves: [
      { name: "V1", max_flow_kg_s: m * 0.35, n_nozzles: 12 },
      { name: "V2", max_flow_kg_s: m * 0.35, n_nozzles: 12 },
      { name: "V3", max_flow_kg_s: m * 0.15, n_nozzles: 6 },
      { name: "V4", max_flow_kg_s: m * 0.15, n_nozzles: 6 },
    ],
    d_mean_reg_m: dReg,
    rpm: req.rpm > 0 ? req.rpm : 6000,
    eta_reg_design: 0.72,
    eta_downstream_design: 0.855,
    power_train: req.power_train ?? null,
  };
}

const VALVE_COLORS = ["#0f4c81", "#047857", "#b45309", "#6d28d9", "#b91c1c"];
const STATUS_LABEL: Record<string, string> = {
  open: "Aberta",
  throttling: "Estrangulando",
  closed: "Fechada",
};

export function NozzleGoverningChart({
  req,
  projectName,
  hasSolverData = true,
  hpValves = null,
  defaultValveDpRelFullOpen = null,
}: Props) {
  const [profileMode, setProfileMode] = useState<MachineProfile>("auto");
  const [tOpC, setTOpC] = useState<number>(0);
  const [pOpBar, setPOpBar] = useState<number>(0);
  const [pExOpBar, setPExOpBar] = useState<number>(0);
  const [points, setPoints] = useState<NozzleGoverningPoint[]>([]);
  const [cursorIdx, setCursorIdx] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (hpValves) setProfileMode("custom");
    else setProfileMode((mode) => mode === "custom" ? "auto" : mode);
  }, [hpValves]);

  const effectiveProfile = useMemo(() => {
    if (profileMode !== "auto") return profileMode;
    const lower = projectName.toLowerCase();
    if (lower.includes("modelo 1") || lower.includes("modelo_1")) return "modelo_1";
    if (lower.includes("modelo 2") || lower.includes("modelo_2")) return "modelo_2";
    return "custom";
  }, [profileMode, projectName]);

  const isEmptyCustom = effectiveProfile === "custom" && !hasSolverData && !hpValves?.length;

  const design = useMemo(() => {
    if (effectiveProfile === "modelo_1") return buildModelo1Base();
    if (effectiveProfile === "modelo_2") return buildModelo2Base();
    if (isEmptyCustom) return null;
    return buildCustomBase(req);
  }, [effectiveProfile, req, isEmptyCustom]);

  const synced = effectiveProfile === "custom" ? hpValves : null;
  const baseConfig = useMemo(() => {
    if (!design || !synced) return design;
    const valves = synced.map(({ name, max_flow_kg_s, n_nozzles }) => ({
      name, max_flow_kg_s, n_nozzles,
    }));
    return {
      ...design,
      valves,
      m_dot_design_kg_s: valves.reduce((sum, v) => sum + v.max_flow_kg_s, 0),
    };
  }, [design, synced]);

  // Não associe segmentos órfãos a outra válvula após uma remoção.
  const segments = req.injector_segments;
  const incompatibleSegments = useMemo(() => {
    if (!synced || !segments?.length) return false;
    const names = new Set(synced.map(v => v.name));
    const assigned = new Set(segments.map((seg, i) => seg.valve_label || synced[i]?.name));
    return assigned.size !== names.size || [...assigned].some(name => !names.has(name));
  }, [synced, segments]);

  useEffect(() => {
    const baseConfig = design;
    if (!baseConfig) {
      setTOpC(0);
      setPOpBar(0);
      setPExOpBar(0);
      setPoints([]);
      setError(null);
      return;
    }
    setTOpC(Number((baseConfig.T_in_design_k - 273.15).toFixed(1)));
    setPOpBar(Number((baseConfig.P_in_design_pa / 1e5).toFixed(2)));
    setPExOpBar(Number((baseConfig.P_ex_design_pa / 1e5).toFixed(3)));
  }, [design]);

  useEffect(() => {
    setPoints([]);
    setError(null);
    if (synced && (synced.some(v => !Number.isFinite(v.max_flow_kg_s) || v.max_flow_kg_s <= 0)
      || new Set(synced.map(v => v.name)).size !== synced.length)) {
      setError("Informe vazões positivas e nomes distintos para as válvulas AP.");
      setLoading(false);
      return;
    }
    if (!baseConfig || pOpBar <= 0 || baseConfig.m_dot_design_kg_s <= 0) {
      setPoints([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);

    const nPts = 28;
    const minFlow = baseConfig.m_dot_design_kg_s * 0.15;
    const maxFlow = baseConfig.m_dot_design_kg_s * 1.02;
    const flowPoints = Array.from({ length: nPts }, (_, i) =>
      Number((minFlow + ((maxFlow - minFlow) * i) / (nPts - 1)).toFixed(4))
    );

    const payload: NozzleGoverningRequest = {
      ...baseConfig,
      injector_segments: incompatibleSegments ? undefined : segments,
      e_partial_first_stage: req.e_partial_first_stage,
      ...(defaultValveDpRelFullOpen != null && defaultValveDpRelFullOpen > 0
        ? { valve_dp_rel_full_open: defaultValveDpRelFullOpen }
        : {}),
      flow_points_kg_s: flowPoints,
      P_in_op_pa: pOpBar * 1e5,
      T_in_op_k: tOpC + 273.15,
      P_ex_op_pa: pExOpBar * 1e5,
    };

    const timer = window.setTimeout(() => {
      solveNozzleGoverning(payload)
        .then((res) => {
          if (!cancelled) {
            setPoints(res);
            setCursorIdx(Math.max(res.length - 2, 0));
            setError(null);
          }
        })
        .catch((e) => {
          if (!cancelled) {
            setError(e instanceof Error ? e.message : "Erro ao simular válvulas.");
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, synced ? 100 : 0);

    return () => {
      window.clearTimeout(timer);
      cancelled = true;
    };
  }, [synced, baseConfig, pOpBar, tOpC, pExOpBar, defaultValveDpRelFullOpen, incompatibleSegments, segments, req.e_partial_first_stage]);

  const cumulativeBreakpoints = useMemo(() => {
    if (!baseConfig) return [];
    let acc = 0;
    return baseConfig.valves.map((v) => {
      acc += v.max_flow_kg_s * 3.6;
      return { name: v.name, flowTH: acc };
    });
  }, [baseConfig]);

  const selectedPt = points[Math.min(cursorIdx, Math.max(points.length - 1, 0))] ?? null;

  // Dimensões SVG
  const W = 560;
  const H = 220;
  const padL = 48;
  const padR = 46;
  const padT = 22;
  const padB = 30;

  const minFlow = points.length > 0 ? points[0].flow_t_h : 0;
  const maxFlow = points.length > 0 ? points[points.length - 1].flow_t_h : 100;
  const maxPow = Math.max(...points.map((p) => p.power_internal_kw / 1000), 1) * 1.12;
  const maxPch = Math.max(...points.map((p) => p.P_chamber_bar), 1) * 1.12;
  const maxFlowStack = Math.max(maxFlow, 1) * 1.08;

  const mapX = (f: number) =>
    padL + ((f - minFlow) / Math.max(maxFlow - minFlow, 1)) * (W - padL - padR);
  const mapYPow = (mw: number) => H - padB - (mw / maxPow) * (H - padT - padB);
  const mapYPch = (bar: number) => H - padB - (bar / maxPch) * (H - padT - padB);
  const mapYFlow = (f: number) => H - padB - (f / maxFlowStack) * (H - padT - padB);

  const powIntPath = points
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"} ${mapX(p.flow_t_h).toFixed(1)} ${mapYPow(p.power_internal_kw / 1000).toFixed(1)}`
    )
    .join(" ");
  const powTermPath = points
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"} ${mapX(p.flow_t_h).toFixed(1)} ${mapYPow(p.power_terminals_kw / 1000).toFixed(1)}`
    )
    .join(" ");
  const pchPath = points
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"} ${mapX(p.flow_t_h).toFixed(1)} ${mapYPch(p.P_chamber_bar).toFixed(1)}`
    )
    .join(" ");

  // Áreas empilhadas de Vazão por Válvula (t/h)
  const stackedAreas = useMemo(() => {
    if (!baseConfig || points.length === 0) return [];
    const cumPrev = points.map(() => 0);
    return baseConfig.valves.map((v, vIdx) => {
      const cumNext = points.map((p, i) => {
        const vf = (p.valves_state.find((vs) => vs.name === v.name)?.flow_kg_s ?? 0) * 3.6;
        return cumPrev[i] + vf;
      });
      const topPts = points
        .map((p, i) => `${mapX(p.flow_t_h).toFixed(1)},${mapYFlow(cumNext[i]).toFixed(1)}`)
        .join(" ");
      const botPts = [...points]
        .reverse()
        .map(
          (p, revI) =>
            `${mapX(p.flow_t_h).toFixed(1)},${mapYFlow(cumPrev[points.length - 1 - revI]).toFixed(1)}`
        )
        .join(" ");
      for (let i = 0; i < cumPrev.length; i++) cumPrev[i] = cumNext[i];
      return {
        name: v.name,
        nNozzles: v.n_nozzles,
        color: VALVE_COLORS[vIdx % VALVE_COLORS.length],
        polygon: `${topPts} ${botPts}`,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, baseConfig]);

  return (
    <div className="bg-surface border border-border rounded-[3px] overflow-hidden">
      {/* Cabeçalho + Perfil + Condições Operacionais */}
      <div className="px-3 py-2 bg-surface-2 border-b border-border flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-foreground">
            Regulação por Grupos de Bocais
            {baseConfig ? ` (${baseConfig.valves.map(v => v.name).join(", ")} — Eqs. 2.98 e 6.29)` : ""}
          </h3>
          {baseConfig && (
            <span className="text-[10px] font-mono text-neutral-muted">
              ΔP/P₀:{" "}
              {defaultValveDpRelFullOpen != null && defaultValveDpRelFullOpen > 0
                ? `${(defaultValveDpRelFullOpen * 100).toFixed(2)}% (Válvulas AP)`
                : "3,00% (padrão)"}
            </span>
          )}
          {loading && <span className="text-[10px] text-blue-600">Simulando...</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <select
            value={profileMode}
            onChange={(e) => setProfileMode(e.target.value as MachineProfile)}
            className="bg-surface-2 border border-border rounded-[3px] px-2 py-0.5"
          >
            <option value="auto">Perfil: Auto ({effectiveProfile})</option>
            <option value="modelo_1">Modelo 1 (V1–V3)</option>
            <option value="modelo_2">Modelo 2 (V1–V4)</option>
            <option value="custom">Personalizado</option>
          </select>
          {!isEmptyCustom && (
            <>
              <label className="flex items-center gap-1">
                <span>P₀:</span>
                <input
                  type="number"
                  step={0.5}
                  value={pOpBar}
                  onChange={(e) => setPOpBar(Number(e.target.value))}
                  className="w-16 bg-surface-2 border border-border rounded-xs px-1 py-0.5 text-right tabular-nums"
                />
                <span className="text-[10px] text-gray-500">bar</span>
              </label>
              <label className="flex items-center gap-1">
                <span>T₀:</span>
                <input
                  type="number"
                  step={1}
                  value={tOpC}
                  onChange={(e) => setTOpC(Number(e.target.value))}
                  className="w-16 bg-surface-2 border border-border rounded-xs px-1 py-0.5 text-right tabular-nums"
                />
                <span className="text-[10px] text-gray-500">°C</span>
              </label>
              <label className="flex items-center gap-1">
                <span>P_ex:</span>
                <input
                  type="number"
                  step={0.05}
                  value={pExOpBar}
                  onChange={(e) => setPExOpBar(Number(e.target.value))}
                  className="w-16 bg-surface-2 border border-border rounded-xs px-1 py-0.5 text-right tabular-nums"
                />
                <span className="text-[10px] text-gray-500">bar</span>
              </label>
            </>
          )}
        </div>
      </div>

      {isEmptyCustom && (
        <div className="p-6 text-center text-xs text-neutral-muted">
          Execute o <strong className="text-foreground">Solver</strong> ou clique em{" "}
          <strong className="text-foreground">Gerar Pré-Projeto</strong> para calcular a regulação
          por grupos de bocais, ou selecione <strong className="text-foreground">Modelo 1</strong> /{" "}
          <strong className="text-foreground">Modelo 2</strong> no seletor acima.
        </div>
      )}

      <div className="p-3 space-y-3">
        {incompatibleSegments && (
          <div role="status" className="text-xs text-amber-700 dark:text-amber-300">
            Os segmentos do injetor não correspondem às válvulas AP. Curvas calculadas sem
            os segmentos. Revise os vínculos no editor do injetor.
          </div>
        )}
        {error && (
          <div className="bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-red-800 dark:text-red-200 px-3 py-1.5 rounded-[3px] text-xs">
            {error}
          </div>
        )}

        {points.length > 0 && (
          <>
            {/* Dois gráficos lado a lado: Potência/Câmara + Vazão por Válvula (t/h) */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              {/* Gráfico 1: Potência & Pressão na Câmara */}
              <div className="border border-border rounded-xs p-2 bg-surface-2">
                <div className="flex items-center justify-between text-[10px] font-semibold mb-1 text-neutral">
                  <span>Potência (MW) &amp; Pressão na Câmara (bar)</span>
                  <div className="flex items-center gap-2">
                    <span className="text-primary">― Interna</span>
                    <span className="text-emerald-700 dark:text-emerald-400">- - Bornes</span>
                    <span className="text-amber-700 dark:text-amber-400">― P_ch</span>
                  </div>
                </div>
                <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-52">
                  {cumulativeBreakpoints.map((bp) => {
                    const bx = mapX(bp.flowTH);
                    if (bx < padL || bx > W - padR) return null;
                    return (
                      <g key={bp.name}>
                        <line
                          x1={bx}
                          y1={padT}
                          x2={bx}
                          y2={H - padB}
                          stroke="#94a3b8"
                          strokeDasharray="3 3"
                        />
                        <text x={bx} y={13} textAnchor="middle" fontSize="9" fill="#64748b">
                          {bp.name}
                        </text>
                      </g>
                    );
                  })}

                  <path d={powIntPath} fill="none" stroke="#0f4c81" strokeWidth="2.2" />
                  <path d={powTermPath} fill="none" stroke="#047857" strokeWidth="1.8" strokeDasharray="5 3" />
                  <path d={pchPath} fill="none" stroke="#b45309" strokeWidth="1.8" />

                  {selectedPt && (
                    <line
                      x1={mapX(selectedPt.flow_t_h)}
                      y1={padT}
                      x2={mapX(selectedPt.flow_t_h)}
                      y2={H - padB}
                      stroke="#dc2626"
                      strokeWidth="1.8"
                    />
                  )}

                  {points.map((pt, idx) => (
                    <circle
                      key={idx}
                      cx={mapX(pt.flow_t_h)}
                      cy={mapYPow(pt.power_internal_kw / 1000)}
                      r={idx === cursorIdx ? 5 : 2.8}
                      fill={idx === cursorIdx ? "#dc2626" : "#0f4c81"}
                      className="cursor-pointer"
                      onClick={() => setCursorIdx(idx)}
                    />
                  ))}

                  <text x={W / 2} y={H - 6} textAnchor="middle" fontSize="10" fill="#64748b">
                    Vazão Total (t/h)
                  </text>
                </svg>
              </div>

              {/* Gráfico 2: Vazão por Válvula (t/h) empilhado */}
              <div className="border border-border rounded-xs p-2 bg-surface-2">
                <div className="flex items-center justify-between text-[10px] font-semibold mb-1 text-neutral">
                  <span>Vazão por Válvula (t/h)</span>
                  <div className="flex items-center gap-2">
                    {stackedAreas.map((a) => (
                      <span key={a.name} className="inline-flex items-center gap-1">
                        <span
                          className="w-2.5 h-2.5 inline-block rounded-[1px]"
                          style={{ backgroundColor: a.color }}
                        />
                        {a.name}
                      </span>
                    ))}
                  </div>
                </div>
                <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-52">
                  {stackedAreas.map((a) => (
                    <polygon
                      key={a.name}
                      points={a.polygon}
                      fill={a.color}
                      fillOpacity={0.72}
                      stroke={a.color}
                      strokeWidth="1"
                    />
                  ))}

                  {selectedPt && (
                    <>
                      <line
                        x1={mapX(selectedPt.flow_t_h)}
                        y1={padT}
                        x2={mapX(selectedPt.flow_t_h)}
                        y2={H - padB}
                        stroke="#dc2626"
                        strokeWidth="1.8"
                      />
                      <circle
                        cx={mapX(selectedPt.flow_t_h)}
                        cy={mapYFlow(selectedPt.flow_t_h)}
                        r={5}
                        fill="#dc2626"
                        stroke="#fff"
                        strokeWidth="1.2"
                      />
                    </>
                  )}

                  {/* Pontos clicáveis invisíveis para facilitar seleção */}
                  {points.map((pt, idx) => (
                    <rect
                      key={idx}
                      x={mapX(pt.flow_t_h) - 8}
                      y={padT}
                      width={16}
                      height={H - padT - padB}
                      fill="transparent"
                      className="cursor-pointer"
                      onClick={() => setCursorIdx(idx)}
                    />
                  ))}

                  <text x={W / 2} y={H - 6} textAnchor="middle" fontSize="10" fill="#64748b">
                    Vazão Total (t/h) — Clique no gráfico ou arraste o slider
                  </text>
                </svg>
              </div>
            </div>

            {/* Ponto Inspecionado + Estado de cada Válvula (Aberta, Estrangulando, Fechada) */}
            {selectedPt && (
              <div className="border border-border rounded-[3px] p-2.5 bg-surface-2 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                    Ponto Inspecionado: {selectedPt.flow_t_h.toFixed(2)} t/h (
                    {selectedPt.flow_kg_s.toFixed(2)} kg/s)
                  </span>
                  <div className="flex flex-wrap gap-3 tabular-nums text-neutral">
                    <span>
                      Pot. Interna: <strong>{(selectedPt.power_internal_kw / 1000).toFixed(2)} MW</strong>
                    </span>
                    <span>
                      Bornes: <strong>{(selectedPt.power_terminals_kw / 1000).toFixed(2)} MW</strong>
                    </span>
                    <span>
                      P_câmara: <strong>{selectedPt.P_chamber_bar.toFixed(2)} bar</strong>
                    </span>
                    <span>
                      {selectedPt.admission && (
                        <span className="block">
                          e efetivo {selectedPt.admission.e.toFixed(4)} · {selectedPt.admission.activeSegments} setores · {selectedPt.admission.activeEdges} bordas
                        </span>
                      )}
                      T_esc: <strong>{selectedPt.T_exhaust_c.toFixed(1)} °C</strong>
                    </span>
                  </div>
                </div>

                <input
                  type="range"
                  min={0}
                  max={Math.max(points.length - 1, 0)}
                  value={cursorIdx}
                  onChange={(e) => setCursorIdx(Number(e.target.value))}
                  className="w-full"
                />

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px] tabular-nums">
                  {selectedPt.valves_state.map((vs, i) => {
                    const badgeCls =
                      vs.status === "open"
                        ? "bg-[#def7ec] text-[#03543f] dark:bg-[#22C55E26] dark:text-[#4ade80]"
                        : vs.status === "throttling"
                          ? "bg-[#fef3c7] text-[#92400e] dark:bg-[#f59e0b26] dark:text-[#fbbf24]"
                          : "bg-[#fee2e2] text-[#991b1b] dark:bg-[#EF444426] dark:text-[#f87171]";
                    return (
                      <div
                        key={vs.name}
                        className="bg-surface border border-border rounded-[3px] p-2 space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className="text-sm font-bold"
                            style={{ color: VALVE_COLORS[i % VALVE_COLORS.length] }}
                          >
                            {vs.name}
                          </span>
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${badgeCls}`}>
                            {STATUS_LABEL[vs.status] ?? vs.status}
                          </span>
                        </div>
                        <div className="text-xs font-semibold">
                          {(vs.flow_kg_s * 3.6).toFixed(2)} t/h ({vs.flow_kg_s.toFixed(2)} kg/s)
                        </div>
                        <div className="text-[11px] text-neutral-muted">
                          P pós-válvula: {vs.P_after_valve_bar.toFixed(2)} bar
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
