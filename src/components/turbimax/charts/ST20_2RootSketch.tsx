"use client";

import React, { useMemo } from "react";

import { FIXATION_ST20_2, type FixationST20_2Spec } from "@/lib/turbine/fixationsST20_2";

export interface ST20_2RootSketchProps {
  spec?: FixationST20_2Spec;
  showDimensions?: boolean;
  /** Largura axial opcional [mm] para exibir no cabeçalho */
  rootAxialWidthMm?: number;
}

export function ST20_2RootSketch({
  spec = FIXATION_ST20_2,
  showDimensions = true,
  rootAxialWidthMm,
}: ST20_2RootSketchProps) {
  const geom = useMemo(() => {
    const xOut = spec.topWidthMm / 2; // 10.1
    const yBot = spec.totalHeightMm; // 31.5
    const c = spec.bottomChamfer.sizeMm; // 2.0
    const yChamfer = yBot - c; // 29.5
    const xChamferIn = xOut - c; // 8.1

    const xSlotUp = spec.upperSlotWidthMm / 2; // 3.075
    const xSlotLow = spec.lowerSlotWidthMm / 2; // 4.075
    const ySlotTop = spec.topBridgeHeightMm; // 5.0
    const yStep = yBot - spec.lowerSlotDepthMm; // 16.5

    const rUp = Math.min(
      spec.radii.upperSlotCorner,
      xSlotUp,
      spec.slotTotalDepthMm - spec.lowerSlotDepthMm
    );
    const rStep = Math.min(spec.radii.stepCorner, xSlotLow - xSlotUp + 0.6);

    const yHeadTop = -2.2;
    const xHeadIn = xOut - 1.2;

    const pathD = [
      `M ${-xHeadIn} ${yHeadTop}`,
      `L ${xHeadIn} ${yHeadTop}`,
      `L ${xHeadIn} -0.6`,
      `Q ${xHeadIn} 0 ${xOut} 0`,
      `L ${xOut} ${yChamfer}`,
      `L ${xChamferIn} ${yBot}`,
      `L ${xSlotLow} ${yBot}`,
      `L ${xSlotLow} ${yStep + rStep}`,
      `Q ${xSlotLow} ${yStep} ${xSlotUp} ${yStep}`,
      `L ${xSlotUp} ${ySlotTop + rUp}`,
      `A ${rUp} ${rUp} 0 0 0 ${xSlotUp - rUp} ${ySlotTop}`,
      `L ${-(xSlotUp - rUp)} ${ySlotTop}`,
      `A ${rUp} ${rUp} 0 0 0 ${-xSlotUp} ${ySlotTop + rUp}`,
      `L ${-xSlotUp} ${yStep}`,
      `Q ${-xSlotLow} ${yStep} ${-xSlotLow} ${yStep + rStep}`,
      `L ${-xSlotLow} ${yBot}`,
      `L ${-xChamferIn} ${yBot}`,
      `L ${-xOut} ${yChamfer}`,
      `L ${-xOut} 0`,
      `Q ${-xHeadIn} 0 ${-xHeadIn} -0.6`,
      "Z",
    ].join(" ");

    return {
      pathD,
      xOut,
      xChamferIn,
      xSlotUp,
      xSlotLow,
      ySlotTop,
      yStep,
      yChamfer,
      yBot,
      yHeadTop,
    };
  }, [spec]);

  return (
    <div className="rounded-[3px] border border-border bg-surface p-3">
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="font-semibold text-foreground">
          Fixação {spec.code} (Garfo / Cavalete)
        </span>
        <span className="font-mono text-[11px] text-neutral-muted">
          {spec.topWidthMm} mm · H = {spec.totalHeightMm} mm
          {rootAxialWidthMm ? ` · L_ax = ${rootAxialWidthMm} mm` : ""}
        </span>
      </div>

      <svg
        viewBox="-23 -6 46 45"
        className="h-56 w-full rounded border border-border bg-surface-2"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <pattern
            id="st20-2-hatch"
            width="2.2"
            height="2.2"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="2.2" stroke="#64748b" strokeWidth="0.32" />
          </pattern>
        </defs>

        <path
          d={geom.pathD}
          fill="#e2e8f0"
          stroke="#0f172a"
          strokeWidth={0.42}
          strokeLinejoin="round"
        />
        <path d={geom.pathD} fill="url(#st20-2-hatch)" opacity={0.45} />

        <line
          x1={0}
          y1={geom.yHeadTop - 2.0}
          x2={0}
          y2={geom.yBot + 3.2}
          stroke="#0284c7"
          strokeWidth={0.18}
          strokeDasharray="1.8 0.8 0.4 0.8"
        />

        {showDimensions && (
          <g fontFamily="monospace" fontSize={1.45} fill="#334155">
            <line x1={-18.8} y1={0} x2={-18.8} y2={geom.yBot} stroke="#475569" strokeWidth={0.16} />
            <line x1={-geom.xOut} y1={0} x2={-19.5} y2={0} stroke="#94a3b8" strokeWidth={0.12} />
            <line
              x1={-geom.xChamferIn}
              y1={geom.yBot}
              x2={-19.5}
              y2={geom.yBot}
              stroke="#94a3b8"
              strokeWidth={0.12}
            />
            <text
              x={-19.9}
              y={geom.yBot / 2}
              textAnchor="middle"
              transform={`rotate(-90 -19.9 ${geom.yBot / 2})`}
              fontWeight="600"
            >
              {spec.totalHeightMm}
            </text>

            <line
              x1={-15.2}
              y1={0}
              x2={-15.2}
              y2={geom.ySlotTop}
              stroke="#64748b"
              strokeWidth={0.14}
            />
            <line
              x1={-geom.xSlotUp}
              y1={geom.ySlotTop}
              x2={-15.8}
              y2={geom.ySlotTop}
              stroke="#94a3b8"
              strokeWidth={0.12}
            />
            <text
              x={-16.2}
              y={geom.ySlotTop / 2 + 0.4}
              textAnchor="middle"
              fontSize={1.25}
              transform={`rotate(-90 -16.2 ${geom.ySlotTop / 2 + 0.4})`}
            >
              {spec.topBridgeHeightMm}
            </text>

            <line
              x1={-15.2}
              y1={geom.ySlotTop}
              x2={-15.2}
              y2={geom.yBot}
              stroke="#64748b"
              strokeWidth={0.14}
            />
            <text
              x={-16.2}
              y={(geom.ySlotTop + geom.yBot) / 2}
              textAnchor="middle"
              fontSize={1.25}
              transform={`rotate(-90 -16.2 ${(geom.ySlotTop + geom.yBot) / 2})`}
            >
              {spec.slotTotalDepthMm}
            </text>

            <line
              x1={-12.2}
              y1={geom.yStep}
              x2={-12.2}
              y2={geom.yBot}
              stroke="#0f766e"
              strokeWidth={0.16}
            />
            <line
              x1={-geom.xSlotLow}
              y1={geom.yStep}
              x2={-12.8}
              y2={geom.yStep}
              stroke="#94a3b8"
              strokeWidth={0.12}
            />
            <text
              x={-13.1}
              y={(geom.yStep + geom.yBot) / 2}
              textAnchor="middle"
              fontSize={1.25}
              fill="#0f766e"
              fontWeight="600"
              transform={`rotate(-90 -13.1 ${(geom.yStep + geom.yBot) / 2})`}
            >
              {spec.lowerSlotDepthMm}
            </text>

            <line
              x1={-geom.xOut}
              y1={10.2}
              x2={-geom.xSlotUp}
              y2={10.2}
              stroke="#0f766e"
              strokeWidth={0.16}
            />
            <rect
              x={-9.6}
              y={8.0}
              width={5.4}
              height={1.9}
              fill="#f8fafc"
              fillOpacity={0.92}
              rx={0.25}
            />
            <text x={-6.9} y={9.4} textAnchor="middle" fontSize={1.2} fill="#0f766e" fontWeight="600">
              {spec.upperSideWallMm}
            </text>

            <line
              x1={-geom.xSlotUp}
              y1={13.5}
              x2={geom.xSlotUp}
              y2={13.5}
              stroke="#0284c7"
              strokeWidth={0.15}
            />
            <rect
              x={-2.5}
              y={11.5}
              width={5.0}
              height={1.8}
              fill="#f8fafc"
              fillOpacity={0.92}
              rx={0.25}
            />
            <text x={0} y={12.85} textAnchor="middle" fontSize={1.15} fill="#0284c7" fontWeight="600">
              {spec.upperSlotWidthMm}
            </text>

            <line
              x1={-geom.xSlotLow}
              y1={geom.yBot + 2.4}
              x2={geom.xSlotLow}
              y2={geom.yBot + 2.4}
              stroke="#475569"
              strokeWidth={0.15}
            />
            <line
              x1={-geom.xSlotLow}
              y1={geom.yBot}
              x2={-geom.xSlotLow}
              y2={geom.yBot + 2.9}
              stroke="#94a3b8"
              strokeWidth={0.12}
            />
            <line
              x1={geom.xSlotLow}
              y1={geom.yBot}
              x2={geom.xSlotLow}
              y2={geom.yBot + 2.9}
              stroke="#94a3b8"
              strokeWidth={0.12}
            />
            <text x={0} y={geom.yBot + 4.1} textAnchor="middle" fontSize={1.25}>
              {spec.lowerSlotWidthMm}
            </text>

            <line
              x1={-geom.xOut}
              y1={geom.yBot + 5.7}
              x2={geom.xOut}
              y2={geom.yBot + 5.7}
              stroke="#475569"
              strokeWidth={0.16}
            />
            <line
              x1={-geom.xOut}
              y1={geom.yChamfer}
              x2={-geom.xOut}
              y2={geom.yBot + 6.2}
              stroke="#94a3b8"
              strokeWidth={0.12}
            />
            <line
              x1={geom.xOut}
              y1={geom.yChamfer}
              x2={geom.xOut}
              y2={geom.yBot + 6.2}
              stroke="#94a3b8"
              strokeWidth={0.12}
            />
            <text x={0} y={geom.yBot + 7.4} textAnchor="middle" fontWeight="600">
              {spec.topWidthMm}
            </text>

            <text x={11.8} y={7.2} fontSize={1.25} fill="#0284c7" fontWeight="600">
              R{spec.radii.upperSlotCorner.toFixed(2)}
            </text>
            <line
              x1={geom.xSlotUp - 0.3}
              y1={geom.ySlotTop + 0.5}
              x2={11.4}
              y2={6.8}
              stroke="#0284c7"
              strokeWidth={0.13}
            />

            <text x={11.8} y={17.2} fontSize={1.25} fill="#0284c7" fontWeight="600">
              R{spec.radii.stepCorner.toFixed(2)}
            </text>
            <line
              x1={geom.xSlotLow - 0.2}
              y1={geom.yStep + 0.4}
              x2={11.4}
              y2={16.8}
              stroke="#0284c7"
              strokeWidth={0.13}
            />

            <text x={11.8} y={geom.yChamfer + 1.4} fontSize={1.2} fill="#475569">
              {spec.bottomChamfer.sizeMm}×{spec.bottomChamfer.angleDeg}°
            </text>
          </g>
        )}
      </svg>

      <div className="mt-1.5 text-[10px] text-neutral-muted">
        Croqui frontal simétrico (mm) — rasgo escalonado ({spec.upperSlotWidthMm} /{" "}
        {spec.lowerSlotWidthMm} mm), degrau {spec.slotStepWidthMm} mm e chanfros{" "}
        {spec.bottomChamfer.sizeMm}×{spec.bottomChamfer.angleDeg}°.
      </div>
    </div>
  );
}
