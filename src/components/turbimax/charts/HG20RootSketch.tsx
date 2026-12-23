"use client";

import React, { useMemo } from "react";

import { getFixationHG, type FixationHGSpec } from "@/lib/turbine/fixationsHG";

export interface HG20RootSketchProps {
  spec?: FixationHGSpec;
  showDimensions?: boolean;
  rootAxialWidthMm?: number;
}

export function HG20RootSketch({
  spec = getFixationHG(20),
  showDimensions = true,
  rootAxialWidthMm,
}: HG20RootSketchProps) {
  const geom = useMemo(() => {
    const baseW = spec?.baseWidth ?? 20;
    const neckW = spec?.neckWidth ?? 11;
    const totalH = spec?.totalHeight ?? 24;
    const lowerH = spec?.lowerHeight ?? totalH * 0.54;
    const upperH = totalH - lowerH;
    const chamferH = spec?.chamferHeight ?? 3;
    const chamferW = spec?.sideChamferWidth ?? chamferH;
    const topW = spec?.topTransitionWidth ?? neckW + 4.5;
    const botFlatW = spec?.bottomFlatWidth ?? baseW - 2 * chamferW;

    const xBase = baseW / 2;
    const xNeck = neckW / 2;
    const xTop = topW / 2;
    const xBotFlat = botFlatW / 2;

    const yHead = -2.2;
    const y0 = 0;
    const yFlankEnd = Math.max(upperH * 0.5, 2.5);
    const yShoulder = upperH;
    const yChamfer = totalH - chamferH;
    const yBot = totalH;
    const rNeck = Math.min(1.6, Math.max(0.6, (xBase - xNeck) * 0.35));
    const rCorner = 0.6;

    const d = [
      `M ${-xTop} ${yHead}`,
      `L ${xTop} ${yHead}`,
      `L ${xTop} ${y0}`,
      `L ${xNeck} ${yFlankEnd}`,
      `L ${xNeck} ${yShoulder - rNeck}`,
      `Q ${xNeck} ${yShoulder} ${xNeck + rNeck} ${yShoulder}`,
      `L ${xBase - rCorner} ${yShoulder}`,
      `Q ${xBase} ${yShoulder} ${xBase} ${yShoulder + rCorner}`,
      `L ${xBase} ${yChamfer}`,
      `L ${xBotFlat} ${yBot}`,
      `L ${-xBotFlat} ${yBot}`,
      `L ${-xBase} ${yChamfer}`,
      `L ${-xBase} ${yShoulder + rCorner}`,
      `Q ${-xBase} ${yShoulder} ${-(xBase - rCorner)} ${yShoulder}`,
      `L ${-(xNeck + rNeck)} ${yShoulder}`,
      `Q ${-xNeck} ${yShoulder} ${-xNeck} ${yShoulder - rNeck}`,
      `L ${-xNeck} ${yFlankEnd}`,
      `L ${-xTop} ${y0}`,
      "Z",
    ].join(" ");

    return {
      d,
      baseW,
      neckW,
      totalH,
      lowerH,
      upperH,
      topW,
      xBase,
      xNeck,
      xTop,
      yHead,
      yShoulder,
      yBot,
    };
  }, [spec]);

  return (
    <div className="rounded-[3px] border border-gray-300 dark:border-[#303842] bg-white dark:bg-[#1c2127] p-3">
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="font-semibold text-gray-800 dark:text-gray-200">Fixação HG-20</span>
        <span className="font-mono text-[11px] text-gray-500 dark:text-gray-400">
          Base {geom.baseW} · H = {geom.totalH} mm
          {rootAxialWidthMm ? ` · L_ax = ${rootAxialWidthMm} mm` : ""}
        </span>
      </div>

      <svg
        viewBox="-18 -6 36 35"
        className="h-56 w-full rounded border border-gray-200 dark:border-[#303842] bg-slate-50 dark:bg-[#14181d]"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <pattern
            id="hg20-hatch"
            width="2.0"
            height="2.0"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="2.0" stroke="#64748b" strokeWidth="0.3" />
          </pattern>
        </defs>

        <path d={geom.d} fill="#e2e8f0" stroke="#0f172a" strokeWidth={0.4} strokeLinejoin="round" />
        <path d={geom.d} fill="url(#hg20-hatch)" opacity={0.45} />

        {/* Linha de centro A */}
        <line
          x1={0}
          y1={geom.yHead - 1.6}
          x2={0}
          y2={geom.yBot + 2.5}
          stroke="#0284c7"
          strokeWidth={0.16}
          strokeDasharray="1.6 0.7 0.35 0.7"
        />

        {showDimensions && (
          <g fontFamily="monospace" fontSize={1.35} fill="#334155">
            {/* Largura superior */}
            <line
              x1={-geom.xTop}
              y1={-3.4}
              x2={geom.xTop}
              y2={-3.4}
              stroke="#475569"
              strokeWidth={0.14}
            />
            <text x={0} y={-4.0} textAnchor="middle" fontWeight="600">
              {geom.topW.toFixed(1).replace(/\.0$/, "")}
            </text>

            {/* Pescoço 11 */}
            <line
              x1={-geom.xNeck}
              y1={geom.yShoulder - 3.2}
              x2={geom.xNeck}
              y2={geom.yShoulder - 3.2}
              stroke="#0f766e"
              strokeWidth={0.16}
            />
            <rect
              x={-1.8}
              y={geom.yShoulder - 4.4}
              width={3.6}
              height={1.9}
              fill="#f8fafc"
              fillOpacity={0.9}
              rx={0.25}
            />
            <text x={0} y={geom.yShoulder - 2.95} textAnchor="middle" fill="#0f766e" fontWeight="600">
              {geom.neckW}
            </text>

            {/* Base 20 */}
            <line
              x1={-geom.xBase}
              y1={geom.yBot + 2.3}
              x2={geom.xBase}
              y2={geom.yBot + 2.3}
              stroke="#475569"
              strokeWidth={0.14}
            />
            <text x={0} y={geom.yBot + 3.9} textAnchor="middle" fontWeight="600">
              {geom.baseW}
            </text>

            {/* Altura total 24 */}
            <line x1={14.5} y1={0} x2={14.5} y2={geom.yBot} stroke="#475569" strokeWidth={0.14} />
            <text
              x={15.6}
              y={geom.yBot / 2}
              textAnchor="middle"
              transform={`rotate(-90 15.6 ${geom.yBot / 2})`}
              fontWeight="600"
            >
              {geom.totalH}
            </text>

            {/* Alturas parciais */}
            <line
              x1={12.0}
              y1={0}
              x2={12.0}
              y2={geom.yShoulder}
              stroke="#64748b"
              strokeWidth={0.12}
            />
            <text
              x={12.8}
              y={geom.yShoulder / 2}
              textAnchor="middle"
              fontSize={1.15}
              transform={`rotate(-90 12.8 ${geom.yShoulder / 2})`}
            >
              {geom.upperH.toFixed(1).replace(/\.0$/, "")}
            </text>
            <line
              x1={12.0}
              y1={geom.yShoulder}
              x2={12.0}
              y2={geom.yBot}
              stroke="#64748b"
              strokeWidth={0.12}
            />
            <text
              x={12.8}
              y={geom.yShoulder + geom.lowerH / 2}
              textAnchor="middle"
              fontSize={1.15}
              transform={`rotate(-90 12.8 ${geom.yShoulder + geom.lowerH / 2})`}
            >
              {geom.lowerH.toFixed(1).replace(/\.0$/, "")}
            </text>
          </g>
        )}
      </svg>

      <div className="mt-1.5 text-[10px] text-gray-500 dark:text-gray-400">
        Croqui frontal simétrico (mm) — cotas lidas de <span className="font-mono">fixationsHG.ts</span>.
      </div>
    </div>
  );
}
