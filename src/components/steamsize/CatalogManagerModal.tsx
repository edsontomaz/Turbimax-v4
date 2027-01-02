"use client";

import { MaterialEditor } from "./MaterialEditor";
import { useMemo, useState } from "react";

import {
  type CatalogSnapshot,
  computeAirfoilSectionFromCoords,
  exportProfileToCsv,
  exportProfileToDxf,
  type ProfileArc,
  type ProfilePoint,
} from "@/lib/turbine";

import { AirfoilCrossSection } from "../turbimax/charts/AirfoilCrossSection";
import {
  AirfoilPointsMiniSvg,
  ClosingArcMiniSvg,
  FieldHelp,
  RootFlankAngleMiniSvg,
  RootHeightMiniSvg,
  RootNecksMiniSvg,
  RootTopWidthMiniSvg,
} from "./FieldHelp";

interface Props {
  open: boolean;
  mode?: "rotor" | "reversor" | "material";
  onClose: () => void;
  catalog: CatalogSnapshot | null;
  onSaved: () => Promise<void>;
}

type TabKey = "airfoil" | "root" | "combo" | "material";

function parseDecimal(raw: string): number {
  return Number(raw.trim().replace(",", "."));
}

function parsePointsText(text: string): ProfilePoint[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const pts: ProfilePoint[] = [];
  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i].split(/[\t; ]+/).filter(Boolean);
    if (parts.length >= 3) {
      const id = parts[0];
      const x = parseDecimal(parts[1]);
      const y = parseDecimal(parts[2]);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        pts.push({ id, x, y });
      }
    } else if (parts.length === 2) {
      const x = parseDecimal(parts[0]);
      const y = parseDecimal(parts[1]);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        pts.push({ id: `P${i + 1}`, x, y });
      }
    }
  }
  return pts;
}

function parseArcsText(text: string): ProfileArc[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const arcs: ProfileArc[] = [];
  for (const line of lines) {
    const parts = line.split(/[\t; ]+/).filter(Boolean);
    if (parts.length >= 4) {
      const id = parts[0];
      const radius = parseDecimal(parts[1]);
      const cx = parseDecimal(parts[2]);
      const cy = parseDecimal(parts[3]);
      if (Number.isFinite(radius) && Number.isFinite(cx) && Number.isFinite(cy)) {
        arcs.push({ id, radius, cx, cy });
      }
    }
  }
  return arcs;
}

export function CatalogManagerModal({
  open,
  mode = "rotor",
  onClose,
  catalog,
  onSaved,
}: Props) {
  const [tab, setTab] = useState<TabKey>("airfoil");
  const [reversorTab, setReversorTab] = useState<"cadastrar" | "salvos">("cadastrar");
  const [editingAirfoilId, setEditingAirfoilId] = useState<number | null>(null);
  const [previewAirfoilId, setPreviewAirfoilId] = useState<number | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  const activeTab: TabKey = mode === "material" ? "material" : mode === "reversor" ? "airfoil" : tab;
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  // Aba 1 — Perfil (Rotor ou Reversor)
  const [afCode, setAfCode] = useState("");
  const [afDesignation, setAfDesignation] = useState("");
  const [afKind, setAfKind] = useState<"airfoil_coords" | "parametric">("airfoil_coords");
  const [closingArcId, setClosingArcId] = useState("R16");
  const [densityKgM3, setDensityKgM3] = useState(7850);
  const [axialChordMm, setAxialChordMm] = useState("");
  const [throatMm, setThroatMm] = useState("");
  const [trailingEdgeMm, setTrailingEdgeMm] = useState("");
  const [inletAngleDeg, setInletAngleDeg] = useState("");
  const [outletAngleDeg, setOutletAngleDeg] = useState("");
  const [pointsText, setPointsText] = useState("");
  const [arcsText, setArcsText] = useState("");

  // Aba 2 — Pé
  const [rootId,setRootId]=useState(0);
  const [comboId,setComboId]=useState(0);
  const [rootCode, setRootCode] = useState("");
  const [rootFamily, setRootFamily] = useState<"HG" | "TB" | "CUSTOM">("HG");
  const [topWidthMm, setTopWidthMm] = useState("20");
  const [neck1WidthMm, setNeck1WidthMm] = useState("11");
  const [neck2WidthMm, setNeck2WidthMm] = useState("");
  const [totalHeightMm, setTotalHeightMm] = useState("24");
  const [flankAngleDeg, setFlankAngleDeg] = useState("14");
  const [grooveRoughness, setGrooveRoughness] = useState("16");

  // Aba 3 — Combinação
  const [comboAirfoilId, setComboAirfoilId] = useState<string>("");
  const [comboRootId, setComboRootId] = useState<string>("");
  const [comboAxialMm, setComboAxialMm] = useState<string>("");

  const parsedPoints = useMemo(() => parsePointsText(pointsText), [pointsText]);
  const parsedArcs = useMemo(() => parseArcsText(arcsText), [arcsText]);

  const computedProps = useMemo(() => {
    if (parsedPoints.length < 3) return null;
    try {
      const sec = computeAirfoilSectionFromCoords(parsedPoints, parsedArcs, closingArcId);
      const areaMm2 = Number(sec.areaMm2.toFixed(2));
      const weightKgPerM = Number((areaMm2 * 1e-6 * densityKgM3).toFixed(3));
      return { areaMm2, weightKgPerM, iMinMm4: sec.iMinMm4, iMaxMm4: sec.iMaxMm4 };
    } catch {
      return null;
    }
  }, [parsedPoints, parsedArcs, closingArcId, densityKgM3]);

  const filteredAirfoils = useMemo(
    () =>
      (catalog?.airfoils ?? []).filter(
        (a) => (a.componentType ?? "rotor") === mode || (mode === "reversor" && a.componentType === "stator")
      ),
    [catalog, mode]
  );

  const selectedAf = filteredAirfoils.find((a) => String(a.id) === comboAirfoilId);
  const selectedRt = catalog?.roots.find((r) => String(r.id) === comboRootId);
  const autoComboLabel =
    selectedAf && selectedRt ? `${selectedAf.code} / ${selectedRt.code}` : "";

  if (!open) return null;

  async function handleSaveAirfoil() {
    setFeedback(null);
    setSaving(true);
    try {
      const optNum = (raw: string) => {
        if (!raw.trim()) return null;
        const n = parseDecimal(raw);
        return Number.isFinite(n) ? n : null;
      };
      const original = filteredAirfoils.find(a=>a.id===editingAirfoilId);
      const changed = !original || JSON.stringify(original.points ?? []) !== JSON.stringify(parsedPoints)
        || JSON.stringify(original.arcs ?? []) !== JSON.stringify(parsedArcs)
        || (original.extraSpecs?.closingArcId ?? "R16") !== (closingArcId.trim() || "R16");
      if (changed && parsedPoints.length && !computedProps) throw new Error("Verifique o contorno do perfil.");
      const payloadData = {
        code: afCode.trim(),
        fullDesignation: (afDesignation || afCode).trim(),
        kind: afKind,
        componentType: mode === "reversor" ? "stator" : "rotor",
        areaMm2: changed ? computedProps?.areaMm2 ?? null : original.areaMm2,
        weightKgPerM: changed ? computedProps?.weightKgPerM ?? null : original.weightKgPerM,
        axialChordMm: optNum(axialChordMm),
        throatMm: original?.throatMm ?? null,
        trailingEdgeMm: optNum(trailingEdgeMm),
        inletAngleDeg: original?.inletAngleDeg ?? null,
        outletAngleDeg: original?.outletAngleDeg ?? null,
        points: parsedPoints.length > 0 ? parsedPoints : null,
        arcs: parsedArcs.length > 0 ? parsedArcs : null,
        extraSpecs: { ...filteredAirfoils.find(a=>a.id===editingAirfoilId)?.extraSpecs, closingArcId: closingArcId.trim() || "R16" },
      };

      const isEditing = editingAirfoilId !== null;
      const res = await fetch(
        isEditing ? `/api/v1/catalog/airfoil/${editingAirfoilId}` : "/api/v1/catalog",
        {
          method: isEditing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(isEditing ? payloadData : { kind: "airfoil", data: payloadData }),
        }
      );
      const json = (await res.json()) as { detail?: string; code?: string };
      if (!res.ok) throw new Error(json.detail ?? "Falha ao salvar perfil.");
      await onSaved();
      setFeedback({
        type: "ok",
        msg: isEditing
          ? `Perfil '${afCode.trim()}' atualizado no SQLite.`
          : `Perfil de ${mode === "reversor" ? "estator/reversor" : "rotor"} '${json.code ?? afCode.trim()}' salvo no SQLite.`,
      });
      setEditingAirfoilId(null);
      setAfCode("");
      setAfDesignation("");
      setAxialChordMm("");
      setThroatMm("");
      setTrailingEdgeMm("");
      setInletAngleDeg("");
      setOutletAngleDeg("");
      setPointsText("");
      setArcsText("");
    } catch (err) {
      setFeedback({ type: "err", msg: err instanceof Error ? err.message : "Erro ao salvar." });
    } finally {
      setSaving(false);
    }
  }

  function handleStartEditAirfoil(af: (typeof filteredAirfoils)[number]) {
    setFeedback(null);
    setEditingAirfoilId(af.id);
    setAfCode(af.code);
    setAfDesignation(af.fullDesignation ?? af.code);
    setAfKind(af.kind);
    setAxialChordMm(af.axialChordMm != null ? String(af.axialChordMm) : "");
    setTrailingEdgeMm(af.trailingEdgeMm != null ? String(af.trailingEdgeMm) : "");
    const extraClosing =
      af.extraSpecs && typeof af.extraSpecs.closingArcId === "string"
        ? af.extraSpecs.closingArcId
        : "R16";
    setClosingArcId(extraClosing);
    setPointsText(
      af.points ? af.points.map((p) => `${p.id}\t${p.x}\t${p.y}`).join("\n") : ""
    );
    setArcsText(
      af.arcs ? af.arcs.map((a) => `${a.id}\t${a.radius}\t${a.cx}\t${a.cy}`).join("\n") : ""
    );
    setReversorTab("cadastrar");
  }

  async function handleDeleteAirfoil(id: number, code: string) {
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/catalog/airfoil/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = (await res.json()) as { detail?: string };
        throw new Error(json.detail ?? "Falha ao excluir perfil.");
      }
      if (previewAirfoilId === id) setPreviewAirfoilId(null);
      setPendingDeleteId(null);
      await onSaved();
      setFeedback({ type: "ok", msg: `Perfil '${code}' excluído do SQLite.` });
    } catch (err) {
      setFeedback({ type: "err", msg: err instanceof Error ? err.message : "Erro ao excluir." });
    }
  }

  async function deleteItem(kind:"root"|"combo",id:number) {
    if(!window.confirm("Excluir este registro do catálogo?")) return;
    setSaving(true);
    try{
      const res=await fetch("/api/v1/catalog/"+kind+"/"+id,{method:"DELETE"});
      if(!res.ok)throw new Error((await res.json()).detail);
      await onSaved();
      if(kind==="root"){setRootId(0);setRootCode("");}
      else{setComboId(0);setComboRootId("");setComboAirfoilId("");}
      setFeedback({type:"ok",msg:"Registro excluído."});
    } catch(err){setFeedback({type:"err",msg:String(err)});}finally{setSaving(false);}
  }

  async function handleSaveRoot() {
    setFeedback(null);
    setSaving(true);
    try {
      const data = {
            code: rootCode.trim(),
            family: rootFamily,
            topWidthMm: parseDecimal(topWidthMm),
            neck1WidthMm: parseDecimal(neck1WidthMm),
            neck2WidthMm: neck2WidthMm.trim() ? parseDecimal(neck2WidthMm) : null,
            totalHeightMm: parseDecimal(totalHeightMm),
            flankAngleDeg: flankAngleDeg.trim() ? parseDecimal(flankAngleDeg) : null,
            grooveRoughnessRmaxUm: grooveRoughness.trim() ? parseDecimal(grooveRoughness) : null,
      };
      const res=await fetch(rootId?"/api/v1/catalog/root/"+rootId:"/api/v1/catalog",{
        method:rootId?"PATCH":"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(rootId?data:{kind:"root",data})
      });
      const json = (await res.json()) as { detail?: string; code?: string };
      if (!res.ok) throw new Error(json.detail ?? "Falha ao salvar fixação.");
      await onSaved();
      setFeedback({ type: "ok", msg: `Fixação '${json.code}' salva no SQLite.` });
      setRootId(0);setRootCode("");
    } catch (err) {
      setFeedback({ type: "err", msg: err instanceof Error ? err.message : "Erro ao salvar." });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveCombo() {
    setFeedback(null);
    setSaving(true);
    try {
      const data = {
            label: autoComboLabel,
            airfoilId: Number(comboAirfoilId),
            rootId: Number(comboRootId),
            defaultRootAxialWidthMm: comboAxialMm.trim() ? parseDecimal(comboAxialMm) : null,
      };
      const res=await fetch(comboId?"/api/v1/catalog/combo/"+comboId:"/api/v1/catalog",{
        method:comboId?"PATCH":"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(comboId?data:{kind:"combo",data})
      });
      const json = (await res.json()) as { detail?: string; label?: string };
      if (!res.ok) throw new Error(json.detail ?? "Falha ao salvar combinação.");
      await onSaved();
      setFeedback({ type: "ok", msg: `Combinação '${json.label}' salva e disponível no editor.` });
      setComboId(0);setComboAxialMm("");setComboRootId("");setComboAirfoilId("");
    } catch (err) {
      setFeedback({ type: "err", msg: err instanceof Error ? err.message : "Erro ao salvar." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay-background p-4">
      <div className="w-full max-w-3xl max-h-[92vh] min-h-115 flex flex-col overflow-visible rounded-sm border border-border bg-surface shadow-xl text-xs text-foreground">
        <div className="flex items-center justify-between border-b border-border bg-surface-2 px-4 py-2.5">
          <span className="font-bold uppercase tracking-wider text-primary">
            {mode === "material" ? "Materiais" : mode === "reversor" ? "Estator - Perfil (Diafragma)" : "Rotor - Perfil"}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xs border border-border bg-surface px-2.5 py-1 text-[11px] text-foreground hover:bg-surface-3 cursor-pointer"
          >
            Fechar
          </button>
        </div>

        {mode === "rotor" && (
          <div className="flex border-b border-border bg-surface px-4 pt-2 gap-1">
            {(
              [
                ["airfoil", "Perfil (Aerofólio)"],
                ["root", "Pé (Fixação)"],
                ["combo", "Combinações (Perfil + Pé)"],
                ["material","Materiais"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTab(key);
                  setFeedback(null);
                }}
                className={`px-3 py-1.5 font-semibold border-b-2 cursor-pointer transition-colors ${
                  activeTab === key
                    ? "border-primary-solid text-primary"
                    : "border-transparent text-neutral-muted hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {activeTab === "airfoil" && (
          <div className="flex border-b border-border bg-surface px-4 pt-2 gap-1">
            {(
              [
                ["cadastrar", editingAirfoilId ? "Editar Perfil" : "Cadastrar"],
                ["salvos", `Perfis Salvos (${filteredAirfoils.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setReversorTab(key);
                  setFeedback(null);
                  setPendingDeleteId(null);
                }}
                className={`px-3 py-1.5 font-semibold border-b-2 cursor-pointer transition-colors ${
                  reversorTab === key
                    ? "border-primary-solid text-primary"
                    : "border-transparent text-neutral-muted hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <div className="p-4 space-y-3 flex-1 overflow-y-auto">
          {feedback && (
            <div
              className={`rounded-sm border px-3 py-2 text-[11px] font-medium ${
                feedback.type === "ok"
                  ? "bg-[#def7ec] text-[#03543f] border-transparent dark:bg-[#22C55E26] dark:text-[#4ade80]"
                  : "bg-[#fee2e2] text-[#991b1b] border-transparent dark:bg-[#EF444426] dark:text-[#f87171]"
              }`}
            >
              {feedback.msg}
            </div>
          )}

          {activeTab === "material" && <MaterialEditor items={catalog?.materials??[]} onSaved={onSaved}/>}
          {activeTab === "airfoil" && reversorTab === "salvos" && (() => {
            const previewAf = filteredAirfoils.find((a) => a.id === previewAirfoilId) ?? null;
            return (
              <div className="space-y-3">
                {filteredAirfoils.length === 0 ? (
                  <div className="rounded-xs border border-border bg-surface-2 p-6 text-center text-xs text-neutral-muted">
                    Nenhum perfil salvo no banco.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xs border border-border">
                    <table className="w-full text-[11px]">
                      <thead>
                        <tr className="border-b border-border bg-surface-2 text-neutral-muted">
                          <th className="py-1.5 px-2 text-left font-semibold">Código</th>
                          <th className="py-1.5 px-2 text-left font-semibold">Designação</th>
                          <th className="py-1.5 px-2 text-right font-semibold">Corda b (mm)</th>
                          <th className="py-1.5 px-2 text-right font-semibold">Δ_kr (mm)</th>
                          <th className="py-1.5 px-2 text-center font-semibold">Pontos / Arcos</th>
                          <th className="py-1.5 px-2 text-right font-semibold">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredAirfoils.map((af) => {
                          const isSelected = previewAirfoilId === af.id;
                          const isPendingDel = pendingDeleteId === af.id;
                          return (
                            <tr
                              key={af.id}
                              onClick={() => setPreviewAirfoilId(af.id)}
                              className={`cursor-pointer transition-colors ${
                                isSelected
                                  ? "bg-primary-soft/60"
                                  : "hover:bg-surface-2"
                              }`}
                            >
                              <td className="py-1.5 px-2 font-mono font-semibold text-primary">
                                {af.code}
                              </td>
                              <td className="py-1.5 px-2 text-foreground">
                                {af.fullDesignation}
                              </td>
                              <td className="py-1.5 px-2 text-right font-mono text-neutral">
                                {af.axialChordMm != null ? af.axialChordMm.toFixed(1) : "—"}
                              </td>
                              <td className="py-1.5 px-2 text-right font-mono text-neutral">
                                {af.trailingEdgeMm != null ? af.trailingEdgeMm.toFixed(2) : "—"}
                              </td>
                              <td className="py-1.5 px-2 text-center text-neutral-muted">
                                {af.points?.length ?? 0} pts · {af.arcs?.length ?? 0} arcos
                              </td>
                              <td
                                className="py-1.5 px-2 text-right whitespace-nowrap space-x-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => setPreviewAirfoilId(af.id)}
                                  className="rounded-xs border border-border bg-surface px-1.5 py-0.5 text-[10px] hover:bg-surface-3 cursor-pointer"
                                >
                                  Ver
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStartEditAirfoil(af)}
                                  className="rounded-xs border border-border bg-surface px-1.5 py-0.5 text-[10px] text-primary hover:bg-surface-3 cursor-pointer"
                                >
                                  Editar
                                </button>
                                {isPendingDel ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteAirfoil(af.id, af.code)}
                                      className="rounded-xs bg-[#fee2e2] text-[#991b1b] dark:bg-[#EF444426] dark:text-[#f87171] px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer"
                                    >
                                      Confirmar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setPendingDeleteId(null)}
                                      className="rounded-xs border border-border bg-surface px-1.5 py-0.5 text-[10px] cursor-pointer"
                                    >
                                      Não
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setPendingDeleteId(af.id)}
                                    className="rounded-xs border border-border bg-surface px-1.5 py-0.5 text-[10px] text-[#991b1b] dark:text-[#f87171] hover:bg-surface-3 cursor-pointer"
                                  >
                                    Excluir
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {previewAf && previewAf.points && previewAf.points.length >= 3 && (
                  <AirfoilCrossSection
                    customAirfoil={{
                      code: previewAf.code,
                      points: previewAf.points,
                      arcs: previewAf.arcs ?? [],
                      closingArcId:
                        previewAf.extraSpecs &&
                        typeof previewAf.extraSpecs.closingArcId === "string"
                          ? previewAf.extraSpecs.closingArcId
                          : "R16",
                      areaMm2: previewAf.areaMm2,
                      weightKgPerM: previewAf.weightKgPerM,
                    }}
                    showR16Guide={true}
                  />
                )}
              </div>
            );
          })()}

          {activeTab === "airfoil" && reversorTab === "cadastrar" && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xs border border-border bg-surface-2 p-2">
                  <div className="space-y-1">
                    <div className="flex items-center text-[10px] font-semibold uppercase text-neutral-muted">
                      <span>Corda axial b (mm)</span>
                      <FieldHelp
                        title="Corda Axial (b)"
                        description="Dimensão intrínseca do perfil isolado no desenho. Usada automaticamente no estágio para calcular passo relativo (t/b), altura relativa (l/b) e Reynolds."
                        example="ex: 45"
                      />
                    </div>
                    <input
                      value={axialChordMm}
                      onChange={(e) => setAxialChordMm(e.target.value)}
                      placeholder="ex: 45"
                      className="h-8 w-full rounded-xs border border-border bg-surface px-2 text-xs text-foreground"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center text-[10px] font-semibold uppercase text-neutral-muted">
                      <span>Bordo de fuga Δ_kr (mm)</span>
                      <FieldHelp
                        title="Espessura do Bordo de Fuga (Δ_kr)"
                        description="Espessura do bordo de fuga no desenho do perfil. Garganta (O₁) e ângulos (α₁) dependem do estágio montado (Dm e Z₁) e são calculados na Cascata do estágio."
                        example="ex: 0,8"
                        align="right"
                      />
                    </div>
                    <input
                      value={trailingEdgeMm}
                      onChange={(e) => setTrailingEdgeMm(e.target.value)}
                      placeholder="ex: 0,8"
                      className="h-8 w-full rounded-xs border border-border bg-surface px-2 text-xs text-foreground"
                    />
                  </div>
                </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center text-[10px] font-semibold uppercase text-neutral-muted">
                    <span>Código</span>
                    <FieldHelp
                      title="Código do Perfil"
                      description="Identificador curto e único usado no banco e nos seletores de estágio (sem espaços)."
                      example="ex: 20A115, 36A115, 50A127"
                    />
                  </div>
                  <input
                    value={afCode} disabled={editingAirfoilId !== null}
                    onChange={(e) => setAfCode(e.target.value)}
                    placeholder="ex: 20A115"
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 text-xs text-foreground placeholder:text-placeholder focus:outline-none focus:border-primary-solid"
                  />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center text-[10px] font-semibold uppercase text-neutral-muted">
                    <span>Designação</span>
                    <FieldHelp
                      title="Designação"
                      description="Texto livre opcional de identificação/catálogo (não interfere no cálculo; o ângulo do perfil não precisa ser informado aqui)."
                      example="ex: 20A115"
                    />
                  </div>
                  <input
                    value={afDesignation}
                    onChange={(e) => setAfDesignation(e.target.value)}
                    placeholder="ex: 20A115"
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 text-xs text-foreground placeholder:text-placeholder focus:outline-none focus:border-primary-solid"
                  />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center text-[10px] font-semibold uppercase text-neutral-muted">
                    <span>Tipo</span>
                    <FieldHelp
                      title="Tipo de Cadastro"
                      description="Use 'Coordenadas (X, Y)' quando houver tabela de pontos do desenho; 'Paramétrico' para perfis tabulados por dimensões."
                    />
                  </div>
                  <select
                    value={afKind}
                    onChange={(e) =>
                      setAfKind(e.target.value as "airfoil_coords" | "parametric")
                    }
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 text-xs text-foreground focus:outline-none focus:border-primary-solid"
                  >
                    <option value="airfoil_coords">Coordenadas (X, Y)</option>
                    <option value="parametric">Paramétrico</option>
                  </select>
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center text-[10px] font-semibold uppercase text-neutral-muted">
                    <span className="truncate">Arco fech. / ρ (kg/m³)</span>
                    <FieldHelp
                      title="Arco de Fechamento e Densidade"
                      description="ID do arco que fecha o contorno entre o último ponto (R) e o primeiro (A), mais a densidade do aço para cálculo do peso linear (kg/m)."
                      example="R16 (ou R18) | 7850 kg/m³"
                      illustration={<ClosingArcMiniSvg />}
                      align="right"
                    />
                  </div>
                  <div className="flex gap-1 min-w-0">
                    <input
                      value={closingArcId}
                      onChange={(e) => setClosingArcId(e.target.value)}
                      className="h-8 w-14 shrink-0 rounded-xs border border-border bg-surface-2 px-1.5 font-mono text-xs text-foreground focus:outline-none focus:border-primary-solid"
                      title="ID do arco de fechamento (ex.: R16, R18)"
                    />
                    <input
                      type="number"
                      value={densityKgM3}
                      onChange={(e) => setDensityKgM3(Number(e.target.value) || 7850)}
                      className="h-8 flex-1 min-w-0 rounded-xs border border-border bg-surface-2 px-1.5 font-mono text-xs text-right text-foreground focus:outline-none focus:border-primary-solid"
                      title="Densidade do aço (kg/m³)"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center text-[10px] font-semibold uppercase text-neutral-muted">
                    <span>
                      Pontos (ID X Y — Excel) [{parsedPoints.length}]
                    </span>
                    <FieldHelp
                      title="Tabela de Pontos"
                      description="Cole 3 colunas por linha (ID, X e Y em mm). Aceita TAB/espaço e vírgula ou ponto decimal."
                      example={"A  0,078  -9,703\nB  0,200  -9,995"}
                      illustration={<AirfoilPointsMiniSvg />}
                    />
                  </div>
                  <textarea
                    rows={6}
                    value={pointsText}
                    onChange={(e) => setPointsText(e.target.value)}
                    placeholder={"A\t0,097\t-12,129\nB\t0,250\t-12,494"}
                    className="w-full rounded-xs border border-border bg-surface-2 p-2 font-mono text-[11px] text-foreground placeholder:text-placeholder focus:outline-none focus:border-primary-solid"
                  />
                </div>

                <div className="space-y-1 min-w-0">
                  <div className="flex items-center text-[10px] font-semibold uppercase text-neutral-muted">
                    <span>
                      Arcos (ID R CX CY — opcional) [{parsedArcs.length}]
                    </span>
                    <FieldHelp
                      title="Tabela de Arcos"
                      description="Cole 4 colunas por linha (ID, Raio R, Centro X/I e Centro Y/J em mm). Necessário para desenhar e calcular o arco de fechamento corretamente."
                      example="R16  13,437  -6,835  1,820"
                      illustration={<ClosingArcMiniSvg />}
                    />
                  </div>
                  <textarea
                    rows={6}
                    value={arcsText}
                    onChange={(e) => setArcsText(e.target.value)}
                    placeholder={"R16\t16,797\t-8,544\t2,275"}
                    className="w-full rounded-xs border border-border bg-surface-2 p-2 font-mono text-[11px] text-foreground placeholder:text-placeholder focus:outline-none focus:border-primary-solid"
                  />
                </div>
              </div>

              {computedProps && (
                <div className="rounded-xs border border-border bg-surface-2 px-3 py-2 flex flex-wrap gap-4 font-mono text-[11px] text-foreground">
                  <span>
                    Área (Green): <strong>{computedProps.areaMm2} mm²</strong>
                  </span>
                  <span>
                    Peso linear: <strong>{computedProps.weightKgPerM} kg/m</strong>
                  </span>
                  <span>
                    I_min: <strong>{computedProps.iMinMm4.toFixed(0)} mm⁴</strong>
                  </span>
                </div>
              )}

              {parsedPoints.length >= 3 && (
                <AirfoilCrossSection
                  customAirfoil={{
                    code: afCode.trim() || "PREVIEW",
                    points: parsedPoints,
                    arcs: parsedArcs,
                    closingArcId,
                    areaMm2: computedProps?.areaMm2 ?? null,
                    weightKgPerM: computedProps?.weightKgPerM ?? null,
                  }}
                  showR16Guide={true}
                />
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                {parsedPoints.length >= 3 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const csv = exportProfileToCsv({
                          code: afCode.trim() || "PERFIL",
                          points: parsedPoints,
                          arcs: parsedArcs.map((a) => ({
                            id: a.id,
                            r: a.radius,
                            cx: a.cx,
                            cy: a.cy,
                          })),
                        });
                        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `${afCode.trim() || "perfil"}.csv`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="rounded-xs border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary cursor-pointer"
                    >
                      Exportar CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const dxf = exportProfileToDxf({
                          code: afCode.trim() || "PERFIL",
                          points: parsedPoints,
                          arcs: parsedArcs.map((a) => ({
                            id: a.id,
                            r: a.radius,
                            cx: a.cx,
                            cy: a.cy,
                          })),
                        });
                        const blob = new Blob([dxf], { type: "application/dxf;charset=utf-8;" });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `${afCode.trim() || "perfil"}.dxf`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="rounded-xs border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary cursor-pointer"
                    >
                      Exportar DXF
                    </button>
                  </>
                )}
                <button
                  type="button"
                  disabled={saving || !afCode.trim()}
                  onClick={handleSaveAirfoil}
                  className="bg-primary-solid hover:bg-primary-strong disabled:opacity-50 text-primary-on font-semibold px-4 py-1.5 rounded-xs cursor-pointer"
                >
                  {saving ? "Salvando..." : "Salvar Perfil no Banco"}
                </button>
              </div>
            </div>
          )}

          {activeTab === "root" && <div className="flex gap-3">
            <select className="bg-surface-2 border border-border p-1" value={rootId} onChange={e=>{
              const r=catalog?.roots.find(r=>r.id===Number(e.target.value));
              setRootId(r?.id??0);setRootCode(r?.code??"");setRootFamily(r?.family??"HG");
              setTopWidthMm(String(r?.topWidthMm??20));setNeck1WidthMm(String(r?.neck1WidthMm??11));setNeck2WidthMm(String(r?.neck2WidthMm??""));
              setTotalHeightMm(String(r?.totalHeightMm??24));setFlankAngleDeg(String(r?.flankAngleDeg??""));setGrooveRoughness(String(r?.grooveRoughnessRmaxUm??""));
            }}><option value={0}>Novo pé</option>{catalog?.roots.map(r=><option key={r.id} value={r.id}>{r.code}</option>)}</select>
            {!!rootId && <button disabled={saving} onClick={()=>void deleteItem("root",rootId)}>Excluir</button>}
          </div>}
          {activeTab === "root" && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center text-[10px] font-semibold uppercase text-neutral-muted">
                    <span>Código</span>
                    <FieldHelp
                      title="Código do Pé"
                      description="Identificador único usado no banco (dt_blade_roots) e nas combinações com perfis."
                      example="ex: HG-20, TB25, TB32, ST20,2"
                    />
                  </div>
                  <input
                    disabled={!!rootId} value={rootCode}
                    onChange={(e) => setRootCode(e.target.value)}
                    placeholder="ex: HG-25 ou TB50"
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 text-xs text-foreground placeholder:text-placeholder focus:outline-none focus:border-primary-solid"
                  />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center text-[10px] font-semibold uppercase text-neutral-muted">
                    <span>Família</span>
                    <FieldHelp
                      title="Família da Fixação"
                      description="HG: cabeça-de-martelo / T simples (1 pescoço). TB: pinheiro de 2 dentes (2 pescoços). CUSTOM: geometrias especiais como garfo/cavalete (ST20,2)."
                    />
                  </div>
                  <select
                    disabled={!!rootId} value={rootFamily}
                    onChange={(e) => setRootFamily(e.target.value as "HG" | "TB" | "CUSTOM")}
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 text-xs text-foreground focus:outline-none focus:border-primary-solid"
                  >
                    <option value="HG">HG (Martelo / Gancho)</option>
                    <option value="TB">TB (Pinheiro)</option>
                    <option value="CUSTOM">CUSTOM</option>
                  </select>
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center text-[10px] font-semibold uppercase text-neutral-muted">
                    <span className="truncate">Larg. Topo (mm)</span>
                    <FieldHelp
                      title="Largura Nominal / Topo"
                      description="Largura externa principal do pé na vista frontal. Em TB corresponde à cota nominal (ex.: 25 h6, 32 h6); em HG-20, à largura da base/cabeça (20 mm)."
                      example="ex: 20 | 25 | 32 | 40"
                      illustration={<RootTopWidthMiniSvg />}
                      align="right"
                    />
                  </div>
                  <input
                    value={topWidthMm}
                    onChange={(e) => setTopWidthMm(e.target.value)}
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 font-mono text-xs text-right text-foreground focus:outline-none focus:border-primary-solid"
                  />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center text-[10px] font-semibold uppercase text-neutral-muted">
                    <span className="truncate">Altura Total (mm)</span>
                    <FieldHelp
                      title="Altura Total do Pé (H)"
                      description="Distância vertical entre a face superior de transição do aerofólio e a base inferior do pé."
                      example="HG-20: 24 | TB25: 27,1 | ST20,2: 31,5"
                      illustration={<RootHeightMiniSvg />}
                      align="right"
                    />
                  </div>
                  <input
                    value={totalHeightMm}
                    onChange={(e) => setTotalHeightMm(e.target.value)}
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 font-mono text-xs text-right text-foreground focus:outline-none focus:border-primary-solid"
                  />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center text-[10px] font-semibold uppercase text-neutral-muted">
                    <span className="truncate">Pescoço 1 (mm)</span>
                    <FieldHelp
                      title="Pescoço Superior (Seção Crítica)"
                      description="Menor largura resistente à tração no pescoço superior (ou pescoço único no HG). Em TB é o 1º pescoço logo abaixo do topo."
                      example="HG-20: 11 | TB25: 15 | TB32: 19,2"
                      illustration={<RootNecksMiniSvg />}
                    />
                  </div>
                  <input
                    value={neck1WidthMm}
                    onChange={(e) => setNeck1WidthMm(e.target.value)}
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 font-mono text-xs text-right text-foreground focus:outline-none focus:border-primary-solid"
                  />
                </div>
                {rootFamily !== "HG" && (
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center text-[10px] font-semibold uppercase text-neutral-muted">
                      <span className="truncate">Pescoço 2 (mm)</span>
                      <FieldHelp
                        title="Pescoço Inferior (opcional)"
                        description="Usado em pés de 2 dentes (família TB) para a largura do 2º pescoço. Deixe em branco para HG ou perfis de pescoço único."
                        example="TB25: 8,75 | TB32: 11,2"
                        illustration={<RootNecksMiniSvg />}
                      />
                    </div>
                    <input
                      value={neck2WidthMm}
                      onChange={(e) => setNeck2WidthMm(e.target.value)}
                      className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 font-mono text-xs text-right text-foreground focus:outline-none focus:border-primary-solid"
                    />
                  </div>
                )}
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center text-[10px] font-semibold uppercase text-neutral-muted">
                    <span className="truncate">Ângulo Flanco (°)</span>
                    <FieldHelp
                      title="Ângulo do Flanco / Ombro"
                      description="Inclinação das faces de apoio em relação à vertical/horizontal, em graus decimais (ex.: 22°14' = 22,23°)."
                      example="TB25/TB32: 14 | HG-20: 22,23"
                      illustration={<RootFlankAngleMiniSvg />}
                      align="right"
                    />
                  </div>
                  <input
                    value={flankAngleDeg}
                    onChange={(e) => setFlankAngleDeg(e.target.value)}
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 font-mono text-xs text-right text-foreground focus:outline-none focus:border-primary-solid"
                  />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center text-[10px] font-semibold uppercase text-neutral-muted">
                    <span className="truncate">Rugos. Rmax (µm)</span>
                    <FieldHelp
                      title="Acabamento nos Entalhes"
                      description="Rugosidade máxima especificada no desenho para os entalhes/raios de alívio (opcional)."
                      example="TB32: 16 µm | HG-20: 3,2 µm"
                      align="right"
                    />
                  </div>
                  <input
                    value={grooveRoughness}
                    onChange={(e) => setGrooveRoughness(e.target.value)}
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 font-mono text-xs text-right text-foreground focus:outline-none focus:border-primary-solid"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving || !rootCode.trim()}
                  onClick={handleSaveRoot}
                  className="bg-primary-solid hover:bg-primary-strong disabled:opacity-50 text-primary-on font-semibold px-4 py-1.5 rounded-xs cursor-pointer"
                >
                  {saving ? "Salvando..." : "Salvar Fixação no Banco"}
                </button>
              </div>
            </div>
          )}

          {activeTab === "combo" && <div className="flex gap-3">
            <select className="bg-surface-2 border border-border p-1" value={comboId} onChange={e=>{
              const c=catalog?.combos.find(c=>c.id===Number(e.target.value));
              setComboId(c?.id??0);setComboAirfoilId(String(c?.airfoilId??""));setComboRootId(String(c?.rootId??""));setComboAxialMm(String(c?.defaultRootAxialWidthMm??""));
            }}><option value={0}>Nova combinação</option>{catalog?.combos.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select>
            {!!comboId && <button disabled={saving} onClick={()=>void deleteItem("combo",comboId)}>Excluir</button>}
          </div>}
          {activeTab === "combo" && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <label className="space-y-1 min-w-0">
                  <span className="block text-[10px] font-semibold uppercase text-neutral-muted">
                    Perfil (Aerofólio)
                  </span>
                  <select
                    value={comboAirfoilId}
                    onChange={(e) => setComboAirfoilId(e.target.value)}
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 text-xs text-foreground focus:outline-none focus:border-primary-solid"
                  >
                    <option value="">Selecione...</option>
                    {filteredAirfoils.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 min-w-0">
                  <span className="block text-[10px] font-semibold uppercase text-neutral-muted">
                    Pé (Fixação)
                  </span>
                  <select
                    value={comboRootId}
                    onChange={(e) => setComboRootId(e.target.value)}
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 text-xs text-foreground focus:outline-none focus:border-primary-solid"
                  >
                    <option value="">Selecione...</option>
                    {(catalog?.roots ?? []).map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.code}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 min-w-0">
                  <span className="block text-[10px] font-semibold uppercase text-neutral-muted truncate">
                    Larg. axial padrão (mm)
                  </span>
                  <input
                    value={comboAxialMm}
                    onChange={(e) => setComboAxialMm(e.target.value)}
                    placeholder="Opcional"
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 font-mono text-xs text-right text-foreground placeholder:text-placeholder focus:outline-none focus:border-primary-solid"
                  />
                </label>
              </div>
              {autoComboLabel && (
                <div className="text-[11px] text-neutral-muted">
                  Rótulo gerado: <strong className="font-mono text-foreground">{autoComboLabel}</strong>
                </div>
              )}
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving || !autoComboLabel}
                  onClick={handleSaveCombo}
                  className="bg-primary-solid hover:bg-primary-strong disabled:opacity-50 text-primary-on font-semibold px-4 py-1.5 rounded-xs cursor-pointer"
                >
                  {saving ? "Salvando..." : "Salvar Combinação"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
