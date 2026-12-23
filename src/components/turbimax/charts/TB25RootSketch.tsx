"use client";

import { useMemo } from "react";

import {
  FIXATION_TB25_32A115,
  type FixationTB25Spec,
} from "@/lib/turbine/fixationsTB25";

export interface TB25RootSketchProps {
  spec?: FixationTB25Spec;
  showDimensions?: boolean;
  /** Largura axial opcional [mm] para exibir no cabeçalho */
  rootAxialWidthMm?: number;
}

export function TB25RootSketch({
  spec = FIXATION_TB25_32A115,
  showDimensions = true,
  rootAxialWidthMm,
}: TB25RootSketchProps) {
  const geom = useMemo(() => {
    const flankRad = (spec.flankAngleDeg * Math.PI) / 180;
    const cosF = Math.cos(flankRad);
    const sinF = Math.sin(flankRad);

    const xTop = spec.topWidthMm / 2;
    const xNeck1 = spec.neck1WidthMm / 2;
    const xNeck2 = spec.neck2WidthMm / 2;
    const xTooth2 = spec.tooth2OuterWidthMm / 2;
    const xBottom = spec.bottomFlatWidthMm / 2;

    const yTooth1 = spec.tooth1OffsetYMm;
    const dyTooth = spec.toothThicknessMm * cosF;
    const dxTooth = spec.toothThicknessMm * sinF;

    const yTooth1Bot = yTooth1 + dyTooth;
    const xTooth1Bot = xTop - dxTooth;

    const yTooth2 = yTooth1 + spec.toothPitchYMm;
    const yTooth2Bot = yTooth2 + dyTooth;
    const xTooth2Bot = xTooth2 - dxTooth;

    const yBot = spec.totalHeightMm;
    const yHeadTop = -2.2;

    const yNeck1 = yTooth1 - 2.3;
    const yNeck2 = yTooth2 - 2.9;

    const rightSide = [
      `M ${-xTop} ${yHeadTop}`,
      `L ${xTop} ${yHeadTop}`,
      `L ${xTop} 0`,
      `Q ${xNeck1 + 1.0} 2.6 ${xNeck1} ${yNeck1}`,
      `Q ${xNeck1} ${yTooth1 - 0.9} ${xTop} ${yTooth1}`,
      `L ${xTooth1Bot} ${yTooth1Bot}`,
      `Q ${xNeck2 + 2.2} ${yTooth1Bot + 2.0} ${xNeck2} ${yNeck2}`,
      `Q ${xNeck2} ${yTooth2 - 0.7} ${xTooth2} ${yTooth2}`,
      `L ${xTooth2Bot} ${yTooth2Bot}`,
      `L ${xBottom} ${yBot}`,
      `L ${-xBottom} ${yBot}`,
    ].join(" ");

    const leftSide = [
      `L ${-xTooth2Bot} ${yTooth2Bot}`,
      `L ${-xTooth2} ${yTooth2}`,
      `Q ${-xNeck2} ${yTooth2 - 0.7} ${-xNeck2} ${yNeck2}`,
      `Q ${-(xNeck2 + 2.2)} ${yTooth1Bot + 2.0} ${-xTooth1Bot} ${yTooth1Bot}`,
      `L ${-xTop} ${yTooth1}`,
      `Q ${-xNeck1} ${yTooth1 - 0.9} ${-xNeck1} ${yNeck1}`,
      `Q ${-(xNeck1 + 1.0)} 2.6 ${-xTop} 0`,
      "Z",
    ].join(" ");

    return {
      pathD: `${rightSide} ${leftSide}`,
      xTop,
      xNeck1,
      xNeck2,
      xTooth2,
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
    <div className="bg-white dark:bg-[#1c2127] border border-gray-300 dark:border-[#303842] rounded-[3px] overflow-hidden">
      <div className="px-3 py-1.5 bg-[#f4f6f8] dark:bg-[#222830] border-b border-gray-300 dark:border-[#303842] flex items-center justify-between text-[11px]">
        <span className="font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200">
          Fixação {spec.code} (Pinheiro 2 dentes)
        </span>
        <span className="font-mono text-[10px] text-gray-500 dark:text-gray-400">
          {spec.topWidthMm} h6 · H = {spec.totalHeightMm} mm
          {rootAxialWidthMm ? ` · L_ax = ${rootAxialWidthMm} mm` : ""}
        </span>
      </div>

      <div className="p-2">
        <svg
          viewBox="-24 -6 48 39"
          className="h-56 w-full rounded-xs border border-gray-200 dark:border-[#303842] bg-[#fafbfc] dark:bg-[#14181d]"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <pattern
              id="tb25-hatch"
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
          <path d={geom.pathD} fill="url(#tb25-hatch)" opacity={0.45} />

          <line
            x1={0}
            y1={geom.yHeadTop - 2.2}
            x2={0}
            y2={geom.yBot + 3.2}
            stroke="#0284c7"
            strokeWidth={0.18}
            strokeDasharray="1.8 0.8 0.4 0.8"
          />

          {showDimensions && (
            <g fontFamily="monospace" fontSize={1.55} fill="#334155">
              <line x1={-geom.xTop} y1={-3.6} x2={geom.xTop} y2={-3.6} stroke="#475569" strokeWidth={0.16} />
              <line x1={-geom.xTop} y1={geom.yHeadTop} x2={-geom.xTop} y2={-4.1} stroke="#94a3b8" strokeWidth={0.12} />
              <line x1={geom.xTop} y1={geom.yHeadTop} x2={geom.xTop} y2={-4.1} stroke="#94a3b8" strokeWidth={0.12} />
              <text x={0} y={-4.2} textAnchor="middle" fontWeight="600">
                {spec.topWidthMm} h6
              </text>

              <line x1={-geom.xNeck1} y1={geom.yNeck1} x2={geom.xNeck1} y2={geom.yNeck1} stroke="#0f766e" strokeWidth={0.18} />
              <rect x={-2.6} y={geom.yNeck1 - 1.3} width={5.2} height={2.1} fill="#f8fafc" fillOpacity={0.9} rx={0.3} />
              <text x={0} y={geom.yNeck1 + 0.3} textAnchor="middle" fill="#0f766e" fontWeight="600">
                {spec.neck1WidthMm}
              </text>

              <line x1={-geom.xNeck2} y1={geom.yNeck2} x2={geom.xNeck2} y2={geom.yNeck2} stroke="#0f766e" strokeWidth={0.18} />
              <rect x={-3.1} y={geom.yNeck2 - 1.3} width={6.2} height={2.1} fill="#f8fafc" fillOpacity={0.9} rx={0.3} />
              <text x={0} y={geom.yNeck2 + 0.3} textAnchor="middle" fill="#0f766e" fontWeight="600">
                {spec.neck2WidthMm}
              </text>

              <line x1={-geom.xBottom} y1={geom.yBot + 2.2} x2={geom.xBottom} y2={geom.yBot + 2.2} stroke="#475569" strokeWidth={0.15} />
              <text x={0} y={geom.yBot + 4.1} textAnchor="middle" fontSize={1.4}>
                ({spec.bottomFlatWidthMm})
              </text>

              <line x1={-19.5} y1={0} x2={-19.5} y2={geom.yBot} stroke="#475569" strokeWidth={0.16} />
              <line x1={-geom.xTop} y1={0} x2={-20.1} y2={0} stroke="#94a3b8" strokeWidth={0.12} />
              <line x1={-geom.xBottom} y1={geom.yBot} x2={-20.1} y2={geom.yBot} stroke="#94a3b8" strokeWidth={0.12} />
              <text
                x={-20.6}
                y={geom.yBot / 2}
                textAnchor="middle"
                transform={`rotate(-90 -20.6 ${geom.yBot / 2})`}
                fontWeight="600"
              >
                {spec.totalHeightMm}
              </text>

              <line x1={-15.6} y1={0} x2={-15.6} y2={geom.yTooth1} stroke="#64748b" strokeWidth={0.14} />
              <text
                x={-16.4}
                y={geom.yTooth1 / 2}
                textAnchor="middle"
                fontSize={1.3}
                transform={`rotate(-90 -16.4 ${geom.yTooth1 / 2})`}
              >
                {spec.tooth1OffsetYMm}
              </text>

              <line x1={-15.6} y1={geom.yTooth1} x2={-15.6} y2={geom.yTooth2} stroke="#64748b" strokeWidth={0.14} />
              <text
                x={-16.4}
                y={(geom.yTooth1 + geom.yTooth2) / 2}
                textAnchor="middle"
                fontSize={1.25}
                transform={`rotate(-90 -16.4 ${(geom.yTooth1 + geom.yTooth2) / 2})`}
              >
                ({spec.toothPitchYMm})
              </text>

              <text x={14.5} y={11.5} fontSize={1.35} fill="#0284c7" fontWeight="600">
                {spec.flankAngleDeg}°
              </text>
              <text x={14.0} y={21.3} fontSize={1.35} fill="#0284c7" fontWeight="600">
                {spec.flankAngleDeg}°
              </text>
            </g>
          )}
        </svg>

        <div className="mt-1 text-[10px] text-gray-500 dark:text-gray-400">
          Croqui frontal simétrico (mm) — ombros a {spec.flankAngleDeg}° e raios R
          {spec.radii.upperGrooveBottom} / R{spec.radii.lowerGrooveBottom}.
        </div>
      </div>
    </div>
  );
}
