export interface FixationTB32Spec {
  code: "TB32";
  /** Largura superior nominal [mm] (32 h6) */
  topWidthMm: number;
  /** Altura total [mm] (34,8 -0,1) */
  totalHeightMm: number;
  /** Pescoço superior [mm] (19,2 -0,1) */
  neck1WidthMm: number;
  /** Pescoço inferior [mm] (11,2 -0,1) */
  neck2WidthMm: number;
  /** Largura entre centros dos raios R2,2 [mm] */
  centerSpan1Mm: number;
  /** Largura entre centros dos raios R1,2 [mm] */
  centerSpan2Mm: number;
  /** Largura de referência no topo do 2º dente [mm] */
  tooth2OuterWidthMm: number;
  /** Largura de referência da base plana [mm] */
  bottomFlatWidthMm: number;
  /** Altura do topo até a ponta do 1º dente [mm] (10,2 +0,1) */
  tooth1OffsetYMm: number;
  /** Passo vertical entre pontas dos dentes [mm] (ref. 16,35) */
  toothPitchYMm: number;
  /** Passo inclinado a 14° entre pontas dos dentes [mm] (16,85 ±0,015) */
  toothPitchSlantedMm: number;
  /** Espessura inclinada do dente 1 e dente 2 [mm] */
  toothThicknessMm: number;
  /** Ângulo do flanco e das faces de apoio [deg] (14° ±10') */
  flankAngleDeg: number;
  /** Ângulos dos chanfros/entalhes [deg] */
  upperNotchAngleDeg: number;
  lowerNotchAngleDeg: number;
  bottomChamferAngleDeg: number;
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

export const FIXATION_TB32_36A115: FixationTB32Spec = {
  code: "TB32",
  topWidthMm: 32,
  totalHeightMm: 34.8,
  neck1WidthMm: 19.2,
  neck2WidthMm: 11.2,
  centerSpan1Mm: 23.6,
  centerSpan2Mm: 13.89,
  tooth2OuterWidthMm: 23.85,
  bottomFlatWidthMm: 11.09,
  tooth1OffsetYMm: 10.2,
  toothPitchYMm: 16.35,
  toothPitchSlantedMm: 16.85,
  toothThicknessMm: 5.5,
  flankAngleDeg: 14,
  upperNotchAngleDeg: 50,
  lowerNotchAngleDeg: 60,
  bottomChamferAngleDeg: 60,
  symmetryTolMm: 0.02,
  radii: {
    upperGrooveTop: 3.2,
    upperGrooveBottom: 2.2,
    toothTip: 0.5,
    lowerGrooveLarge: 10,
    lowerGrooveNeck: 2.8,
    lowerGrooveBottom: 1.2,
  },
  grooveRoughnessRmaxUm: 16,
};
