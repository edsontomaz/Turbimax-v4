import {
  interpolateMaterialAtTemp,
  MATERIALS,
  type MaterialId,
} from "./materials";
import type { SectionProperties } from "./sectionProperties";

export interface CampbellInput {
  /** Nome ou código do estágio (ex.: "INJ", "E1") */
  stageName: string;
  /** Altura livre da palheta [m] */
  bladeHeightM: number;
  /** Diâmetro médio [m] */
  dMeanM: number;
  /** Rotação nominal [rpm] */
  nominalRpm: number;
  /** Rotação de disparo / overspeed [rpm] (opcional; padrão: 1.1 * nominalRpm) */
  tripRpm?: number;
  /** Material da palheta */
  materialId: MaterialId;
  /** Temperatura média de operação da palheta [°C] */
  tempC: number;
  /** Propriedades da seção (de sectionProperties.ts) */
  section: Pick<SectionProperties, "areaMm2" | "iMinMm4" | "iMaxMm4">;
  /** Número de bocais/injetores do estágio (ex.: 73 na TM 35000A) */
  nozzleCount?: number;
  /** Fator de Southwell B (típico ~1.5–3.0 para palheta prismática engastada; padrão: 1.8) */
  southwellFactor?: number;
  /** Ordem máxima de harmônicos de rotação (EO) a checar (padrão: 6) */
  maxHarmonicOrder?: number;
  /** Margem mínima de separação de ressonância [%] (padrão: 10%) */
  minMarginPct?: number;
}

export interface CampbellPoint {
  rpm: number;
  fRevHz: number;
  f1MinDynamicHz: number;
  f1MaxDynamicHz: number;
  harmonicsHz: Record<string, number>;
  npfHz?: number;
}

export interface ResonanceRisk {
  mode: "1F_min" | "1F_max";
  excitationLabel: string;
  excitationHz: number;
  naturalHz: number;
  marginPct: number;
  status: "ok" | "warning" | "fail";
}

export interface CampbellResult {
  stageName: string;
  /** Frequência natural estática 1º modo — eixo mais flexível (I_min) [Hz] */
  f1MinStaticHz: number;
  /** Frequência natural estática 1º modo — eixo mais rígido (I_max) [Hz] */
  f1MaxStaticHz: number;
  /** Frequência dinâmica na rotação nominal [Hz] */
  f1MinNominalHz: number;
  f1MaxNominalHz: number;
  /** Pontos para plotagem do Diagrama de Campbell (0 até 1.15 * tripRpm) */
  curve: CampbellPoint[];
  /** Avaliação de margem na rotação nominal */
  risksAtNominal: ResonanceRisk[];
}

// Coeficiente adimensional do 1º modo de viga engastada-livre: (1.8751^2) / (2 * pi)
const CANTILEVER_MODE1_COEFF = (1.8751 * 1.8751) / (2 * Math.PI);

function evalStaticMode1Hz(
  ePa: number,
  iM4: number,
  rhoKgM3: number,
  areaM2: number,
  lengthM: number
): number {
  return (
    (CANTILEVER_MODE1_COEFF / (lengthM * lengthM)) *
    Math.sqrt((ePa * iM4) / (rhoKgM3 * areaM2))
  );
}

/** Fórmula de Southwell: f_dyn^2 = f_stat^2 + B * (N/60)^2 */
export function evalDynamicHz(fStatHz: number, rpm: number, southwellB = 1.8): number {
  const fRev = rpm / 60;
  return Math.sqrt(fStatHz * fStatHz + southwellB * fRev * fRev);
}

export function computeCampbellDiagram(input: CampbellInput): CampbellResult {
  const matProps = interpolateMaterialAtTemp(input.materialId, input.tempC);
  const rhoKgM3 = MATERIALS[input.materialId].densityKgM3;
  const ePa = matProps.youngModulusMPa * 1e6;

  // Conversões mm -> m
  const areaM2 = input.section.areaMm2 * 1e-6;
  const iMinM4 = input.section.iMinMm4 * 1e-12;
  const iMaxM4 = input.section.iMaxMm4 * 1e-12;

  const southwellB = input.southwellFactor ?? 1.8;
  const maxOrder = input.maxHarmonicOrder ?? 6;
  const minMarginPct = input.minMarginPct ?? 10;
  const tripRpm = input.tripRpm ?? input.nominalRpm * 1.1;
  const maxPlotRpm = tripRpm * 1.15;

  const f1MinStaticHz = evalStaticMode1Hz(ePa, iMinM4, rhoKgM3, areaM2, input.bladeHeightM);
  const f1MaxStaticHz = evalStaticMode1Hz(ePa, iMaxM4, rhoKgM3, areaM2, input.bladeHeightM);

  const steps = 24;
  const curve: CampbellPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const rpm = (maxPlotRpm * i) / steps;
    const fRevHz = rpm / 60;
    const harmonicsHz: Record<string, number> = {};
    for (let k = 1; k <= maxOrder; k++) {
      harmonicsHz[`${k}EO`] = k * fRevHz;
    }

    curve.push({
      rpm,
      fRevHz,
      f1MinDynamicHz: evalDynamicHz(f1MinStaticHz, rpm, southwellB),
      f1MaxDynamicHz: evalDynamicHz(f1MaxStaticHz, rpm, southwellB),
      harmonicsHz,
      ...(input.nozzleCount ? { npfHz: input.nozzleCount * fRevHz } : {}),
    });
  }

  const f1MinNominalHz = evalDynamicHz(f1MinStaticHz, input.nominalRpm, southwellB);
  const f1MaxNominalHz = evalDynamicHz(f1MaxStaticHz, input.nominalRpm, southwellB);
  const fRevNom = input.nominalRpm / 60;

  const risksAtNominal: ResonanceRisk[] = [];
  const checkExc = (label: string, excHz: number) => {
    for (const [mode, natHz] of [
      ["1F_min", f1MinNominalHz],
      ["1F_max", f1MaxNominalHz],
    ] as const) {
      const marginPct = (Math.abs(natHz - excHz) / excHz) * 100;
      const status =
        marginPct >= minMarginPct
          ? "ok"
          : marginPct >= minMarginPct * 0.5
            ? "warning"
            : "fail";
      risksAtNominal.push({
        mode,
        excitationLabel: label,
        excitationHz: excHz,
        naturalHz: natHz,
        marginPct,
        status,
      });
    }
  };

  for (let k = 1; k <= maxOrder; k++) {
    checkExc(`${k}EO`, k * fRevNom);
  }
  if (input.nozzleCount) {
    checkExc(`NPF (${input.nozzleCount})`, input.nozzleCount * fRevNom);
  }

  return {
    stageName: input.stageName,
    f1MinStaticHz,
    f1MaxStaticHz,
    f1MinNominalHz,
    f1MaxNominalHz,
    curve,
    risksAtNominal,
  };
}

export interface CampbellSuggestion {
  orderLabel: string;
  marginPct: number;
  frequencyShiftPctNeeded: number;
  direction: "raise" | "lower";
  message: string;
}

export function computeCampbellSuggestion(params: {
  nominalRpm: number;
  tripRpm?: number;
  f1MinHz: number;
  f1MaxHz?: number;
  risks: ReadonlyArray<{
    excitationLabel: string;
    excitationHz: number;
    naturalHz: number;
    marginPct: number;
    status: "ok" | "warning" | "fail";
  }>;
  targetMarginPct?: number;
}): CampbellSuggestion | null {
  const { nominalRpm, tripRpm, f1MinHz, risks, targetMarginPct = 12 } = params;
  if (!Number.isFinite(nominalRpm) || nominalRpm <= 0 || !Number.isFinite(f1MinHz) || f1MinHz <= 0) {
    return null;
  }

  const criticalRisks = risks.filter((r) => r.status !== "ok");
  if (criticalRisks.length === 0) {
    return null;
  }

  // Selecionar o harmônico mais crítico (fail antes de warning; depois menor margem)
  const worst = [...criticalRisks].sort((a, b) => {
    if (a.status !== b.status) return a.status === "fail" ? -1 : 1;
    return a.marginPct - b.marginPct;
  })[0];

  const effTripRpm = tripRpm != null && tripRpm > nominalRpm ? tripRpm : nominalRpm * 1.1;
  const bandRatio = effTripRpm / nominalRpm;
  const excNomHz = Math.max(1e-6, worst.excitationHz);
  const excTripHz = excNomHz * bandRatio;
  const natHz = Math.max(1e-6, worst.naturalHz);

  // Alvos para sair da banda [excNomHz, excTripHz] com margem targetMarginPct
  const targetRaiseHz = excTripHz * (1 + targetMarginPct / 100);
  const targetLowerHz = excNomHz * (1 - targetMarginPct / 100);

  const raisePct = Math.max(0, ((targetRaiseHz - natHz) / natHz) * 100);
  const lowerPct = targetLowerHz > 0 ? Math.max(0, ((natHz - targetLowerHz) / natHz) * 100) : Infinity;

  const direction: "raise" | "lower" = raisePct <= lowerPct ? "raise" : "lower";
  const frequencyShiftPctNeeded = Math.max(
    1,
    direction === "raise" ? raisePct : lowerPct
  );

  const isNpf = worst.excitationLabel.toUpperCase().includes("NPF");
  const dirLabel = direction === "raise" ? "elevar" : "reduzir";
  const fmtShift = frequencyShiftPctNeeded.toFixed(1).replace(".", ",");
  const fmtMargin = worst.marginPct.toFixed(1).replace(".", ",");

  const tuningMeasures = isNpf
    ? `ajustar o número de bocais/palhetas (Z₁/Z₂) ou ${dirLabel} 1F em ~${fmtShift}% (corda/altura/bandagem)`
    : `${dirLabel} 1F em ~${fmtShift}% ajustando altura/corda/rigidez da palheta ou avaliando bandagem (shroud) / lacing wire`;

  const message = `Sugestão (${worst.excitationLabel}, margem ${fmtMargin}%): ${tuningMeasures} para afastar a ressonância da faixa Nominal–Trip.`;

  return {
    orderLabel: worst.excitationLabel,
    marginPct: worst.marginPct,
    frequencyShiftPctNeeded,
    direction,
    message,
  };
}
