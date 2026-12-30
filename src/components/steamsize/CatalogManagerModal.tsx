"use client";

import { useMemo, useState } from "react";

import {
  type CatalogSnapshot,
  computeAirfoilSectionFromCoords,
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
      <div className="w-full max-w-3xl max-h-[92vh] min-h-115 flex flex-col overflow-visible rounded-sm border border-border bg-surface shadow-xl text-xs text-foreground">
        <div className="flex items-center justify-between border-b border-border bg-surface-2 px-4 py-2.5">
          <span className="font-bold uppercase tracking-wider text-primary">
            Cadastro +Perfil / Pé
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

        <div className="p-4 space-y-3 flex-1">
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
                    value={afCode}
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
                    value={rootCode}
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
                    value={rootFamily}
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
