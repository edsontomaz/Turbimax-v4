"use client";

import React, { useMemo } from "react";

import { FIXATION_TB40_50A127, type FixationTB40Spec } from "@/lib/turbine/fixationsTB40";

export interface TB40RootSketchProps {
  spec?: FixationTB40Spec;
  showDimensions?: boolean;
  rootAxialWidthMm?: number;
}

export function TB40RootSketch({
  spec = FIXATION_TB40_50A127,
  showDimensions = true,
  rootAxialWidthMm,
}: TB40RootSketchProps) {
  const geom = useMemo(() => {
    const flankRad = (spec.flankAngleDeg * Math.PI) / 180;
    const cosF = Math.cos(flankRad);
    const sinF = Math.sin(flankRad);

    const xTop = spec.topWidthMm / 2; // 20.0
    const xNeck1 = spec.neck1WidthMm / 2; // 12.0
    const xNeck2 = spec.neck2WidthMm / 2; // 7.0
    const xTooth2 = spec.tooth2OuterWidthMm / 2; // 14.77
    const xBottom = spec.bottomFlatWidthMm / 2; // 6.76

    const yTooth1 = spec.tooth1OffsetYMm; // 12.75
    const dyTooth = spec.toothThicknessMm * cosF; // ~6.676
    const dxTooth = spec.toothThicknessMm * sinF; // ~1.664

    const yTooth1Bot = yTooth1 + dyTooth; // ~19.43
    const xTooth1Bot = xTop - dxTooth; // ~18.34

    const yTooth2 = yTooth1 + spec.toothPitchYMm; // 33.19
    const yTooth2Bot = yTooth2 + dyTooth; // ~39.87
    const xTooth2Bot = xTooth2 - dxTooth; // ~13.11

    const yBot = spec.totalHeightMm; // 43.6
    const yHeadTop = -3.4;

    const yNeck1 = yTooth1 - 3.6;
    const yNeck2 = yTooth2 - 4.6;

    const pathD = [
      `M ${-xTop} ${yHeadTop}`,
      `L ${xTop} ${yHeadTop}`,
      `L ${xTop} 0`,
      `Q ${xNeck1 + 1.6} 4.1 ${xNeck1} ${yNeck1}`,
      `Q ${xNeck1} ${yTooth1 - 1.4} ${xTop} ${yTooth1}`,
      `L ${xTooth1Bot} ${yTooth1Bot}`,
      `Q ${xNeck2 + 3.5} ${yTooth1Bot + 3.2} ${xNeck2} ${yNeck2}`,
      `Q ${xNeck2} ${yTooth2 - 1.1} ${xTooth2} ${yTooth2}`,
      `L ${xTooth2Bot} ${yTooth2Bot}`,
      `L ${xBottom} ${yBot}`,
      `L ${-xBottom} ${yBot}`,
      `L ${-xTooth2Bot} ${yTooth2Bot}`,
      `L ${-xTooth2} ${yTooth2}`,
      `Q ${-xNeck2} ${yTooth2 - 1.1} ${-xNeck2} ${yNeck2}`,
      `Q ${-(xNeck2 + 3.5)} ${yTooth1Bot + 3.2} ${-xTooth1Bot} ${yTooth1Bot}`,
      `L ${-xTop} ${yTooth1}`,
      `Q ${-xNeck1} ${yTooth1 - 1.4} ${-xNeck1} ${yNeck1}`,
      `Q ${-(xNeck1 + 1.6)} 4.1 ${-xTop} 0`,
      "Z",
    ].join(" ");

    return {
      pathD,
      xTop,
      xNeck1,
      xNeck2,
      xBottom,
      yTooth1,
      yTooth2,
      yNeck1,
      yNeck2,
      yBot,
      yHeadTop,
    };
  }, [spec]);

  return (
    <div className="rounded-[3px] border border-gray-300 dark:border-[#303842] bg-white dark:bg-[#1c2127] p-3">
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="font-semibold text-gray-800 dark:text-gray-200">
          Fixação {spec.code} (Pinheiro 2 dentes)
        </span>
        <span className="font-mono text-[11px] text-gray-500 dark:text-gray-400">
          {spec.topWidthMm} h6 · H = {spec.totalHeightMm} mm
          {rootAxialWidthMm ? ` · L_ax = ${rootAxialWidthMm} mm` : ""}
        </span>
      </div>

      <svg
        viewBox="-36 -8 72 60"
        className="h-56 w-full rounded border border-gray-200 dark:border-[#303842] bg-slate-50 dark:bg-[#14181d]"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <pattern
            id="tb40-hatch"
            width="3.0"
            height="3.0"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="3.0" stroke="#64748b" strokeWidth="0.44" />
          </pattern>
        </defs>

        <path
          d={geom.pathD}
          fill="#e2e8f0"
          stroke="#0f172a"
          strokeWidth={0.58}
          strokeLinejoin="round"
        />
        <path d={geom.pathD} fill="url(#tb40-hatch)" opacity={0.45} />

        {/* Linha de centro */}
        <line
          x1={0}
          y1={geom.yHeadTop - 3.0}
          x2={0}
          y2={geom.yBot + 4.5}
          stroke="#0284c7"
          strokeWidth={0.26}
          strokeDasharray="2.6 1.2 0.6 1.2"
        />

        {showDimensions && (
          <g fontFamily="monospace" fontSize={2.3} fill="#334155">
            <line
              x1={-geom.xTop}
              y1={-5.2}
              x2={geom.xTop}
              y2={-5.2}
              stroke="#475569"
              strokeWidth={0.22}
            />
            <text x={0} y={-6.0} textAnchor="middle" fontWeight="600">
              {spec.topWidthMm} h6
            </text>

            <line
              x1={-geom.xNeck1}
              y1={geom.yNeck1}
              x2={geom.xNeck1}
              y2={geom.yNeck1}
              stroke="#0f766e"
              strokeWidth={0.24}
            />
            <rect
              x={-3.8}
              y={geom.yNeck1 - 1.9}
              width={7.6}
              height={3.0}
              fill="#f8fafc"
              fillOpacity={0.9}
              rx={0.4}
            />
            <text x={0} y={geom.yNeck1 + 0.45} textAnchor="middle" fill="#0f766e" fontWeight="600">
              {spec.neck1WidthMm}
            </text>

            <line
              x1={-geom.xNeck2}
              y1={geom.yNeck2}
              x2={geom.xNeck2}
              y2={geom.yNeck2}
              stroke="#0f766e"
              strokeWidth={0.24}
            />
            <rect
              x={-3.8}
              y={geom.yNeck2 - 1.9}
              width={7.6}
              height={3.0}
              fill="#f8fafc"
              fillOpacity={0.9}
              rx={0.4}
            />
            <text x={0} y={geom.yNeck2 + 0.45} textAnchor="middle" fill="#0f766e" fontWeight="600">
              {spec.neck2WidthMm}
            </text>

            <line
              x1={-geom.xBottom}
              y1={geom.yBot + 3.2}
              x2={geom.xBottom}
              y2={geom.yBot + 3.2}
              stroke="#475569"
              strokeWidth={0.2}
            />
            <text x={0} y={geom.yBot + 6.1} textAnchor="middle" fontSize={2.1}>
              ({spec.bottomFlatWidthMm})
            </text>

            <line
              x1={-30.2}
              y1={0}
              x2={-30.2}
              y2={geom.yBot}
              stroke="#475569"
              strokeWidth={0.22}
            />
            <text
              x={-31.9}
              y={geom.yBot / 2}
              textAnchor="middle"
              transform={`rotate(-90 -31.9 ${geom.yBot / 2})`}
              fontWeight="600"
            >
              {spec.totalHeightMm}
            </text>

            <line
              x1={-24.2}
              y1={0}
              x2={-24.2}
              y2={geom.yTooth1}
              stroke="#64748b"
              strokeWidth={0.18}
            />
            <text
              x={-25.6}
              y={geom.yTooth1 / 2}
              textAnchor="middle"
              fontSize={1.95}
              transform={`rotate(-90 -25.6 ${geom.yTooth1 / 2})`}
            >
              {spec.tooth1OffsetYMm}
            </text>

            <line
              x1={-24.2}
              y1={geom.yTooth1}
              x2={-24.2}
              y2={geom.yTooth2}
              stroke="#64748b"
              strokeWidth={0.18}
            />
            <text
              x={-25.6}
              y={(geom.yTooth1 + geom.yTooth2) / 2}
              textAnchor="middle"
              fontSize={1.9}
              transform={`rotate(-90 -25.6 ${(geom.yTooth1 + geom.yTooth2) / 2})`}
            >
              ({spec.toothPitchYMm})
            </text>

            <text x={22.2} y={18.0} fontSize={2.05} fill="#0284c7" fontWeight="600">
              {spec.flankAngleDeg}°
            </text>
            <text x={21.5} y={34.5} fontSize={2.05} fill="#0284c7" fontWeight="600">
              {spec.flankAngleDeg}°
            </text>
          </g>
        )}
      </svg>

      <div className="mt-1.5 text-[10px] text-gray-500 dark:text-gray-400">
        Croqui frontal simétrico (mm) — ombros a {spec.flankAngleDeg}° e raios R
        {spec.radii.upperGrooveBottom} / R{spec.radii.lowerGrooveBottom}.
      </div>
    </div>
  );
}
