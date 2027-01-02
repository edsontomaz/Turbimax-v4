"use client";

import { useMemo } from "react";

export interface HG16RootSketchProps {
  spec?: import('@/lib/turbine/fixationsHG').FixationHGSpec;
  showDimensions?: boolean;
  rootAxialWidthMm?: number;
}

export function HG16RootSketch({
  spec,
  showDimensions = true,
  rootAxialWidthMm,
}: HG16RootSketchProps) {
  const geom = useMemo(() => {
    const xBase = (spec?.baseWidth ?? 16)/2;
    const xTop = 6.25;
    const xNeck = (spec?.neckWidth ?? 9)/2;
    const xBotFlat = 5.5;

    const yHead = -2;
    const y0 = 0;
    const yFlankEnd = 4.5;
    const yShoulder = 9;
    const yChamfer = 16.5;
    const yBot = spec?.totalHeight ?? 19;

    const d = [
      `M ${-xTop} ${yHead}`,
      `L ${xTop} ${yHead}`,
      `L ${xTop} ${y0}`,
      `L ${xNeck} ${yFlankEnd}`,
      `L ${xNeck} ${yShoulder - 1.6}`,
      `Q ${xNeck} ${yShoulder} ${xNeck + 1.6} ${yShoulder}`,
      `L ${xBase - 0.6} ${yShoulder}`,
      `Q ${xBase} ${yShoulder} ${xBase} ${yShoulder + 0.6}`,
      `L ${xBase} ${yChamfer}`,
      `L ${xBotFlat} ${yBot}`,
      `L ${-xBotFlat} ${yBot}`,
      `L ${-xBase} ${yChamfer}`,
      `L ${-xBase} ${yShoulder + 0.6}`,
      `Q ${-xBase} ${yShoulder} ${-(xBase - 0.6)} ${yShoulder}`,
      `L ${-(xNeck + 1.6)} ${yShoulder}`,
      `Q ${-xNeck} ${yShoulder} ${-xNeck} ${yShoulder - 1.6}`,
      `L ${-xNeck} ${yFlankEnd}`,
      `L ${-xTop} ${y0}`,
      "Z",
    ].join(" ");

    return {
      d,
      xBase,
      xTop,
      xNeck,
      xBotFlat,
      yHead,
      y0,
      yFlankEnd,
      yShoulder,
      yChamfer,
      yBot,
    };
  }, [spec]);

  return (
    <div className="bg-surface border border-border rounded-[3px] overflow-hidden">
      <div className="px-3 py-1.5 bg-surface-2 border-b border-border flex items-center justify-between text-[11px]">
        <span className="font-bold uppercase tracking-wider text-foreground">
          Fixação HG-16
        </span>
        <span className="font-mono text-[10px] text-neutral-muted">
          Base {spec?.baseWidth ?? 16} · H = {spec?.totalHeight ?? 19} mm
          {rootAxialWidthMm ? ` · L_ax = ${rootAxialWidthMm} mm` : ""}
        </span>
      </div>

      <div className="p-2">
        <svg
          viewBox="-15 -5 30 28"
          className="h-56 w-full rounded-xs border border-border bg-surface-2"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <pattern
              id="hg16-hatch"
              width="1.8"
              height="1.8"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line x1="0" y1="0" x2="0" y2="1.8" stroke="#64748b" strokeWidth="0.28" />
            </pattern>
          </defs>

          <path
            d={geom.d}
            fill="#e2e8f0"
            stroke="#0f172a"
            strokeWidth={0.35}
            strokeLinejoin="round"
          />
          <path d={geom.d} fill="url(#hg16-hatch)" opacity={0.45} />

          <line
            x1={0}
            y1={geom.yHead - 1.5}
            x2={0}
            y2={geom.yBot + 2.2}
            stroke="#0284c7"
            strokeWidth={0.14}
            strokeDasharray="1.4 0.6 0.3 0.6"
          />

          {showDimensions && (
            <g fontFamily="monospace" fontSize={1.2} fill="#334155">
              <line x1={-geom.xTop} y1={-3.1} x2={geom.xTop} y2={-3.1} stroke="#475569" strokeWidth={0.12} />
              <text x={0} y={-3.5} textAnchor="middle" fontWeight="600">
                12.5
              </text>

              <line x1={-geom.xNeck} y1={6.2} x2={geom.xNeck} y2={6.2} stroke="#0f766e" strokeWidth={0.14} />
              <rect x={-1.4} y={5.1} width={2.8} height={1.6} fill="#f8fafc" fillOpacity={0.9} rx={0.2} />
              <text x={0} y={6.35} textAnchor="middle" fill="#0f766e" fontWeight="600">
                9
              </text>

              <line x1={-geom.xBase} y1={21.1} x2={geom.xBase} y2={21.1} stroke="#475569" strokeWidth={0.12} />
              <text x={0} y={22.4} textAnchor="middle" fontWeight="600">
                {spec?.baseWidth ?? 16}
              </text>

              <line x1={12.4} y1={0} x2={12.4} y2={19} stroke="#475569" strokeWidth={0.12} />
              <text
                x={13.2}
                y={9.5}
                textAnchor="middle"
                transform="rotate(-90 13.2 9.5)"
                fontWeight="600"
              >
                ({spec?.totalHeight ?? 19})
              </text>

              <line x1={10.2} y1={0} x2={10.2} y2={9} stroke="#64748b" strokeWidth={0.1} />
              <text
                x={10.9}
                y={4.5}
                textAnchor="middle"
                fontSize={1.05}
                transform="rotate(-90 10.9 4.5)"
              >
                9
              </text>
              <line x1={10.2} y1={9} x2={10.2} y2={19} stroke="#64748b" strokeWidth={0.1} />
              <text
                x={10.9}
                y={14}
                textAnchor="middle"
                fontSize={1.05}
                transform="rotate(-90 10.9 14)"
              >
                10
              </text>

              <text x={-9.5} y={-0.6} fontSize={1.05} fill="#0284c7" fontWeight="600">
                21°20&apos;
              </text>
            </g>
          )}
        </svg>

        <div className="mt-1 text-[10px] text-neutral-muted">
          Croqui frontal simétrico (mm) — flanco a 21°20&apos;, chanfro 2,5×2,5 mm e raios R1,6 /
          R0,6.
        </div>
      </div>
    </div>
  );
}
