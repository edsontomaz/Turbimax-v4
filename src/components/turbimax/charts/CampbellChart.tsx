"use client";

import { useMemo } from "react";

import {
  computeCampbellSuggestion,
  type CampbellResult,
} from "@/lib/turbine/campbell";

export interface CampbellChartProps {
  data: CampbellResult;
  nominalRpm: number;
  tripRpm: number;
  /** Permite exibir/ocultar NPF mesmo quando presente em `curve` (padrão: true) */
  showNpf?: boolean;
}

const HARMONIC_KEYS = ["1EO", "2EO", "3EO", "4EO", "5EO", "6EO"] as const;

const STATUS_BADGE = {
  ok: "bg-[#def7ec] text-[#03543f] border-transparent dark:bg-[#22C55E26] dark:text-[#4ade80] rounded-full px-2.5",
  warning: "bg-[#fef3c7] text-[#92400e] border-transparent dark:bg-[#f59e0b26] dark:text-[#fbbf24] rounded-full px-2.5",
  fail: "bg-[#fee2e2] text-[#991b1b] border-transparent dark:bg-[#EF444426] dark:text-[#f87171] rounded-full px-2.5",
} as const;

const STATUS_LABEL = {
  ok: "OK",
  warning: "Atenção",
  fail: "Risco",
} as const;

export function CampbellChart({
  data,
  nominalRpm,
  tripRpm,
  showNpf = true,
}: CampbellChartProps) {
  const width = 680;
  const height = 340;
  const pad = { top: 24, right: 64, bottom: 44, left: 60 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const chart = useMemo(() => {
    const pts = data.curve;
    if (pts.length === 0) return null;

    const maxRpm = Math.max(...pts.map((p) => p.rpm), tripRpm, 1);
    const hasNpf = showNpf && pts.some((p) => p.npfHz !== undefined);

    const maxF1 = Math.max(...pts.map((p) => p.f1MaxDynamicHz), 1);
    const max6EO = Math.max(...pts.map((p) => p.harmonicsHz["6EO"] ?? 0), 1);
    const maxNpf = hasNpf ? Math.max(...pts.map((p) => p.npfHz ?? 0), 0) : 0;

    const baseMaxHz = Math.max(maxF1, max6EO) * 1.15;
    const yMaxHz =
      hasNpf && maxNpf <= baseMaxHz * 2.2 ? Math.max(baseMaxHz, maxNpf * 1.05) : baseMaxHz;

    const x = (rpm: number) => pad.left + (rpm / maxRpm) * plotW;
    const y = (hz: number) => pad.top + plotH - (hz / yMaxHz) * plotH;

    const makePath = (getter: (p: (typeof pts)[number]) => number | undefined) =>
      pts
        .map((p) => {
          const val = getter(p);
          return val !== undefined ? `${x(p.rpm).toFixed(1)} ${y(val).toFixed(1)}` : null;
        })
        .filter((s): s is string => s !== null)
        .map((coord, i) => `${i === 0 ? "M" : "L"} ${coord}`)
        .join(" ");

    const xTicks = 6;
    const yTicks = 5;

    return {
      maxRpm,
      yMaxHz,
      hasNpf,
      npfClipped: hasNpf && maxNpf > yMaxHz,
      maxNpf,
      x,
      y,
      f1MinPath: makePath((p) => p.f1MinDynamicHz),
      f1MaxPath: makePath((p) => p.f1MaxDynamicHz),
      harmonics: HARMONIC_KEYS.filter(
        (k) => pts[pts.length - 1].harmonicsHz[k] !== undefined
      ).map((key) => {
        const endHz = pts[pts.length - 1].harmonicsHz[key];
        return {
          key,
          x1: x(0),
          y1: y(0),
          x2: x(maxRpm),
          y2: y(endHz),
          labelHz: endHz,
        };
      }),
      npfLine: hasNpf
        ? {
            x1: x(0),
            y1: y(0),
            x2: x(maxRpm),
            y2: y(pts[pts.length - 1].npfHz ?? 0),
          }
        : null,
      xTickValues: Array.from({ length: xTicks + 1 }, (_, i) => (maxRpm * i) / xTicks),
      yTickValues: Array.from({ length: yTicks + 1 }, (_, i) => (yMaxHz * i) / yTicks),
    };
  }, [data.curve, plotH, plotW, showNpf, tripRpm]);

  if (!chart) return null;

  const criticalRisks = [...data.risksAtNominal]
    .sort((a, b) => a.marginPct - b.marginPct);

  return (
    <div className="bg-surface border border-border rounded-[3px] overflow-hidden text-xs">
      <div className="px-3 py-1.5 bg-surface-2 border-b border-border flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-foreground">
            Diagrama de Campbell — {data.stageName}
          </span>
          <span className="ml-2 font-mono text-[10px] text-neutral-muted">
            1F_min: {data.f1MinNominalHz.toFixed(0)} Hz · 1F_max: {data.f1MaxNominalHz.toFixed(0)}{" "}
            Hz
          </span>
        </div>
        <span className="font-mono text-[10px] text-neutral-muted">
          Faixa: {nominalRpm.toFixed(0)}–{tripRpm.toFixed(0)} rpm
        </span>
      </div>

      <div className="p-2.5">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full rounded-xs border border-border bg-surface-2"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <clipPath id={`campbell-clip-${data.stageName}`}>
              <rect x={pad.left} y={pad.top} width={plotW} height={plotH} />
            </clipPath>
          </defs>

          {chart.yTickValues.map((hz) => (
            <g key={`y-${hz}`}>
              <line
                x1={pad.left}
                y1={chart.y(hz)}
                x2={pad.left + plotW}
                y2={chart.y(hz)}
                stroke="#e2e8f0"
                strokeOpacity={0.6}
                strokeWidth={1}
              />
              <text
                x={pad.left - 8}
                y={chart.y(hz) + 3.5}
                textAnchor="end"
                fontSize={10}
                fill="#64748b"
                fontFamily="monospace"
              >
                {hz.toFixed(0)}
              </text>
            </g>
          ))}

          {chart.xTickValues.map((rpm) => (
            <g key={`x-${rpm}`}>
              <line
                x1={chart.x(rpm)}
                y1={pad.top}
                x2={chart.x(rpm)}
                y2={pad.top + plotH}
                stroke="#e2e8f0"
                strokeOpacity={0.6}
                strokeWidth={1}
              />
              <text
                x={chart.x(rpm)}
                y={pad.top + plotH + 15}
                textAnchor="middle"
                fontSize={10}
                fill="#64748b"
                fontFamily="monospace"
              >
                {rpm.toFixed(0)}
              </text>
            </g>
          ))}

          <g clipPath={`url(#campbell-clip-${data.stageName})`}>
            <rect
              x={chart.x(nominalRpm)}
              y={pad.top}
              width={Math.max(chart.x(tripRpm) - chart.x(nominalRpm), 1)}
              height={plotH}
              fill="#bae6fd"
              fillOpacity={0.35}
            />
            <line
              x1={chart.x(nominalRpm)}
              y1={pad.top}
              x2={chart.x(nominalRpm)}
              y2={pad.top + plotH}
              stroke="#0284c7"
              strokeWidth={1.3}
              strokeDasharray="4 3"
            />
            <line
              x1={chart.x(tripRpm)}
              y1={pad.top}
              x2={chart.x(tripRpm)}
              y2={pad.top + plotH}
              stroke="#dc2626"
              strokeWidth={1.2}
              strokeDasharray="4 3"
            />

            {chart.harmonics.map((h) => (
              <line
                key={h.key}
                x1={h.x1}
                y1={h.y1}
                x2={h.x2}
                y2={h.y2}
                stroke="#94a3b8"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            ))}

            {chart.npfLine && (
              <line
                x1={chart.npfLine.x1}
                y1={chart.npfLine.y1}
                x2={chart.npfLine.x2}
                y2={chart.npfLine.y2}
                stroke="#f97316"
                strokeWidth={1.5}
                strokeDasharray="6 3"
              />
            )}

            <path d={chart.f1MinPath} fill="none" stroke="#0f766e" strokeWidth={2.2} />
            <path d={chart.f1MaxPath} fill="none" stroke="#1d4ed8" strokeWidth={2.2} />
          </g>

          {chart.harmonics.map((h) => {
            const ly = chart.y(Math.min(h.labelHz, chart.yMaxHz));
            if (h.labelHz > chart.yMaxHz * 1.02) return null;
            return (
              <text
                key={`lbl-${h.key}`}
                x={pad.left + plotW + 6}
                y={ly + 3}
                fontSize={9.5}
                fill="#64748b"
                fontFamily="monospace"
              >
                {h.key}
              </text>
            );
          })}

          <rect
            x={pad.left}
            y={pad.top}
            width={plotW}
            height={plotH}
            fill="none"
            stroke="#94a3b8"
            strokeWidth={1}
          />

          <text
            x={pad.left + plotW / 2}
            y={height - 10}
            textAnchor="middle"
            fontSize={11}
            fill="#475569"
          >
            Rotação [rpm]
          </text>
          <text
            x={16}
            y={pad.top + plotH / 2}
            textAnchor="middle"
            fontSize={11}
            fill="#475569"
            transform={`rotate(-90 16 ${pad.top + plotH / 2})`}
          >
            Frequência [Hz]
          </text>
        </svg>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-neutral-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-[#0f766e]" /> 1F_min (I_min)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-[#1d4ed8]" /> 1F_max (I_max)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t border-dashed border-[#64748b]" /> 1EO–6EO
          </span>
          {chart.hasNpf && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t-2 border-dashed border-[#f97316]" /> NPF
              {chart.npfClipped ? ` (fora da escala, até ${chart.maxNpf.toFixed(0)} Hz)` : ""}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-3 rounded-xs border border-[#7dd3fc] bg-[#bae6fd]/60" />{" "}
            Nominal–Trip
          </span>
        </div>

        {criticalRisks.length > 0 && (
          <div className="mt-3 overflow-x-auto border-t border-border pt-2">
            <div className="mb-1 text-[11px] font-medium text-neutral">
              Menores margens de separação em {nominalRpm.toFixed(0)} rpm
            </div>
            <table className="w-full border-collapse text-left font-mono text-[10.5px]">
              <thead>
                <tr className="border-b border-border text-neutral-muted">
                  <th className="py-1 pr-2">Modo</th>
                  <th className="py-1 pr-2">Excitação</th>
                  <th className="py-1 pr-2 text-right">f_exc (Hz)</th>
                  <th className="py-1 pr-2 text-right">f_nat (Hz)</th>
                  <th className="py-1 pr-2 text-right">Margem</th>
                  <th className="py-1 text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {criticalRisks.map((r) => (
                  <tr
                    key={`${r.mode}-${r.excitationLabel}`}
                    className="border-b border-border last:border-0"
                  >
                    <td className="py-1 pr-2 text-foreground">{r.mode}</td>
                    <td className="py-1 pr-2 text-neutral">
                      {r.excitationLabel}
                    </td>
                    <td className="py-1 pr-2 text-right">{r.excitationHz.toFixed(1)}</td>
                    <td className="py-1 pr-2 text-right">{r.naturalHz.toFixed(1)}</td>
                    <td className="py-1 pr-2 text-right">{r.marginPct.toFixed(1)}%</td>
                    <td className="py-1 text-right">
                      <span
                        className={`rounded-xs border px-1.5 py-0.5 text-[9.5px] font-semibold ${STATUS_BADGE[r.status]}`}
                      >
                        {STATUS_LABEL[r.status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {(() => {
              const sug = computeCampbellSuggestion({
                nominalRpm,
                tripRpm,
                f1MinHz: data.f1MinNominalHz,
                f1MaxHz: data.f1MaxNominalHz,
                risks: data.risksAtNominal,
              });
              if (!sug) return null;
              return (
                <div className="mt-2 rounded-xs border border-[#f59e0b]/40 bg-[#fffbeb] dark:bg-[#451a03]/30 px-2.5 py-1.5 text-[11px] text-[#92400e] dark:text-[#fcd34d]">
                  {sug.message}
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
