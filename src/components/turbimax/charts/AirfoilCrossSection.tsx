"use client";

import { useMemo } from "react";

import {
  computeAirfoilSectionFromCoords,
  getAirfoilByCode,
  getClosingArcIdForAirfoil,
  getSerieASectionProperties,
  PROFILE_20A115,
  PROFILE_25A115,
  PROFILE_32A115,
  PROFILE_36A115,
  PROFILE_50A127,
  type AirfoilProfile50A127Spec,
  type Profile20A115Spec,
  type Profile25A115Spec,
  type Profile32A115Spec,
  type Profile36A115Spec,
  type ProfileArc,
  type ProfilePoint,
} from "@/lib/turbine";

export type AirfoilCode = string;

export interface CustomAirfoilPreview {
  code: string;
  points: readonly ProfilePoint[];
  arcs: readonly ProfileArc[];
  closingArcId?: string;
  areaMm2?: number | null;
  weightKgPerM?: number | null;
}

const AIRFOIL_MAP: Partial<
  Record<
    string,
    | Profile20A115Spec
    | Profile25A115Spec
    | Profile32A115Spec
    | Profile36A115Spec
    | AirfoilProfile50A127Spec
  >
> = {
  "20A115": PROFILE_20A115,
  "25A115": PROFILE_25A115,
  "32A115": PROFILE_32A115,
  "36A115": PROFILE_36A115,
  "50A127": PROFILE_50A127,
};

/**
 * Calcula os flags (largeArc, sweep) de um arco SVG indo de P1 -> P2
 * ao redor do centro C, no sistema de coordenadas do SVG (Y invertido).
 */
function computeSvgArcFlags(
  p1x: number,
  p1y: number,
  p2x: number,
  p2y: number,
  cx: number,
  cy: number
): { largeArc: 0 | 1; sweep: 0 | 1 } {
  const v1x = p1x - cx;
  const v1y = p1y - cy;
  const v2x = p2x - cx;
  const v2y = p2y - cy;

  const cross = v1x * v2y - v1y * v2x;
  const dot = v1x * v2x + v1y * v2y;

  const sweep: 0 | 1 = cross >= 0 ? 1 : 0;
  const largeArc: 0 | 1 =
    dot < 0 && Math.abs(Math.atan2(Math.abs(cross), dot)) > Math.PI ? 1 : 0;

  return { largeArc, sweep };
}

export function AirfoilCrossSection({
  code,
  customAirfoil,
  showPoints = true,
  showR16Guide = false,
}: {
  code?: AirfoilCode;
  customAirfoil?: CustomAirfoilPreview;
  showPoints?: boolean;
  showR16Guide?: boolean;
}) {
  const dynamic = code ? getAirfoilByCode(code) : undefined;
  const airfoil = customAirfoil
    ? customAirfoil
    : dynamic && dynamic.points && dynamic.points.length >= 3
      ? {
          code: dynamic.code,
          points: dynamic.points,
          arcs: dynamic.arcs ?? [],
          closingArcId: getClosingArcIdForAirfoil(dynamic),
          areaMm2: dynamic.areaMm2,
          weightKgPerM: dynamic.weightKgPerM,
        }
      : code
        ? AIRFOIL_MAP[code]
        : undefined;

  const geom = useMemo(() => {
    if (!airfoil || airfoil.points.length < 3) return null;

    const xs = airfoil.points.map((p) => p.x);
    const ys = airfoil.points.map((p) => -p.y);

    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const pad = 2.5;
    const viewBox = `${minX - pad} ${minY - pad} ${maxX - minX + pad * 2} ${maxY - minY + pad * 2}`;

    const first = airfoil.points[0];
    const last = airfoil.points[airfoil.points.length - 1];
    const closingArcId =
      "closingArcId" in airfoil && airfoil.closingArcId ? airfoil.closingArcId : "R16";
    const arcR16 = airfoil.arcs.find((a) => a.id === closingArcId);

    const computedArea =
      "areaMm2" in airfoil && typeof airfoil.areaMm2 === "number"
        ? airfoil.areaMm2
        : customAirfoil
          ? Number(
              computeAirfoilSectionFromCoords(
                airfoil.points,
                airfoil.arcs,
                closingArcId
              ).areaMm2.toFixed(1)
            )
          : code
            ? Number(getSerieASectionProperties(code).areaMm2.toFixed(1))
            : 0;
    const areaMm2 = computedArea;
    const weightKgPerM =
      "weightKgPerM" in airfoil && typeof airfoil.weightKgPerM === "number"
        ? airfoil.weightKgPerM
        : Number((areaMm2 * 1e-6 * 7850).toFixed(2));

    let pathD = airfoil.points
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${-p.y}`)
      .join(" ");

    if (arcR16 && first && last) {
      const { largeArc, sweep } = computeSvgArcFlags(
        last.x,
        -last.y,
        first.x,
        -first.y,
        arcR16.cx,
        -arcR16.cy
      );
      pathD += ` A ${arcR16.radius} ${arcR16.radius} 0 ${largeArc} ${sweep} ${first.x} ${-first.y} Z`;
    }

    return {
      viewBox,
      pathD,
      r16: arcR16,
      ptA: first,
      ptQ: last,
      minX,
      maxX,
      minY,
      maxY,
      areaMm2,
      weightKgPerM,
    };
  }, [airfoil, code]);

  if (!airfoil || !geom) return null;

  return (
    <div className="bg-surface border border-border rounded-[3px] overflow-hidden">
      <div className="px-3 py-1.5 bg-surface-2 border-b border-border flex items-center justify-between text-[11px]">
        <span className="font-bold uppercase tracking-wider text-foreground">
          Seção do Perfil {airfoil.code}
        </span>
        <span className="font-mono text-[10px] text-neutral-muted">
          Área: {geom.areaMm2} mm² · Peso: {geom.weightKgPerM} kg/m
        </span>
      </div>

      <div className="p-2">
        <svg
          viewBox={geom.viewBox}
          className="h-56 w-full rounded-xs border border-border bg-surface-2"
          preserveAspectRatio="xMidYMid meet"
        >
          <line
            x1={geom.minX - 2}
            y1={0}
            x2={geom.maxX + 2}
            y2={0}
            stroke="#cbd5e1"
            strokeWidth={0.12}
            strokeDasharray="0.5 0.5"
          />
          <line
            x1={0}
            y1={geom.minY - 2}
            x2={0}
            y2={geom.maxY + 2}
            stroke="#cbd5e1"
            strokeWidth={0.12}
            strokeDasharray="0.5 0.5"
          />

          {showR16Guide && geom.r16 && geom.ptA && geom.ptQ && (
            <g opacity={0.55}>
              <circle
                cx={geom.r16.cx}
                cy={-geom.r16.cy}
                r={geom.r16.radius}
                fill="none"
                stroke="#0284c7"
                strokeWidth={0.1}
                strokeDasharray="0.4 0.4"
              />
              <line
                x1={geom.r16.cx}
                y1={-geom.r16.cy}
                x2={geom.ptA.x}
                y2={-geom.ptA.y}
                stroke="#0284c7"
                strokeWidth={0.1}
                strokeDasharray="0.3 0.3"
              />
              <line
                x1={geom.r16.cx}
                y1={-geom.r16.cy}
                x2={geom.ptQ.x}
                y2={-geom.ptQ.y}
                stroke="#0284c7"
                strokeWidth={0.1}
                strokeDasharray="0.3 0.3"
              />
            </g>
          )}

          <path
            d={geom.pathD}
            fill="#e0f2fe"
            fillOpacity={0.7}
            stroke="#0f172a"
            strokeWidth={0.35}
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {showPoints &&
            airfoil.points.map((p) => (
              <g key={p.id}>
                <circle cx={p.x} cy={-p.y} r={0.26} fill="#0284c7" />
                <text
                  x={p.x + 0.4}
                  y={-p.y + 0.25}
                  fontSize={0.95}
                  fill="#64748b"
                  fontFamily="monospace"
                >
                  {p.id}
                </text>
              </g>
            ))}
        </svg>

        <div className="mt-1 text-[10px] text-neutral-muted">
          Seção fechada (mm): extradorso pelos pontos A–Q e intradorso pelo arco R16
          {geom.r16 ? ` (R = ${geom.r16.radius} mm)` : ""}.
        </div>
      </div>
    </div>
  );
}
