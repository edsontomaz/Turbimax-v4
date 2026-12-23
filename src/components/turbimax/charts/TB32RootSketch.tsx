"use client";

import React, { useMemo } from "react";

import { FIXATION_TB32_36A115, type FixationTB32Spec } from "@/lib/turbine/fixationsTB32";

export interface TB32RootSketchProps {
  spec?: FixationTB32Spec;
  showDimensions?: boolean;
  rootAxialWidthMm?: number;
}

export function TB32RootSketch({
  spec = FIXATION_TB32_36A115,
  showDimensions = true,
  rootAxialWidthMm,
}: TB32RootSketchProps) {
  const geom = useMemo(() => {
    const flankRad = (spec.flankAngleDeg * Math.PI) / 180;
    const cosF = Math.cos(flankRad);
    const sinF = Math.sin(flankRad);

    const xTop = spec.topWidthMm / 2; // 16.0
    const xNeck1 = spec.neck1WidthMm / 2; // 9.6
    const xNeck2 = spec.neck2WidthMm / 2; // 5.6
    const xTooth2 = spec.tooth2OuterWidthMm / 2; // 11.925
    const xBottom = spec.bottomFlatWidthMm / 2; // 5.545

    const yTooth1 = spec.tooth1OffsetYMm; // 10.2
    const dyTooth = spec.toothThicknessMm * cosF; // ~5.337
    const dxTooth = spec.toothThicknessMm * sinF; // ~1.331

    const yTooth1Bot = yTooth1 + dyTooth; // ~15.54
    const xTooth1Bot = xTop - dxTooth; // ~14.67

    const yTooth2 = yTooth1 + spec.toothPitchYMm; // 26.55
    const yTooth2Bot = yTooth2 + dyTooth; // ~31.89
    const xTooth2Bot = xTooth2 - dxTooth; // ~10.59

    const yBot = spec.totalHeightMm; // 34.8
    const yHeadTop = -2.8;

    const yNeck1 = yTooth1 - 2.9;
    const yNeck2 = yTooth2 - 3.7;

    const pathD = [
      `M ${-xTop} ${yHeadTop}`,
      `L ${xTop} ${yHeadTop}`,
      `L ${xTop} 0`,
      `Q ${xNeck1 + 1.3} 3.3 ${xNeck1} ${yNeck1}`,
      `Q ${xNeck1} ${yTooth1 - 1.1} ${xTop} ${yTooth1}`,
      `L ${xTooth1Bot} ${yTooth1Bot}`,
      `Q ${xNeck2 + 2.8} ${yTooth1Bot + 2.6} ${xNeck2} ${yNeck2}`,
      `Q ${xNeck2} ${yTooth2 - 0.9} ${xTooth2} ${yTooth2}`,
      `L ${xTooth2Bot} ${yTooth2Bot}`,
      `L ${xBottom} ${yBot}`,
      `L ${-xBottom} ${yBot}`,
      `L ${-xTooth2Bot} ${yTooth2Bot}`,
      `L ${-xTooth2} ${yTooth2}`,
      `Q ${-xNeck2} ${yTooth2 - 0.9} ${-xNeck2} ${yNeck2}`,
      `Q ${-(xNeck2 + 2.8)} ${yTooth1Bot + 2.6} ${-xTooth1Bot} ${yTooth1Bot}`,
      `L ${-xTop} ${yTooth1}`,
      `Q ${-xNeck1} ${yTooth1 - 1.1} ${-xNeck1} ${yNeck1}`,
      `Q ${-(xNeck1 + 1.3)} 3.3 ${-xTop} 0`,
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
        viewBox="-30 -7 60 49"
        className="h-56 w-full rounded border border-gray-200 dark:border-[#303842] bg-slate-50 dark:bg-[#14181d]"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <pattern
            id="tb32-hatch"
            width="2.6"
            height="2.6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="2.6" stroke="#64748b" strokeWidth="0.38" />
          </pattern>
        </defs>

        <path
          d={geom.pathD}
          fill="#e2e8f0"
          stroke="#0f172a"
          strokeWidth={0.5}
          strokeLinejoin="round"
        />
        <path d={geom.pathD} fill="url(#tb32-hatch)" opacity={0.45} />

        {/* Linha de centro */}
        <line
          x1={0}
          y1={geom.yHeadTop - 2.6}
          x2={0}
          y2={geom.yBot + 3.8}
          stroke="#0284c7"
          strokeWidth={0.22}
          strokeDasharray="2.2 1 0.5 1"
        />

        {showDimensions && (
          <g fontFamily="monospace" fontSize={1.9} fill="#334155">
            <line
              x1={-geom.xTop}
              y1={-4.4}
              x2={geom.xTop}
              y2={-4.4}
              stroke="#475569"
              strokeWidth={0.18}
            />
            <text x={0} y={-5.1} textAnchor="middle" fontWeight="600">
              {spec.topWidthMm} h6
            </text>

            <line
              x1={-geom.xNeck1}
              y1={geom.yNeck1}
              x2={geom.xNeck1}
              y2={geom.yNeck1}
              stroke="#0f766e"
              strokeWidth={0.2}
            />
            <rect
              x={-3.4}
              y={geom.yNeck1 - 1.6}
              width={6.8}
              height={2.5}
              fill="#f8fafc"
              fillOpacity={0.9}
              rx={0.3}
            />
            <text x={0} y={geom.yNeck1 + 0.35} textAnchor="middle" fill="#0f766e" fontWeight="600">
              {spec.neck1WidthMm}
            </text>

            <line
              x1={-geom.xNeck2}
              y1={geom.yNeck2}
              x2={geom.xNeck2}
              y2={geom.yNeck2}
              stroke="#0f766e"
              strokeWidth={0.2}
            />
            <rect
              x={-3.4}
              y={geom.yNeck2 - 1.6}
              width={6.8}
              height={2.5}
              fill="#f8fafc"
              fillOpacity={0.9}
              rx={0.3}
            />
            <text x={0} y={geom.yNeck2 + 0.35} textAnchor="middle" fill="#0f766e" fontWeight="600">
              {spec.neck2WidthMm}
            </text>

            <line
              x1={-geom.xBottom}
              y1={geom.yBot + 2.6}
              x2={geom.xBottom}
              y2={geom.yBot + 2.6}
              stroke="#475569"
              strokeWidth={0.18}
            />
            <text x={0} y={geom.yBot + 5.0} textAnchor="middle" fontSize={1.7}>
              ({spec.bottomFlatWidthMm})
            </text>

            <line
              x1={-24.8}
              y1={0}
              x2={-24.8}
              y2={geom.yBot}
              stroke="#475569"
              strokeWidth={0.18}
            />
            <text
              x={-26.2}
              y={geom.yBot / 2}
              textAnchor="middle"
              transform={`rotate(-90 -26.2 ${geom.yBot / 2})`}
              fontWeight="600"
            >
              {spec.totalHeightMm}
            </text>

            <line
              x1={-19.8}
              y1={0}
              x2={-19.8}
              y2={geom.yTooth1}
              stroke="#64748b"
              strokeWidth={0.16}
            />
            <text
              x={-20.9}
              y={geom.yTooth1 / 2}
              textAnchor="middle"
              fontSize={1.6}
              transform={`rotate(-90 -20.9 ${geom.yTooth1 / 2})`}
            >
              {spec.tooth1OffsetYMm}
            </text>

            <line
              x1={-19.8}
              y1={geom.yTooth1}
              x2={-19.8}
              y2={geom.yTooth2}
              stroke="#64748b"
              strokeWidth={0.16}
            />
            <text
              x={-20.9}
              y={(geom.yTooth1 + geom.yTooth2) / 2}
              textAnchor="middle"
              fontSize={1.55}
              transform={`rotate(-90 -20.9 ${(geom.yTooth1 + geom.yTooth2) / 2})`}
            >
              ({spec.toothPitchYMm})
            </text>

            <text x={18.2} y={14.5} fontSize={1.7} fill="#0284c7" fontWeight="600">
              {spec.flankAngleDeg}°
            </text>
            <text x={17.6} y={27.5} fontSize={1.7} fill="#0284c7" fontWeight="600">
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
