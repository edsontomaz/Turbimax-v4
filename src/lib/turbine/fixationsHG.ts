export interface FixationHGSpec {
  size: number;
  baseWidth: number;
  baseWidthTol: string;
  bottomFlatWidth: number;
  sideChamferWidth: number;
  neckWidth: number;
  neckWidthTol: string;
  topTransitionWidth: number;
  totalHeight: number;
  lowerHeight: number;
  lowerHeightTol: string;
  upperHeight: number;
  upperHeightTol: string;
  chamferHeight: number;
  neckToShoulderHeight: number;
  flankAngleDeg: number;
  flankAngleLabel: string;
  filletTop: number;
  filletNeck: number;
  filletShoulder: number;
  filletCorner: number;
  symmetryTol: number;
  originDrawing: string;
}

/** Cotas em mm — Fixação HG (HG-16 e HG-20) */
export const FIXATIONS_HG: readonly FixationHGSpec[] = [
  {
    size: 16,
    baseWidth: 16,
    baseWidthTol: "+0.1 / 0",
    bottomFlatWidth: 11,
    sideChamferWidth: 2.5,
    neckWidth: 9,
    neckWidthTol: "-0.02 / -0.04",
    topTransitionWidth: 12.5,
    totalHeight: 19,
    lowerHeight: 10,
    lowerHeightTol: "-0.05",
    upperHeight: 9,
    upperHeightTol: "+0.05",
    chamferHeight: 2.5,
    neckToShoulderHeight: 4.5,
    flankAngleDeg: 21 + 20 / 60,
    flankAngleLabel: "21°20' (0 / -10')",
    filletTop: 1.6,
    filletNeck: 1.6,
    filletShoulder: 1.6,
    filletCorner: 0.6,
    symmetryTol: 0.05,
    originDrawing: "HG-16 / 25A115",
  },
  {
    size: 20,
    baseWidth: 20,
    baseWidthTol: "+0.1 / 0",
    bottomFlatWidth: 14,
    sideChamferWidth: 3,
    neckWidth: 11,
    neckWidthTol: "-0.02 / -0.06",
    topTransitionWidth: 15.5,
    totalHeight: 24,
    lowerHeight: 12.5,
    lowerHeightTol: "-0.1",
    upperHeight: 11.5,
    upperHeightTol: "+0.1 / 0",
    chamferHeight: 6,
    neckToShoulderHeight: 6,
    flankAngleDeg: 22 + 14 / 60,
    flankAngleLabel: "22°14' (0 / -10')",
    filletTop: 2,
    filletNeck: 2,
    filletShoulder: 2,
    filletCorner: 0.6,
    symmetryTol: 0.05,
    originDrawing: "1.03.0431.00.4",
  },
];

const BY_SIZE = new Map<number, FixationHGSpec>(
  FIXATIONS_HG.map((item) => [item.size, item])
);

export function getFixationHG(sizeOrCode: number | string): FixationHGSpec {
  const size =
    typeof sizeOrCode === "string"
      ? Number(sizeOrCode.trim().toUpperCase().replace(/^HG-?/, ""))
      : sizeOrCode;

  const found = BY_SIZE.get(size);
  if (!found) {
    throw new Error(`Tamanho HG não encontrado no catálogo: ${String(sizeOrCode)}`);
  }
  return found;
}
