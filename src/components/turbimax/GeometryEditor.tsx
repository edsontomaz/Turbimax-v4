"use client";

import { type CatalogSnapshot, FIXATIONS_TB, PROFILES_20R60 } from "@/lib/turbine";
import type {
  DiameterRefMode,
  FullTurbineRequest,
  StageCascadeIn,
  StageProfileRef,
  StatorRole,
} from "@/types/turbine";

import { PlusIcon, TrashIcon } from "./Icons";

const STATOR_LABELS: Record<StatorRole, string> = {
  injector_segment: "Segmento Injetor",
  diaphragm: "Diafragma",
  reverser_ring: "Anel Reversor",
};

const SERIE_A_HG_OPTIONS = [
  { value: "20A115:20:HG20", label: "20A115 / HG-20" },
  { value: "25A115:25:HG16", label: "25A115 / HG-16" },
  { value: "25A115:25:HG20", label: "25A115 / HG-20" },
  { value: "32A115:32:HG20", label: "32A115 / HG-20" },
] as const;

const mToMm = (valM: number) => Number((valM * 1000).toFixed(2));
const mmToM = (valMm: number) => (Number.isFinite(valMm) ? valMm / 1000 : 0);

function getDefaultRootWidthMm(ref?: StageProfileRef | null): number {
  if (!ref) return 20;
  if (ref.type === "CUSTOM_COMBO") return ref.defaultRootAxialWidthMm ?? 20;
  if ("fixationTB40" in ref && ref.fixationTB40) return ref.fixationTB40;
  if ("fixationTB32" in ref && ref.fixationTB32) return ref.fixationTB32;
  if ("fixationTB25" in ref && ref.fixationTB25) return ref.fixationTB25;
  if ("fixationHG" in ref && ref.fixationHG) return ref.fixationHG;
  return ref.size;
}

interface Props {
  req: FullTurbineRequest;
  onChange: (next: FullTurbineRequest) => void;
  catalog?: CatalogSnapshot | null;
}

export function GeometryEditor({ req, onChange, catalog }: Props) {
  function addExtraction() {
    const midP = (req.P_in_pa + req.P_ex_pa) / 2;
    const nextExtractions = [
      ...req.extractions,
      { pressure_pa: midP, mass_flow_kg_s: Math.max(1, req.m_dot_in_kg_s * 0.1) },
    ];
    const lastSec = req.sections_geometry[req.sections_geometry.length - 1];
    const nextSections = [
      ...req.sections_geometry,
      { d_mean_m: [...lastSec.d_mean_m], reaction: [...lastSec.reaction] },
    ];
    onChange({
      ...req,
      extractions: nextExtractions,
      sections_geometry: nextSections,
    });
  }

  function removeExtraction(idx: number) {
    const nextExtractions = req.extractions.filter((_, i) => i !== idx);
    const nextSections = req.sections_geometry.filter((_, i) => i !== idx + 1);
    onChange({
      ...req,
      extractions: nextExtractions,
      sections_geometry: nextSections,
    });
  }

  function updateExtraction(idx: number, field: "pressure_pa" | "mass_flow_kg_s", val: number) {
    const next = req.extractions.map((ext, i) => (i === idx ? { ...ext, [field]: val } : ext));
    onChange({ ...req, extractions: next });
  }

  function addStage(secIdx: number) {
    const next = req.sections_geometry.map((sec, i) => {
      if (i !== secIdx) return sec;
      const lastD = sec.d_mean_m[sec.d_mean_m.length - 1] ?? 0.8;
      const lastR = sec.reaction[sec.reaction.length - 1] ?? 0.1;
      return {
        d_mean_m: [...sec.d_mean_m, Number((lastD + 0.03).toFixed(3))],
        reaction: [...sec.reaction, Number(Math.min(0.5, lastR + 0.02).toFixed(2))],
      };
    });
    onChange({ ...req, sections_geometry: next });
  }

  function removeStage(secIdx: number, stIdx: number) {
    const next = req.sections_geometry.map((sec, i) => {
      if (i !== secIdx || sec.d_mean_m.length <= 1) return sec;
      return {
        d_mean_m: sec.d_mean_m.filter((_, j) => j !== stIdx),
        reaction: sec.reaction.filter((_, j) => j !== stIdx),
      };
    });
    onChange({ ...req, sections_geometry: next });
  }

  function updateSectionDiameterMode(secIdx: number, mode: DiameterRefMode) {
    const next = req.sections_geometry.map((sec, i) =>
      i === secIdx ? { ...sec, diameter_mode: mode } : sec
    );
    onChange({ ...req, sections_geometry: next });
  }

  function updateStage(
    secIdx: number,
    stIdx: number,
    field: "d_mean_m" | "reaction",
    val: number
  ) {
    const next = req.sections_geometry.map((sec, i) => {
      if (i !== secIdx) return sec;
      return {
        ...sec,
        [field]: sec[field].map((v, j) => (j === stIdx ? val : v)),
      };
    });
    onChange({ ...req, sections_geometry: next });
  }

  const BUILTIN_COMBO_LABELS = new Set([
    "20A115 / HG-20",
    "25A115 / HG-16",
    "25A115 / HG-20",
    "32A115 / HG-20",
    "32A115 / TB-25",
    "36A115 / TB-32",
    "50A127 / TB-40",
  ]);
  const stators = (catalog?.airfoils ?? []).filter(
    (a) => a.componentType === "stator" || a.componentType === "reversor"
  );
  const available = (label:string) => !catalog || catalog.combos.some(c=>c.label===label);
  const customCombos = (catalog?.combos ?? []).filter(
    (c) => !BUILTIN_COMBO_LABELS.has(c.label) && c.airfoilCode && c.rootCode
  );

  const toSelectValue = (ref?: StageProfileRef | null): string => {
    if (!ref) return "";
    if (ref.type === "CUSTOM_COMBO") {
      return `CUSTOM_COMBO:${ref.label}`;
    }
    if ("fixationTB40" in ref && ref.fixationTB40 === 40) {
      return `${ref.type}:${ref.size}:TB40`;
    }
    if ("fixationTB32" in ref && ref.fixationTB32 === 32) {
      return `${ref.type}:${ref.size}:TB32`;
    }
    if ("fixationTB25" in ref && ref.fixationTB25 === 25) {
      return `${ref.type}:${ref.size}:TB25`;
    }
    if ("fixationHG" in ref && (ref.fixationHG === 16 || ref.fixationHG === 20)) {
      return `${ref.type}:${ref.size}:HG${ref.fixationHG}`;
    }
    return `${ref.type}:${ref.size}`;
  };

  const fromSelectValue = (value: string): StageProfileRef | null => {
    if (!value) return null;
    if (value.startsWith("CUSTOM_COMBO:")) {
      const label = value.slice("CUSTOM_COMBO:".length);
      const found = customCombos.find((c) => c.label === label);
      if (found && found.airfoilCode && found.rootCode) {
        return {
          type: "CUSTOM_COMBO",
          label: found.label,
          airfoilCode: found.airfoilCode,
          rootCode: found.rootCode,
          defaultRootAxialWidthMm: found.defaultRootAxialWidthMm ?? undefined,
        };
      }
      return null;
    }
    const [type, sizeStr, fixTag] = value.split(":");
    const size = Number(sizeStr);
    if (fixTag === "TB40" && type === "50A127") {
      return { type: "50A127", size: 50, fixationTB40: 40 };
    }
    if (fixTag === "TB32" && type === "36A115") {
      return { type: "36A115", size: 36, fixationTB32: 32 };
    }
    if (fixTag === "TB25" && type === "32A115") {
      return { type: "32A115", size: 32, fixationTB25: 25 };
    }
    if (fixTag === "HG16" && type === "25A115") {
      return { type: "25A115", size: 25, fixationHG: 16 };
    }
    if (fixTag === "HG20" && (type === "20A115" || type === "25A115" || type === "32A115")) {
      return { type, size, fixationHG: 20 };
    }
    if (type === "TB" || type === "20R60") {
      return { type, size };
    }
    return null;
  };

  function handleProfileChange(secIdx: number, stIdx: number, value: string) {
    const next = req.sections_geometry.map((sec, i) => {
      if (i !== secIdx) return sec;
      const nextRefs: (StageProfileRef | null)[] = Array.from(
        { length: sec.d_mean_m.length },
        (_, j) => sec.profile_ref?.[j] ?? null
      );
      const ref = fromSelectValue(value);
      nextRefs[stIdx] = ref;
      const code = ref?.type === "CUSTOM_COMBO" ? ref.airfoilCode : ref?.type;
      const chord = catalog?.airfoils.find(a=>a.code===code)?.axialChordMm;
      const cascade = sec.cascade?.slice() ?? [];
      if (chord) cascade[stIdx] = {...cascade[stIdx], chord_axial_mm: chord};
      return {
        ...sec,
        profile_ref: nextRefs,
        ...(chord && {cascade}),
      };
    });
    onChange({ ...req, sections_geometry: next });
  }

  function handleRootAxialWidthChange(secIdx: number, stIdx: number, raw: string) {
    const next = req.sections_geometry.map((sec, i) => {
      if (i !== secIdx) return sec;
      const nextWidths: (number | null)[] = Array.from(
        { length: sec.d_mean_m.length },
        (_, j) => sec.root_axial_width_mm?.[j] ?? null
      );
      nextWidths[stIdx] = raw === "" ? null : Number(raw);
      return {
        ...sec,
        root_axial_width_mm: nextWidths,
      };
    });
    onChange({ ...req, sections_geometry: next });
  }

  function handleFixedHeightChange(secIdx: number, stIdx: number, raw: string) {
    const next = req.sections_geometry.map((sec, i) => {
      if (i !== secIdx) return sec;
      const nextHeights: (number | null)[] = Array.from(
        { length: sec.d_mean_m.length },
        (_, j) => sec.fixed_blade_heights_m?.[j] ?? null
      );
      const valMm = raw === "" ? null : Number(raw);
      nextHeights[stIdx] = valMm != null && Number.isFinite(valMm) && valMm > 0 ? valMm / 1000 : null;
      const hasAny = nextHeights.some((v) => v != null);
      return {
        ...sec,
        fixed_blade_heights_m: hasAny ? nextHeights : undefined,
      };
    });
    onChange({ ...req, sections_geometry: next });
  }

  function hasCascadeParams(cascade?: StageCascadeIn | null) {
    return Object.values(cascade ?? {}).some((v) => v != null && v !== "" && !Number.isNaN(v));
  }

  function handleCascadeChange(
    secIdx: number,
    stIdx: number,
    field: Exclude<keyof StageCascadeIn, "stator_role" | "stator_profile_code" | "stator_chord_axial_mm">,
    raw: string
  ) {
    const next = req.sections_geometry.map((sec, i) => {
      if (i !== secIdx) return sec;
      const nextCascade: (StageCascadeIn | null)[] = Array.from(
        { length: sec.d_mean_m.length },
        (_, j) => (sec.cascade?.[j] ? { ...sec.cascade[j] } : null)
      );
      const cur: StageCascadeIn = { ...(nextCascade[stIdx] ?? {}) };
      cur[field] = raw === "" ? null : Number(raw);
      const hasAny = hasCascadeParams(cur);
      nextCascade[stIdx] = hasAny ? cur : null;
      return {
        ...sec,
        cascade: nextCascade,
      };
    });
    onChange({ ...req, sections_geometry: next });
  }

  return (
    <div className="space-y-3">
      <div className="bg-surface border border-border rounded-[3px] overflow-hidden">
        <div className="px-2.5 py-1.5 bg-surface-2 border-b border-border flex items-center justify-between">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-foreground">
            Extrações ({req.extractions.length})
          </h3>
          <button
            type="button"
            onClick={addExtraction}
            className="inline-flex items-center gap-1 text-[10px] font-semibold bg-surface-2 hover:bg-surface-3 border border-gray-300 dark:border-[#3a4452] text-primary px-2 py-0.5 rounded-xs cursor-pointer"
          >
            <PlusIcon className="w-3 h-3" /> Add
          </button>
        </div>

        <div className="p-2 space-y-1.5">
          {req.extractions.length === 0 && (
            <p className="text-[11px] text-neutral-muted">
              Nenhuma extração (seção única).
            </p>
          )}

          {req.extractions.map((ext, i) => (
            <div key={i} className="flex items-center gap-1.5 text-[11px]">
              <span className="text-neutral-muted tabular-nums w-8 shrink-0">
                E{i + 1}
              </span>
              <input
                type="number"
                step="0.5"
                value={Number((ext.pressure_pa / 1e5).toFixed(2))}
                onChange={(e) => updateExtraction(i, "pressure_pa", Number(e.target.value) * 1e5)}
                className="w-16 bg-surface-2 border border-border rounded-xs px-1.5 py-0.5 text-right tabular-nums text-foreground"
                title="Pressão (bar)"
              />
              <span className="text-[10px] text-neutral-muted">bar</span>
              <input
                type="number"
                step="0.5"
                value={ext.mass_flow_kg_s}
                onChange={(e) => updateExtraction(i, "mass_flow_kg_s", Number(e.target.value))}
                className="w-20 bg-surface-2 border border-border rounded-xs px-1.5 py-0.5 text-right tabular-nums text-foreground"
                title="Vazão (kg/s)"
              />
              <span className="text-[10px] text-neutral-muted">kg/s</span>
              <button
                type="button"
                onClick={() => removeExtraction(i)}
                className="ml-auto text-gray-400 hover:text-red-500 cursor-pointer"
                title="Remover extração"
              >
                <TrashIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-surface border border-border rounded-[3px] overflow-hidden">
        <div className="px-2.5 py-1.5 bg-surface-2 border-b border-border flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-foreground">
            Geometria do Canal (<span className="normal-case">Dm / ρ</span>)
          </h3>
          <div
            className="flex items-center gap-2.5 text-[11px] text-foreground"
            role="group"
            aria-label="Referência de diâmetro do canal"
          >
            <label
              className="inline-flex items-center gap-1 cursor-pointer select-none"
              title="Diâmetro informado em cada estágio é o diâmetro médio (Dm)"
            >
              <input
                type="checkbox"
                checked={(req.sections_geometry[0]?.diameter_mode ?? "mean") === "mean"}
                onChange={() => {
                  onChange({
                    ...req,
                    sections_geometry: req.sections_geometry.map((s) => ({
                      ...s,
                      diameter_mode: "mean",
                    })),
                  });
                }}
                className="h-3.5 w-3.5 rounded-xs border-border accent-primary cursor-pointer"
              />
              <span>Ø médio</span>
            </label>
            <label
              className="inline-flex items-center gap-1 cursor-pointer select-none"
              title="Diâmetro informado em cada estágio é o diâmetro do colar/base (Dc)"
            >
              <input
                type="checkbox"
                checked={req.sections_geometry[0]?.diameter_mode === "collar"}
                onChange={() => {
                  onChange({
                    ...req,
                    sections_geometry: req.sections_geometry.map((s) => ({
                      ...s,
                      diameter_mode: "collar",
                    })),
                  });
                }}
                className="h-3.5 w-3.5 rounded-xs border-border accent-primary cursor-pointer"
              />
              <span>Ø colar</span>
            </label>
          </div>
        </div>

        <div className="p-2 space-y-2">
          {req.sections_geometry.map((sec, sIdx) => {
            const stageOffset = req.sections_geometry
              .slice(0, sIdx)
              .reduce((acc, s) => acc + s.d_mean_m.length, 0);

            return (
              <div
                key={sIdx}
                className="border border-border rounded-xs bg-surface-2"
              >
                <div className="px-2 py-1 bg-surface-2 border-b border-border flex items-center justify-between gap-1 text-[11px]">
                  <span className="text-[11px] font-semibold text-primary">
                    Seção {sIdx + 1} ({sec.d_mean_m.length} est.)
                  </span>
                  <button
                    type="button"
                    onClick={() => addStage(sIdx)}
                    className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                  >
                    <PlusIcon className="w-3 h-3" /> Estágio
                  </button>
                </div>
                <div className="p-1.5 space-y-1.5">
                  {sec.d_mean_m.map((d, stIdx) => {
                    const globalStageNumber = stageOffset + stIdx + 1;
                    const statorRole = sec.cascade?.[stIdx]?.stator_role;
                    const stageRef = sec.profile_ref?.[stIdx];
                    const hasSerieAFixation = Boolean(
                      stageRef &&
                        (stageRef.type === "CUSTOM_COMBO" ||
                          ("fixationHG" in stageRef &&
                            (stageRef.fixationHG === 16 || stageRef.fixationHG === 20)) ||
                          ("fixationTB25" in stageRef && stageRef.fixationTB25 === 25) ||
                          ("fixationTB32" in stageRef && stageRef.fixationTB32 === 32) ||
                          ("fixationTB40" in stageRef && stageRef.fixationTB40 === 40))
                    );
                    return (
                      <div key={stIdx} className="space-y-1">
                        <div className="flex items-center gap-1 text-[11px]">
                          <span className="text-neutral-muted tabular-nums w-6 shrink-0">
                            E{globalStageNumber}
                          </span>
                          <input
                            type="number"
                            step={0.5}
                            min={0}
                            value={mToMm(d)}
                            onChange={(e) =>
                              updateStage(sIdx, stIdx, "d_mean_m", mmToM(Number(e.target.value)))
                            }
                            className="w-14 bg-surface-2 border border-border rounded-xs px-1 py-0.5 text-right tabular-nums text-foreground"
                            title={
                              sec.diameter_mode === "collar"
                                ? "Diâmetro do colar / base da palheta Dc (mm)"
                                : "Diâmetro médio Dm (mm)"
                            }
                          />
                          <span className="text-[10px] text-neutral-muted">mm</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            max="0.5"
                            value={sec.reaction[stIdx]}
                            onChange={(e) =>
                              updateStage(sIdx, stIdx, "reaction", Number(e.target.value))
                            }
                            className="w-11 bg-surface-2 border border-border rounded-xs px-1 py-0.5 text-right tabular-nums text-foreground"
                            title="Grau de reação ρ"
                          />
                          <span className="text-[10px] text-neutral-muted">ρ</span>
                          <select
                            value={toSelectValue(stageRef)}
                            onChange={(e) => handleProfileChange(sIdx, stIdx, e.target.value)}
                            className="flex-1 min-w-0 text-[10px] bg-surface-2 border border-border rounded-xs px-1 py-0.5 text-foreground"
                            title="Perfil / Fixação"
                          >
                            <option value="">Perfil —</option>
                            <optgroup label="Fixação TB">
                              {FIXATIONS_TB.map((f) => (
                                <option key={`TB-${f.size}`} value={`TB:${f.size}`}>
                                  TB{f.size}
                                </option>
                              ))}
                            </optgroup>
                            <optgroup label="Perfil 20R60">
                              {PROFILES_20R60.map((p) => (
                                <option key={`20R60-${p.size}`} value={`20R60:${p.size}`}>
                                  20R60 — {p.size}
                                </option>
                              ))}
                            </optgroup>
                            <optgroup label="Perfis Série A / HG">
                              {SERIE_A_HG_OPTIONS.filter(opt=>available(opt.label)||opt.value===toSelectValue(stageRef)).map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}{!available(opt.label) && ' (ausente)'}
                                </option>
                              ))}
                            </optgroup>
                            <optgroup label="Perfis Série A / TB">
                              {(available("32A115 / TB-25") || toSelectValue(stageRef)==="32A115:32:TB25") && <option value="32A115:32:TB25">32A115 / TB-25{!available("32A115 / TB-25") && " (ausente)"}</option>}
                              {(available("36A115 / TB-32") || toSelectValue(stageRef)==="36A115:36:TB32") && <option value="36A115:36:TB32">36A115 / TB-32{!available("36A115 / TB-32") && " (ausente)"}</option>}
                              {(available("50A127 / TB-40") || toSelectValue(stageRef)==="50A127:50:TB40") && <option value="50A127:50:TB40">50A127 / TB-40{!available("50A127 / TB-40") && " (ausente)"}</option>}
                            </optgroup>
                            {stageRef?.type==="CUSTOM_COMBO" && !customCombos.some(c=>c.label===stageRef.label) && (
                              <option value={toSelectValue(stageRef)}>{stageRef.label} (ausente)</option>
                            )}
                            {customCombos.length > 0 && (
                              <optgroup label="Catálogo SQLite">
                                {customCombos.map((c) => (
                                  <option key={`custom-${c.id}`} value={`CUSTOM_COMBO:${c.label}`}>
                                    {c.label}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                          </select>
                          {sec.d_mean_m.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeStage(sIdx, stIdx)}
                              className="text-gray-400 hover:text-red-500 cursor-pointer shrink-0"
                              title="Remover estágio"
                            >
                              <TrashIcon className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <div className="flex flex-nowrap items-center gap-3 whitespace-nowrap pl-7 text-[10px] text-neutral-muted">
                          <label className="flex items-center min-w-0 gap-1">
                            β₁sk (°)
                            <input
                              type="number"
                              step="1"
                              placeholder="—"
                              value={sec.cascade?.[stIdx]?.inlet_blade_angle_deg ?? ""}
                              onChange={(e) =>
                                handleCascadeChange(
                                  sIdx,
                                  stIdx,
                                  "inlet_blade_angle_deg",
                                  e.target.value
                                )
                              }
                              className="w-12 min-w-0 bg-surface-2 border border-border rounded-xs px-1 py-0.5 text-right tabular-nums text-foreground"
                              title="Ângulo construtivo de entrada β_1sk (°)"
                            />
                          </label>
                          {hasSerieAFixation && (
                            <label className="flex min-w-0 items-center gap-1">
                              Larg. raiz:
                              <input
                                type="number"
                                step="0.5"
                                min="1"
                                placeholder={String(getDefaultRootWidthMm(stageRef))}
                                value={sec.root_axial_width_mm?.[stIdx] ?? ""}
                                onChange={(e) =>
                                  handleRootAxialWidthChange(sIdx, stIdx, e.target.value)
                                }
                                className="w-12 min-w-0 bg-surface-2 border border-border rounded-xs px-1 py-0.5 text-right tabular-nums text-foreground"
                                title="Largura axial da raiz no disco (mm)"
                              />
                              <span>mm</span>
                            </label>
                          )}
                        </div>
                        <details className="pl-7 text-[10px]">
                          <summary className="cursor-pointer text-neutral-muted hover:text-primary select-none">
                            Cascata (opcional)
                            {hasCascadeParams(sec.cascade?.[stIdx]) ? " • ativo" : ""}
                          </summary>
                          <div className="mt-1 space-y-1.5 rounded-xs border border-border bg-surface p-1.5">
                            {sec.alpha1_deg?.[stIdx] != null && (
                              <div className="text-[10px] text-neutral-muted">
                                α₁ preliminar {sec.alpha1_deg[stIdx]}°
                              </div>
                            )}
                            {(statorRole || stators.length > 0 || sec.cascade?.[stIdx]?.stator_profile_code) && (
                              <label className="flex items-center gap-1.5 text-[9px] text-neutral-muted">
                                <span>
                                  Perfil de Estator / Reversor
                                  {statorRole && (
                                    <span className="block text-[10px] text-neutral">{STATOR_LABELS[statorRole]}</span>
                                  )}
                                </span>
                                <select
                                  disabled={!stators.length && !sec.cascade?.[stIdx]?.stator_profile_code}
                                  value={sec.cascade?.[stIdx]?.stator_profile_code ?? ""}
                                  onChange={(e) => {
                                    const af = stators.find(
                                      (a) => a.code === e.target.value
                                    );

                                    const next = req.sections_geometry.map((s, i) => {
                                      if (i !== sIdx) return s;
                                      const nextCascade: (StageCascadeIn | null)[] = Array.from(
                                        { length: s.d_mean_m.length },
                                        (_, j) => (s.cascade?.[j] ? { ...s.cascade[j] } : null)
                                      );
                                      nextCascade[stIdx] = {
                                        ...(nextCascade[stIdx] ?? {}),
                                        stator_profile_code: af?.code,
                                        stator_chord_axial_mm: af?.axialChordMm ?? undefined,
                                        trailing_edge_mm: af?.trailingEdgeMm ?? undefined,
                                      };
                                      return { ...s, cascade: nextCascade };
                                    });
                                    onChange({ ...req, sections_geometry: next });
                                  }}
                                  className="flex-1 min-w-0 bg-surface-2 border border-border rounded-xs px-1 py-0.5 text-[10px] text-foreground"
                                >
                                  <option value="">Sem perfil</option>
                                  {sec.cascade?.[stIdx]?.stator_profile_code &&
                                    !stators.some(a => a.code === sec.cascade?.[stIdx]?.stator_profile_code) && (
                                      <option value={sec.cascade[stIdx].stator_profile_code}>
                                        {sec.cascade[stIdx].stator_profile_code}
                                      </option>
                                    )}
                                  {stators.map((a) => (
                                      <option key={a.id} value={a.code}>
                                        {a.code} · {a.fullDesignation}
                                        {a.axialChordMm ? ` (b=${a.axialChordMm} mm)` : ""}
                                      </option>
                                    ))}
                                </select>
                              </label>
                            )}
                            <div className="grid grid-cols-3 gap-1">
                            <label className="flex flex-col gap-0.5 text-[9px] text-neutral-muted">
                              h fixa (mm)
                              <input
                                type="number"
                                step="0.5"
                                min="1"
                                placeholder="auto"
                                value={
                                  sec.fixed_blade_heights_m?.[stIdx] != null
                                    ? Number((sec.fixed_blade_heights_m[stIdx]! * 1000).toFixed(2))
                                    : ""
                                }
                                onChange={(e) =>
                                  handleFixedHeightChange(sIdx, stIdx, e.target.value)
                                }
                                className="w-full bg-surface-2 border border-border rounded-xs px-1 py-0.5 text-right tabular-nums text-foreground text-[10px]"
                                title="Override opcional de altura fixa da palheta l2 (mm) — vazio = automático"
                              />
                            </label>
                            <label className="flex flex-col gap-0.5 text-[9px] text-neutral-muted">
                              b (mm)
                              <input
                                type="number"
                                step="1"
                                min="1"
                                placeholder="35"
                                value={sec.cascade?.[stIdx]?.chord_axial_mm ?? ""}
                                onChange={(e) =>
                                  handleCascadeChange(sIdx, stIdx, "chord_axial_mm", e.target.value)
                                }
                                className="w-full bg-surface-2 border border-border rounded-xs px-1 py-0.5 text-right tabular-nums text-foreground text-[10px]"
                                title="Corda axial b (mm)"
                              />
                            </label>
                            <label className="flex flex-col gap-0.5 text-[9px] text-neutral-muted">
                              Z₁ (est.)
                              <input
                                type="number"
                                step="1"
                                min="1"
                                placeholder="—"
                                value={sec.cascade?.[stIdx]?.blade_count_nozzle ?? ""}
                                onChange={(e) =>
                                  handleCascadeChange(
                                    sIdx,
                                    stIdx,
                                    "blade_count_nozzle",
                                    e.target.value
                                  )
                                }
                                className="w-full bg-surface-2 border border-border rounded-xs px-1 py-0.5 text-right tabular-nums text-foreground text-[10px]"
                                title="Número de palhetas fixas (estator) Z1"
                              />
                            </label>
                            <label className="flex flex-col gap-0.5 text-[9px] text-neutral-muted">
                              Z₂ (rot.)
                              <input
                                type="number"
                                step="1"
                                min="1"
                                placeholder="—"
                                value={sec.cascade?.[stIdx]?.blade_count_rotor ?? ""}
                                onChange={(e) =>
                                  handleCascadeChange(
                                    sIdx,
                                    stIdx,
                                    "blade_count_rotor",
                                    e.target.value
                                  )
                                }
                                className="w-full bg-surface-2 border border-border rounded-xs px-1 py-0.5 text-right tabular-nums text-foreground text-[10px]"
                                title="Número de palhetas móveis (rotor) Z2"
                              />
                            </label>
                            <label className="flex flex-col gap-0.5 text-[9px] text-neutral-muted">
                              O (mm)
                              <input
                                type="number"
                                step="0.5"
                                min="0.5"
                                placeholder="—"
                                value={sec.cascade?.[stIdx]?.throat_mm ?? ""}
                                onChange={(e) =>
                                  handleCascadeChange(sIdx, stIdx, "throat_mm", e.target.value)
                                }
                                className="w-full bg-surface-2 border border-border rounded-xs px-1 py-0.5 text-right tabular-nums text-foreground text-[10px]"
                                title="Garganta O (mm) — calcula sin(α1)≈O/t1 e sin(β2)≈O/t2"
                              />
                            </label>
                            <label className="flex flex-col gap-0.5 text-[9px] text-neutral-muted">
                              Δ_kr (mm)
                              <input
                                type="number"
                                step="0.1"
                                min="0.1"
                                placeholder="—"
                                value={sec.cascade?.[stIdx]?.trailing_edge_mm ?? ""}
                                onChange={(e) =>
                                  handleCascadeChange(
                                    sIdx,
                                    stIdx,
                                    "trailing_edge_mm",
                                    e.target.value
                                  )
                                }
                                className="w-full bg-surface-2 border border-border rounded-xs px-1 py-0.5 text-right tabular-nums text-foreground text-[10px]"
                                title="Espessura do bordo de fuga Δ_kr (mm)"
                              />
                            </label>
                            </div>
                          </div>
                        </details>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
