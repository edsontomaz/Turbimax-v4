export interface FixationST20_2Spec {
  code: "ST20,2";
  family: "CUSTOM";
  /** Largura externa total [mm] (20,2 +0,02/+0,01) */
  topWidthMm: number;
  /** Altura total do pé [mm] (31,5 +0,05/0) */
  totalHeightMm: number;
  /** Espessura da ponte superior acima do rasgo [mm] */
  topBridgeHeightMm: number;
  /** Profundidade total do rasgo central [mm] */
  slotTotalDepthMm: number;
  /** Altura do rasgo inferior (mais largo) [mm] (15 ±0,1) */
  lowerSlotDepthMm: number;
  /** Largura do rasgo superior [mm] (6,15 +0,01/0) */
  upperSlotWidthMm: number;
  /** Largura do rasgo inferior [mm] (8,15 +0,1/0) */
  lowerSlotWidthMm: number;
  /** Degrau de cada lado entre os rasgos [mm] (1 ±0,005) */
  slotStepWidthMm: number;
  /** Espessura de cada parede lateral na região superior [mm] (7,03 ±0,005) */
  upperSideWallMm: number;
  /** Largura resistente somada das duas paredes superiores [mm] (2 × 7,03) */
  neck1WidthMm: number;
  /** Raios de concordância internos [mm] */
  radii: {
    upperSlotCorner: number;
    stepCorner: number;
  };
  /** Chanfro inferior externo [mm × deg] */
  bottomChamfer: {
    sizeMm: number;
    angleDeg: number;
  };
}

export const FIXATION_ST20_2: FixationST20_2Spec = {
  code: "ST20,2",
  family: "CUSTOM",
  topWidthMm: 20.2,
  totalHeightMm: 31.5,
  topBridgeHeightMm: 5,
  slotTotalDepthMm: 26.5,
  lowerSlotDepthMm: 15,
  upperSlotWidthMm: 6.15,
  lowerSlotWidthMm: 8.15,
  slotStepWidthMm: 1,
  upperSideWallMm: 7.03,
  neck1WidthMm: 14.06,
  radii: {
    upperSlotCorner: 1.6,
    stepCorner: 1.6,
  },
  bottomChamfer: {
    sizeMm: 2,
    angleDeg: 45,
  },
};
