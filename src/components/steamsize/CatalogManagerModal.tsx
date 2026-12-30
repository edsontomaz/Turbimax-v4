"use client";

import { useMemo, useState } from "react";

import {
  type CatalogSnapshot,
  computeAirfoilSectionFromCoords,
  type ProfileArc,
  type ProfilePoint,
} from "@/lib/turbine";

import { AirfoilCrossSection } from "../turbimax/charts/AirfoilCrossSection";

interface Props {
  open: boolean;
  onClose: () => void;
  catalog: CatalogSnapshot | null;
  onSaved: () => Promise<void>;
}

type TabKey = "airfoil" | "root" | "combo";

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

export function CatalogManagerModal({ open, onClose, catalog, onSaved }: Props) {
  const [tab, setTab] = useState<TabKey>("airfoil");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  // Aba 1 — Perfil
  const [afCode, setAfCode] = useState("");
  const [afDesignation, setAfDesignation] = useState("");
  const [afKind, setAfKind] = useState<"airfoil_coords" | "parametric">("airfoil_coords");
  const [closingArcId, setClosingArcId] = useState("R16");
  const [densityKgM3, setDensityKgM3] = useState(7850);
  const [pointsText, setPointsText] = useState("");
  const [arcsText, setArcsText] = useState("");

  // Aba 2 — Pé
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

  const selectedAf = catalog?.airfoils.find((a) => String(a.id) === comboAirfoilId);
  const selectedRt = catalog?.roots.find((r) => String(r.id) === comboRootId);
  const autoComboLabel =
    selectedAf && selectedRt ? `${selectedAf.code} / ${selectedRt.code}` : "";

  if (!open) return null;

  async function handleSaveAirfoil() {
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch("/api/v1/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "airfoil",
          data: {
            code: afCode.trim(),
            fullDesignation: (afDesignation || afCode).trim(),
            kind: afKind,
            areaMm2: computedProps?.areaMm2 ?? null,
            weightKgPerM: computedProps?.weightKgPerM ?? null,
            points: parsedPoints.length > 0 ? parsedPoints : null,
            arcs: parsedArcs.length > 0 ? parsedArcs : null,
            extraSpecs: { closingArcId: closingArcId.trim() || "R16" },
          },
        }),
      });
      const json = (await res.json()) as { detail?: string; code?: string };
      if (!res.ok) throw new Error(json.detail ?? "Falha ao salvar perfil.");
      await onSaved();
      setFeedback({ type: "ok", msg: `Perfil '${json.code}' salvo no SQLite.` });
      setAfCode("");
      setAfDesignation("");
      setPointsText("");
      setArcsText("");
    } catch (err) {
      setFeedback({ type: "err", msg: err instanceof Error ? err.message : "Erro ao salvar." });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveRoot() {
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch("/api/v1/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "root",
          data: {
            code: rootCode.trim(),
            family: rootFamily,
            topWidthMm: parseDecimal(topWidthMm),
            neck1WidthMm: parseDecimal(neck1WidthMm),
            neck2WidthMm: neck2WidthMm.trim() ? parseDecimal(neck2WidthMm) : null,
            totalHeightMm: parseDecimal(totalHeightMm),
            flankAngleDeg: flankAngleDeg.trim() ? parseDecimal(flankAngleDeg) : null,
            grooveRoughnessRmaxUm: grooveRoughness.trim() ? parseDecimal(grooveRoughness) : null,
          },
        }),
      });
      const json = (await res.json()) as { detail?: string; code?: string };
      if (!res.ok) throw new Error(json.detail ?? "Falha ao salvar fixação.");
      await onSaved();
      setFeedback({ type: "ok", msg: `Fixação '${json.code}' salva no SQLite.` });
      setRootCode("");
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
      const res = await fetch("/api/v1/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "combo",
          data: {
            label: autoComboLabel,
            airfoilId: Number(comboAirfoilId),
            rootId: Number(comboRootId),
            defaultRootAxialWidthMm: comboAxialMm.trim() ? parseDecimal(comboAxialMm) : null,
          },
        }),
      });
      const json = (await res.json()) as { detail?: string; label?: string };
      if (!res.ok) throw new Error(json.detail ?? "Falha ao salvar combinação.");
      await onSaved();
      setFeedback({ type: "ok", msg: `Combinação '${json.label}' salva e disponível no editor.` });
      setComboAxialMm("");
    } catch (err) {
      setFeedback({ type: "err", msg: err instanceof Error ? err.message : "Erro ao salvar." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay-background p-4">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto overflow-x-hidden rounded-sm border border-border bg-surface shadow-xl text-xs text-foreground">
        <div className="flex items-center justify-between border-b border-border bg-surface-2 px-4 py-2.5">
          <span className="font-bold uppercase tracking-wider text-primary">
            Catálogo SQLite — Cadastro Rápido (+ Perfil / Pé)
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xs border border-border bg-surface px-2.5 py-1 text-[11px] text-foreground hover:bg-surface-3 cursor-pointer"
          >
            Fechar
          </button>
        </div>

        <div className="flex border-b border-border bg-surface px-4 pt-2 gap-1">
          {(
            [
              ["airfoil", "Perfil (Aerofólio)"],
              ["root", "Pé (Fixação)"],
              ["combo", "Combinações (Perfil + Pé)"],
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
                tab === key
                  ? "border-primary-solid text-primary"
                  : "border-transparent text-neutral-muted hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-4 space-y-3">
          {feedback && (
            <div
              className={`rounded-xs border px-3 py-2 text-[11px] font-medium ${
                feedback.type === "ok"
                  ? "bg-positive-soft border-positive-strong text-positive"
                  : "bg-negative-soft border-negative-strong text-negative"
              }`}
            >
              {feedback.msg}
            </div>
          )}

          {tab === "airfoil" && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <label className="space-y-1 min-w-0">
                  <span className="block text-[10px] font-semibold uppercase text-neutral-muted">
                    Código
                  </span>
                  <input
                    value={afCode}
                    onChange={(e) => setAfCode(e.target.value)}
                    placeholder="ex: 20A115"
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 text-xs text-foreground placeholder:text-placeholder focus:outline-none focus:border-primary-solid"
                  />
                </label>
                <label className="space-y-1 min-w-0">
                  <span className="block text-[10px] font-semibold uppercase text-neutral-muted">
                    Designação
                  </span>
                  <input
                    value={afDesignation}
                    onChange={(e) => setAfDesignation(e.target.value)}
                    placeholder="ex: 20A115/78°R"
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 text-xs text-foreground placeholder:text-placeholder focus:outline-none focus:border-primary-solid"
                  />
                </label>
                <label className="space-y-1 min-w-0">
                  <span className="block text-[10px] font-semibold uppercase text-neutral-muted">
                    Tipo
                  </span>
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
                </label>
                <label className="space-y-1 min-w-0">
                  <span className="block text-[10px] font-semibold uppercase text-neutral-muted truncate">
                    Arco fech. / ρ (kg/m³)
                  </span>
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
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="space-y-1 min-w-0">
                  <span className="block text-[10px] font-semibold uppercase text-neutral-muted">
                    Pontos (ID X Y — colar do Excel, vírgula ou ponto) [{parsedPoints.length}]
                  </span>
                  <textarea
                    rows={6}
                    value={pointsText}
                    onChange={(e) => setPointsText(e.target.value)}
                    placeholder={"A\t0,097\t-12,129\nB\t0,250\t-12,494"}
                    className="w-full rounded-xs border border-border bg-surface-2 p-2 font-mono text-[11px] text-foreground placeholder:text-placeholder focus:outline-none focus:border-primary-solid"
                  />
                </label>

                <label className="space-y-1 min-w-0">
                  <span className="block text-[10px] font-semibold uppercase text-neutral-muted">
                    Arcos (ID R CX CY — opcional) [{parsedArcs.length}]
                  </span>
                  <textarea
                    rows={6}
                    value={arcsText}
                    onChange={(e) => setArcsText(e.target.value)}
                    placeholder={"R16\t16,797\t-8,544\t2,275"}
                    className="w-full rounded-xs border border-border bg-surface-2 p-2 font-mono text-[11px] text-foreground placeholder:text-placeholder focus:outline-none focus:border-primary-solid"
                  />
                </label>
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

              <div className="flex justify-end">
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

          {tab === "root" && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <label className="space-y-1 min-w-0">
                  <span className="block text-[10px] font-semibold uppercase text-neutral-muted">
                    Código
                  </span>
                  <input
                    value={rootCode}
                    onChange={(e) => setRootCode(e.target.value)}
                    placeholder="ex: HG-25 ou TB50"
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 text-xs text-foreground placeholder:text-placeholder focus:outline-none focus:border-primary-solid"
                  />
                </label>
                <label className="space-y-1 min-w-0">
                  <span className="block text-[10px] font-semibold uppercase text-neutral-muted">
                    Família
                  </span>
                  <select
                    value={rootFamily}
                    onChange={(e) => setRootFamily(e.target.value as "HG" | "TB" | "CUSTOM")}
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 text-xs text-foreground focus:outline-none focus:border-primary-solid"
                  >
                    <option value="HG">HG (Martelo / Gancho)</option>
                    <option value="TB">TB (Pinheiro)</option>
                    <option value="CUSTOM">CUSTOM</option>
                  </select>
                </label>
                <label className="space-y-1 min-w-0">
                  <span className="block text-[10px] font-semibold uppercase text-neutral-muted truncate">
                    Larg. Topo (mm)
                  </span>
                  <input
                    value={topWidthMm}
                    onChange={(e) => setTopWidthMm(e.target.value)}
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 font-mono text-xs text-right text-foreground focus:outline-none focus:border-primary-solid"
                  />
                </label>
                <label className="space-y-1 min-w-0">
                  <span className="block text-[10px] font-semibold uppercase text-neutral-muted truncate">
                    Altura Total (mm)
                  </span>
                  <input
                    value={totalHeightMm}
                    onChange={(e) => setTotalHeightMm(e.target.value)}
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 font-mono text-xs text-right text-foreground focus:outline-none focus:border-primary-solid"
                  />
                </label>
                <label className="space-y-1 min-w-0">
                  <span className="block text-[10px] font-semibold uppercase text-neutral-muted truncate">
                    Pescoço 1 (mm)
                  </span>
                  <input
                    value={neck1WidthMm}
                    onChange={(e) => setNeck1WidthMm(e.target.value)}
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 font-mono text-xs text-right text-foreground focus:outline-none focus:border-primary-solid"
                  />
                </label>
                {rootFamily !== "HG" && (
                  <label className="space-y-1 min-w-0">
                    <span className="block text-[10px] font-semibold uppercase text-neutral-muted truncate">
                      Pescoço 2 (mm)
                    </span>
                    <input
                      value={neck2WidthMm}
                      onChange={(e) => setNeck2WidthMm(e.target.value)}
                      className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 font-mono text-xs text-right text-foreground focus:outline-none focus:border-primary-solid"
                    />
                  </label>
                )}
                <label className="space-y-1 min-w-0">
                  <span className="block text-[10px] font-semibold uppercase text-neutral-muted truncate">
                    Ângulo Flanco (°)
                  </span>
                  <input
                    value={flankAngleDeg}
                    onChange={(e) => setFlankAngleDeg(e.target.value)}
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 font-mono text-xs text-right text-foreground focus:outline-none focus:border-primary-solid"
                  />
                </label>
                <label className="space-y-1 min-w-0">
                  <span className="block text-[10px] font-semibold uppercase text-neutral-muted truncate">
                    Rugos. Rmax (µm)
                  </span>
                  <input
                    value={grooveRoughness}
                    onChange={(e) => setGrooveRoughness(e.target.value)}
                    className="h-8 w-full min-w-0 rounded-xs border border-border bg-surface-2 px-2 font-mono text-xs text-right text-foreground focus:outline-none focus:border-primary-solid"
                  />
                </label>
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

          {tab === "combo" && (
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
                    {(catalog?.airfoils ?? []).map((a) => (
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
