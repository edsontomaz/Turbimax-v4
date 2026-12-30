"use client";

import React, { useEffect, useRef, useState } from "react";

export interface FieldHelpProps {
  title: string;
  description: string;
  example?: string;
  /** Mini ilustração SVG opcional exibida dentro do popover */
  illustration?: React.ReactNode;
  /** Alinhamento horizontal do popover para não cortar na borda direita */
  align?: "left" | "right";
}

export function FieldHelp({
  title,
  description,
  example,
  illustration,
  align = "left",
}: FieldHelpProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  return (
    <div ref={ref} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={`Ajuda: ${title}`}
        title={title}
        className="ml-1 inline-flex size-4 items-center justify-center rounded-full border border-border bg-surface-2 text-[10px] font-bold leading-none text-neutral-muted transition-colors hover:border-primary hover:text-primary cursor-help"
      >
        ?
      </button>

      {open && (
        <div
          className={`absolute top-5 z-50 w-64 rounded-md border border-border bg-surface p-2.5 text-[11px] font-normal normal-case tracking-normal text-foreground shadow-lg ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="font-semibold text-primary">{title}</span>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setOpen(false);
              }}
              className="text-neutral-muted hover:text-foreground cursor-pointer"
            >
              ×
            </button>
          </div>

          <p className="leading-snug text-neutral">{description}</p>

          {example && (
            <div className="mt-1.5 rounded bg-surface-2 px-2 py-1 font-mono text-[10px] text-foreground whitespace-pre-line">
              {example}
            </div>
          )}

          {illustration && (
            <div className="mt-2 flex justify-center rounded border border-border bg-surface-2 p-2">
              {illustration}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Exemplo visual dos pontos A–R e eixos X/Y */
export function AirfoilPointsMiniSvg() {
  return (
    <svg viewBox="0 0 120 76" className="h-16 w-28 text-foreground">
      <line x1="16" y1="68" x2="16" y2="6" stroke="currentColor" strokeOpacity="0.35" strokeDasharray="2 2" />
      <line x1="8" y1="40" x2="112" y2="40" stroke="currentColor" strokeOpacity="0.35" strokeDasharray="2 2" />
      <text x="19" y="10" fontSize="6" fill="currentColor" opacity="0.6">Y</text>
      <text x="106" y="37" fontSize="6" fill="currentColor" opacity="0.6">X</text>

      <path
        d="M 20 60 Q 75 56 86 38 Q 92 18 42 12 Q 62 36 20 60 Z"
        fill="#00579d"
        fillOpacity="0.18"
        stroke="#00579d"
        strokeWidth="1.6"
      />

      <circle cx="20" cy="60" r="2.2" fill="#00579d" />
      <text x="23" y="65" fontSize="6.5" fontWeight="bold" fill="#00579d">A</text>

      <circle cx="48" cy="54" r="1.8" fill="#0284c7" />
      <text x="48" y="62" fontSize="6" fill="currentColor">B..D</text>

      <circle cx="86" cy="38" r="1.8" fill="#0284c7" />
      <text x="90" y="40" fontSize="6" fill="currentColor">J</text>

      <circle cx="42" cy="12" r="2.2" fill="#00579d" />
      <text x="45" y="11" fontSize="6.5" fontWeight="bold" fill="#00579d">Q/R</text>
    </svg>
  );
}

/** Exemplo visual do arco de fechamento (ex.: R16 / R18) */
export function ClosingArcMiniSvg() {
  return (
    <svg viewBox="0 0 120 70" className="h-16 w-28 text-foreground">
      <path d="M 28 58 Q 62 36 44 12" fill="none" stroke="#e11d48" strokeWidth="2" />
      <line x1="16" y1="30" x2="46" y2="34" stroke="#e11d48" strokeWidth="1" strokeDasharray="2 2" />
      <circle cx="16" cy="30" r="2" fill="#e11d48" />
      <text x="4" y="26" fontSize="6" fill="#e11d48">CX, CY</text>
      <text x="26" y="28" fontSize="6.5" fontWeight="bold" fill="#e11d48">R16</text>

      <circle cx="28" cy="58" r="2" fill="#00579d" />
      <text x="31" y="62" fontSize="6" fill="currentColor">A</text>
      <circle cx="44" cy="12" r="2" fill="#00579d" />
      <text x="48" y="14" fontSize="6" fill="currentColor">R</text>

      <path
        d="M 28 58 Q 96 52 94 28 Q 90 12 44 12"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeWidth="1.2"
        strokeDasharray="2 2"
      />
    </svg>
  );
}

/** Destaque: Largura do topo (nominal / h6) */
export function RootTopWidthMiniSvg() {
  return (
    <svg viewBox="0 0 120 78" className="h-16 w-28 text-foreground">
      <path
        d="M 32 18 L 88 18 L 88 26 Q 74 30 74 36 Q 82 38 88 42 L 84 48 Q 68 51 68 56 Q 76 58 80 61 L 70 72 L 50 72 L 40 61 Q 44 58 52 56 Q 52 51 36 48 L 32 42 Q 38 38 46 36 Q 46 30 32 26 Z"
        fill="currentColor"
        fillOpacity="0.1"
        stroke="currentColor"
        strokeOpacity="0.65"
        strokeWidth="1.2"
      />
      <line x1="32" y1="10" x2="88" y2="10" stroke="#00579d" strokeWidth="1.6" />
      <line x1="32" y1="7" x2="32" y2="18" stroke="#00579d" strokeWidth="0.9" strokeDasharray="2 1.5" />
      <line x1="88" y1="7" x2="88" y2="18" stroke="#00579d" strokeWidth="0.9" strokeDasharray="2 1.5" />
      <circle cx="32" cy="10" r="1.6" fill="#00579d" />
      <circle cx="88" cy="10" r="1.6" fill="#00579d" />
      <text x="60" y="7" textAnchor="middle" fontSize="6.5" fontWeight="bold" fill="#00579d">
        Topo (ex: 25 / 32)
      </text>
    </svg>
  );
}

/** Destaque: Pescoço 1 (crítico superior) e Pescoço 2 (inferior em TB) */
export function RootNecksMiniSvg() {
  return (
    <svg viewBox="0 0 120 78" className="h-16 w-28 text-foreground">
      <path
        d="M 32 10 L 88 10 L 88 18 Q 74 22 74 28 Q 82 30 88 34 L 84 40 Q 68 43 68 50 Q 76 52 80 56 L 70 68 L 50 68 L 40 56 Q 44 52 52 50 Q 52 43 36 40 L 32 34 Q 38 30 46 28 Q 46 22 32 18 Z"
        fill="currentColor"
        fillOpacity="0.1"
        stroke="currentColor"
        strokeOpacity="0.65"
        strokeWidth="1.2"
      />
      <line x1="46" y1="28" x2="74" y2="28" stroke="#0f766e" strokeWidth="1.8" />
      <circle cx="46" cy="28" r="1.5" fill="#0f766e" />
      <circle cx="74" cy="28" r="1.5" fill="#0f766e" />
      <text x="60" y="25" textAnchor="middle" fontSize="6" fontWeight="bold" fill="#0f766e">
        P1
      </text>

      <line x1="52" y1="50" x2="68" y2="50" stroke="#0284c7" strokeWidth="1.8" />
      <circle cx="52" cy="50" r="1.5" fill="#0284c7" />
      <circle cx="68" cy="50" r="1.5" fill="#0284c7" />
      <text x="60" y="47" textAnchor="middle" fontSize="6" fontWeight="bold" fill="#0284c7">
        P2 (TB)
      </text>
    </svg>
  );
}

/** Destaque: Altura total do pé (H) */
export function RootHeightMiniSvg() {
  return (
    <svg viewBox="0 0 120 78" className="h-16 w-28 text-foreground">
      <path
        d="M 40 12 L 90 12 L 90 20 Q 77 24 77 30 Q 85 32 90 36 L 86 42 Q 72 45 72 52 Q 80 54 83 58 L 74 68 L 56 68 L 47 58 Q 50 54 58 52 Q 58 45 44 42 L 40 36 Q 45 32 53 30 Q 53 24 40 20 Z"
        fill="currentColor"
        fillOpacity="0.1"
        stroke="currentColor"
        strokeOpacity="0.65"
        strokeWidth="1.2"
      />
      <line x1="26" y1="12" x2="26" y2="68" stroke="#00579d" strokeWidth="1.6" />
      <line x1="23" y1="12" x2="40" y2="12" stroke="#00579d" strokeWidth="0.9" strokeDasharray="2 1.5" />
      <line x1="23" y1="68" x2="56" y2="68" stroke="#00579d" strokeWidth="0.9" strokeDasharray="2 1.5" />
      <circle cx="26" cy="12" r="1.6" fill="#00579d" />
      <circle cx="26" cy="68" r="1.6" fill="#00579d" />
      <text
        x="18"
        y="40"
        textAnchor="middle"
        fontSize="6.5"
        fontWeight="bold"
        fill="#00579d"
        transform="rotate(-90 18 40)"
      >
        Altura (H)
      </text>
    </svg>
  );
}

/** Destaque: Ângulo do flanco (ex.: 14° no TB ou 22,23° no HG-20) */
export function RootFlankAngleMiniSvg() {
  return (
    <svg viewBox="0 0 120 76" className="h-16 w-28 text-foreground">
      <path
        d="M 22 14 L 56 14 L 56 24 L 68 58 L 54 66 L 22 66 Z"
        fill="currentColor"
        fillOpacity="0.1"
        stroke="currentColor"
        strokeOpacity="0.6"
        strokeWidth="1.2"
      />
      <line x1="56" y1="10" x2="56" y2="66" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1" strokeDasharray="2.5 2" />
      <line x1="56" y1="24" x2="72" y2="64" stroke="#e11d48" strokeWidth="2" />
      <path d="M 56 46 A 22 22 0 0 0 64.2 44.5" fill="none" stroke="#e11d48" strokeWidth="1.4" />
      <text x="72" y="42" fontSize="6.5" fontWeight="bold" fill="#e11d48">
        α (ex: 14°)
      </text>
      <text x="72" y="50" fontSize="5.5" fill="currentColor" opacity="0.7">
        HG-20: 22,23°
      </text>
    </svg>
  );
}
