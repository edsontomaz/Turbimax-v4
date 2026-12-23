export interface FixationTB25Spec {
  code: "TB25";
  /** Largura superior nominal [mm] (25 h6) */
  topWidthMm: number;
  /** Altura total [mm] (27,1 ±0,1) */
  totalHeightMm: number;
  /** Pescoço superior [mm] (15 -0,1) */
  neck1WidthMm: number;
  /** Pescoço inferior [mm] (8,75 -0,1) */
  neck2WidthMm: number;
  /** Largura entre centros dos raios R1,72 [mm] */
  centerSpan1Mm: number;
  /** Largura entre centros dos raios R0,94 [mm] */
  centerSpan2Mm: number;
  /** Largura de referência no topo do 2º dente [mm] */
  tooth2OuterWidthMm: number;
  /** Largura de referência da base plana [mm] */
  bottomFlatWidthMm: number;
  /** Altura do topo até a ponta do 1º dente [mm] (7,97 ±0,1) */
  tooth1OffsetYMm: number;
  /** Passo vertical entre pontas dos dentes [mm] (ref. 12,77) */
  toothPitchYMm: number;
  /** Passo inclinado a 14° entre pontas dos dentes [mm] (13,16 ±0,015) */
  toothPitchSlantedMm: number;
  /** Espessura inclinada do dente 1 e dente 2 [mm] */
  toothThicknessMm: number;
  /** Ângulo do flanco e das faces de apoio [deg] (14° ±10') */
  flankAngleDeg: number;
  /** Ângulos dos chanfros/entalhes [deg] */
  upperNotchAngleDeg: number;
  lowerNotchAngleDeg: number;
  bottomChamferAngleDeg: number;
  /** Raios principais [mm] */
  radii: {
    upperGrooveTop: number;
    upperGrooveBottom: number;
    toothTip: number;
    lowerGrooveLarge: number;
    lowerGrooveNeck: number;
    lowerGrooveBottom: number;
  };
  /** Acabamento nos entalhes */
  grooveRoughnessRmaxUm: number;
}

export const FIXATION_TB25_32A115: FixationTB25Spec = {
  code: "TB25",
  topWidthMm: 25,
  totalHeightMm: 27.1,
  neck1WidthMm: 15,
  neck2WidthMm: 8.75,
  centerSpan1Mm: 18.44,
  centerSpan2Mm: 10.85,
  tooth2OuterWidthMm: 18.63,
  bottomFlatWidthMm: 8.97,
  tooth1OffsetYMm: 7.97,
  toothPitchYMm: 12.77,
  toothPitchSlantedMm: 13.16,
  toothThicknessMm: 4.3,
  flankAngleDeg: 14,
  upperNotchAngleDeg: 50,
  lowerNotchAngleDeg: 60,
  bottomChamferAngleDeg: 60,
  radii: {
    upperGrooveTop: 2.5,
    upperGrooveBottom: 1.72,
    toothTip: 0.39,
    lowerGrooveLarge: 7.81,
    lowerGrooveNeck: 2.19,
    lowerGrooveBottom: 0.94,
  },
  grooveRoughnessRmaxUm: 16,
};
