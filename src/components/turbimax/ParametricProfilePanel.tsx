"use client";

import React, { useMemo, useState } from "react";
import type { FullTurbineResponse } from "@/types/turbine";
import type { ParametricProfileResult } from "@/lib/turbine/parametricProfile";

interface ParametricProfilePanelProps {
  stages: FullTurbineResponse["stages"];
  defaultStageGlobal?: number;
  onCatalogSaved?: () => void;
}

export function ParametricProfilePanel({
  stages,
  defaultStageGlobal,
  onCatalogSaved,
}: ParametricProfilePanelProps) {
  const [open, setOpen] = useState(false);
  const [stageGlobal, setStageGlobal] = useState<number>(
    defaultStageGlobal ?? stages[0]?.stage_global ?? 1
  );
  const [componentType, setComponentType] = useState<"rotor" | "stator">("rotor");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [profileCode, setProfileCode] = useState("");
  const [result, setResult] = useState<ParametricProfileResult | null>(null);
  const [dxfContent, setDxfContent] = useState<string | null>(null);

  const selectedStage = useMemo(
    () => stages.find((s) => s.stage_global === stageGlobal) ?? stages[0],
    [stages, stageGlobal]
  );

  async function handleGenerate() {
    if (!selectedStage) return;
    setLoading(true);
    setError(null);
    setSaveMessage(null);
    try {
      const isRotor = componentType === "rotor";
      const dMeanM = Math.max(0.15, selectedStage.d_mean_m || 0.6);
      const bladeHeightM = Math.max(0.01, (selectedStage.l2_mm || 40) / 1000);
      const inletAngleDeg = isRotor
        ? Math.max(15, Math.min(145, selectedStage.beta1_deg || 35))
        : 90;
      const outletAngleDeg = isRotor
        ? Math.max(12, Math.min(60, selectedStage.beta2_deg || 24))
        : Math.max(10, Math.min(45, selectedStage.alpha1_deg || 16));
      const flowVelocityMs = isRotor
        ? Math.max(30, selectedStage.w2_m_s || selectedStage.c1_m_s || 220)
        : Math.max(30, selectedStage.c1_m_s || 260);
      const mach = isRotor ? selectedStage.mach2 ?? 0.5 : selectedStage.mach1 ?? 0.6;
      // Kinematic viscosity estimate ν = μ / ρ (typical steam μ ≈ 1.8e-5 Pa·s)
      const pPa = Math.max(5e3, selectedStage.inletStaticPa ?? (selectedStage.P_out_bar || 10) * 1e5);
      const tK = Math.max(320, selectedStage.inletStaticK ?? (selectedStage.T_out_c || 250) + 273.15);
      const rhoApprox = pPa / (461.5 * tK);
      const kinematicViscosity = Math.max(1e-7, 1.8e-5 / Math.max(0.05, rhoApprox));

      const res = await fetch("/api/v1/turbine/parametric-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          componentType,
          dMeanM,
          bladeHeightM,
          inletAngleDeg,
          outletAngleDeg,
          flowVelocityMs,
          kinematicViscosity,
          mach,
          trailingEdgeMm: 0.6,
          leadingEdgeRadiusMm: 1.5,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.detail || "Falha ao gerar perfil paramétrico.");
      }
      const generated = json.result as ParametricProfileResult;
      setResult(generated);
      setDxfContent(json.dxfContent as string);
      const tag = componentType === "rotor" ? "R" : "S";
      setProfileCode(
        `PAR-E${selectedStage.stage_global}-${tag}${Math.round(generated.chordAxialMm)}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao gerar perfil.");
    } finally {
      setLoading(false);
    }
  }

  function handleDownloadDxf() {
    if (!dxfContent || !selectedStage) return;
    const blob = new Blob([dxfContent], { type: "application/dxf;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `E${selectedStage.stage_global}_${componentType}_parametrico.dxf`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSaveToCatalog() {
    if (!result) return;
    const code = profileCode.trim();
    if (!code) {
      setError("Informe um código para salvar no catálogo.");
      return;
    }
    setSaving(true);
    setError(null);
    setSaveMessage(null);
    try {
      const weightKgPerM = Number(((result.sectionProps.areaMm2 * 1e-6) * 7750).toFixed(4));
      const res = await fetch("/api/v1/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "airfoil",
          data: {
            code,
            fullDesignation: `${code} (Paramétrico ${componentType === "rotor" ? "Rotor" : "Estator"})`,
            kind: "airfoil_coords",
            componentType,
            areaMm2: result.sectionProps.areaMm2,
            weightKgPerM,
            axialChordMm: result.chordAxialMm,
            throatMm: result.throatMm,
            trailingEdgeMm: result.trailingEdgeMm,
            inletAngleDeg: result.inletMetalAngleDeg,
            outletAngleDeg: result.outletAngleDeg,
            points: result.points,
            extraSpecs: {
              source: "parametric_generator",
              bladeCountZ: result.bladeCountZ,
              pitchMm: result.pitchMm,
              staggerDeg: result.staggerDeg,
              estimatedLossZeta: result.estimatedLossZeta,
            },
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.detail || "Falha ao salvar perfil no catálogo.");
      }
      setSaveMessage(`Perfil '${json.code}' salvo no catálogo (dt_airfoils).`);
      onCatalogSaved?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar no catálogo.");
    } finally {
      setSaving(false);
    }
  }

  const svgData = useMemo(() => {
    if (!result || result.points.length === 0) return null;
    const xs = result.points.map((p) => p.x);
    const ys = result.points.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const pad = Math.max(2, (maxX - minX) * 0.12);
    const vbX = minX - pad;
    const vbY = -(maxY + pad);
    const vbW = Math.max(10, maxX - minX + 2 * pad);
    const vbH = Math.max(10, maxY - minY + 2 * pad);

    const profilePath =
      result.points
        .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${(-p.y).toFixed(2)}`)
        .join(" ") + " Z";
    const camberPath = result.camberPoints
      .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${(-p.y).toFixed(2)}`)
      .join(" ");

    return { viewBox: `${vbX.toFixed(2)} ${vbY.toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}`, profilePath, camberPath };
  }, [result]);

  if (!stages.length) return null;

  return (
    <div className="inline-block">
      <button
        type="button"
        onClick={() => {
          if (!open && defaultStageGlobal != null) {
            setStageGlobal(defaultStageGlobal);
          }
          setOpen((v) => !v);
        }}
        className="rounded-xs border border-border bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-primary cursor-pointer"
        title="Gerar perfil paramétrico otimizado por menor perda (ζ) com exportação DXF R12 e salvamento no catálogo"
      >
        Gerar Perfil Paramétrico (DXF / CFD)
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-sm border border-border bg-surface p-4 shadow-xl text-foreground">
            <div className="flex items-center justify-between border-b border-border pb-2 mb-3">
              <div>
                <h3 className="text-sm font-semibold">Gerador Paramétrico de Perfis (DXF / CFD)</h3>
                <p className="text-[11px] text-neutral-muted">
                  Otimiza corda axial b, passo relativo t/b e número de palhetas Z pela menor perda total ζ.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-xs border border-border px-2 py-0.5 text-xs text-neutral hover:text-foreground cursor-pointer"
              >
                Fechar
              </button>
            </div>

            <div className="flex flex-wrap items-end gap-2 mb-3">
              <label className="flex flex-col text-[11px] text-neutral">
                <span>Estágio</span>
                <select
                  value={stageGlobal}
                  onChange={(e) => setStageGlobal(Number(e.target.value))}
                  className="mt-0.5 rounded-xs border border-border bg-surface-2 px-2 py-1 text-xs text-foreground"
                >
                  {stages.map((s) => (
                    <option key={s.stage_global} value={s.stage_global}>
                      E{s.stage_global} (Dm {(s.d_mean_m * 1000).toFixed(0)} mm, h {s.l2_mm.toFixed(1)} mm)
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col text-[11px] text-neutral">
                <span>Componente</span>
                <select
                  value={componentType}
                  onChange={(e) => setComponentType(e.target.value as "rotor" | "stator")}
                  className="mt-0.5 rounded-xs border border-border bg-surface-2 px-2 py-1 text-xs text-foreground"
                >
                  <option value="rotor">Rotor</option>
                  <option value="stator">Estator</option>
                </select>
              </label>

              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading}
                className="rounded-xs bg-primary-solid px-3 py-1 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {loading ? "Otimizando..." : "Otimizar Perfil"}
              </button>
            </div>

            {error && (
              <div className="mb-3 rounded-xs border border-red-500/40 bg-red-500/10 px-2.5 py-1.5 text-[11px] text-red-600 dark:text-red-400">
                {error}
              </div>
            )}
            {saveMessage && (
              <div className="mb-3 rounded-xs border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-700 dark:text-emerald-300">
                {saveMessage}
              </div>
            )}

            {result && svgData && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 border-t border-border pt-3">
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <div className="rounded-xs bg-surface-2 p-1.5 border border-border">
                      <span className="text-neutral-muted block">Corda axial (b)</span>
                      <span className="font-mono font-semibold">{result.chordAxialMm.toFixed(2)} mm</span>
                    </div>
                    <div className="rounded-xs bg-surface-2 p-1.5 border border-border">
                      <span className="text-neutral-muted block">Palhetas (Z)</span>
                      <span className="font-mono font-semibold">{result.bladeCountZ}</span>
                    </div>
                    <div className="rounded-xs bg-surface-2 p-1.5 border border-border">
                      <span className="text-neutral-muted block">Garganta (O)</span>
                      <span className="font-mono font-semibold">{result.throatMm.toFixed(2)} mm</span>
                    </div>
                    <div className="rounded-xs bg-surface-2 p-1.5 border border-border">
                      <span className="text-neutral-muted block">Âng. entrada (β₁sk)</span>
                      <span className="font-mono font-semibold">{result.inletMetalAngleDeg.toFixed(1)}°</span>
                    </div>
                    <div className="rounded-xs bg-surface-2 p-1.5 border border-border">
                      <span className="text-neutral-muted block">Bordo fuga (Δ_kr)</span>
                      <span className="font-mono font-semibold">{result.trailingEdgeMm.toFixed(2)} mm</span>
                    </div>
                    <div className="rounded-xs bg-surface-2 p-1.5 border border-border">
                      <span className="text-neutral-muted block">Perda est. (ζ)</span>
                      <span className="font-mono font-semibold">{(result.estimatedLossZeta * 100).toFixed(2)}%</span>
                    </div>
                    <div className="rounded-xs bg-surface-2 p-1.5 border border-border">
                      <span className="text-neutral-muted block">Área seção</span>
                      <span className="font-mono font-semibold">{result.sectionProps.areaMm2.toFixed(1)} mm²</span>
                    </div>
                    <div className="rounded-xs bg-surface-2 p-1.5 border border-border">
                      <span className="text-neutral-muted block">Reynolds (Re)</span>
                      <span className="font-mono font-semibold">{(result.reynoldsNumber / 1e5).toFixed(2)}×10⁵</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleDownloadDxf}
                      className="rounded-xs border border-border bg-surface-2 px-2.5 py-1 text-[11px] font-medium hover:border-primary cursor-pointer"
                    >
                      Baixar DXF R12
                    </button>
                    <input
                      type="text"
                      value={profileCode}
                      onChange={(e) => setProfileCode(e.target.value)}
                      placeholder="Código do perfil"
                      className="w-32 rounded-xs border border-border bg-surface-2 px-2 py-1 text-[11px] font-mono text-foreground"
                    />
                    <button
                      type="button"
                      onClick={handleSaveToCatalog}
                      disabled={saving}
                      className="rounded-xs bg-primary-solid px-2.5 py-1 text-[11px] font-medium text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      {saving ? "Salvando..." : "Salvar no Catálogo"}
                    </button>
                  </div>
                </div>

                <div className="rounded-xs border border-border bg-surface-2 p-2 flex flex-col items-center justify-center">
                  <svg
                    viewBox={svgData.viewBox}
                    className="w-full h-44"
                    preserveAspectRatio="xMidYMid meet"
                  >
                    <path
                      d={svgData.profilePath}
                      fill="rgba(0, 87, 157, 0.18)"
                      stroke="#00579d"
                      strokeWidth="0.6"
                    />
                    <path
                      d={svgData.camberPath}
                      fill="none"
                      stroke="#e67e22"
                      strokeWidth="0.4"
                      strokeDasharray="1.2 1.0"
                    />
                  </svg>
                  <span className="text-[10px] text-neutral-muted mt-1">
                    Contorno 2D ({result.points.length} pts) · Linha média (camber) · t/b = {result.pitchToChord.toFixed(2)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
