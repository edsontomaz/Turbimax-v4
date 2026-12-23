export interface FixationTB40Spec {
  code: "TB40";
  /** Largura superior nominal [mm] (40 h6) */
  topWidthMm: number;
  /** Altura total [mm] (43,6 ±0,1) */
  totalHeightMm: number;
  /** Pescoço superior [mm] (24 -0,1) */
  neck1WidthMm: number;
  /** Pescoço inferior [mm] (14 -0,1) */
  neck2WidthMm: number;
  /** Largura entre centros dos raios R2,75 [mm] (ref. 29,5) */
  centerSpan1Mm: number;
  /** Largura entre centros dos raios R1,5 [mm] (ref. 17,36) */
  centerSpan2Mm: number;
  /** Largura de referência no topo do 2º dente [mm] */
  tooth2OuterWidthMm: number;
  /** Largura de referência da base plana [mm] */
  bottomFlatWidthMm: number;
  /** Altura do topo até a ponta do 1º dente [mm] (12,75 ±0,1) */
  tooth1OffsetYMm: number;
  /** Passo vertical entre pontas dos dentes [mm] (ref. 20,44) */
  toothPitchYMm: number;
  /** Passo inclinado a 14° entre pontas dos dentes [mm] (21,06 ±0,02) */
  toothPitchSlantedMm: number;
  /** Espessura inclinada do dente 1 e dente 2 [mm] */
  toothThicknessMm: number;
  /** Ângulo do flanco e das faces de apoio [deg] (14° ±10') */
  flankAngleDeg: number;
  /** Ângulos dos chanfros/entalhes [deg] */
  upperNotchAngleDeg: number;
  lowerNotchAngleDeg: number;
  /** Ângulo do chanfro inferior em relação à horizontal [deg] (30°) */
  bottomChamferAngleFromHorizontalDeg: number;
  /** Tolerância de simetria [mm] */
  symmetryTolMm: number;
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

export const FIXATION_TB40_50A127: FixationTB40Spec = {
  code: "TB40",
  topWidthMm: 40,
  totalHeightMm: 43.6,
  neck1WidthMm: 24,
  neck2WidthMm: 14,
  centerSpan1Mm: 29.5,
  centerSpan2Mm: 17.36,
  tooth2OuterWidthMm: 29.54,
  bottomFlatWidthMm: 13.52,
  tooth1OffsetYMm: 12.75,
  toothPitchYMm: 20.44,
  toothPitchSlantedMm: 21.06,
  toothThicknessMm: 6.88,
  flankAngleDeg: 14,
  upperNotchAngleDeg: 50,
  lowerNotchAngleDeg: 60,
  bottomChamferAngleFromHorizontalDeg: 30,
  symmetryTolMm: 0.03,
  radii: {
    upperGrooveTop: 4.0,
    upperGrooveBottom: 2.75,
    toothTip: 0.63,
    lowerGrooveLarge: 12.5,
    lowerGrooveNeck: 3.5,
    lowerGrooveBottom: 1.5,
  },
  grooveRoughnessRmaxUm: 16,
};
