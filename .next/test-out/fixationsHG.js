"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FIXATIONS_HG = void 0;
exports.getFixationHG = getFixationHG;
/** Cotas em mm — Fixação HG (iniciado com HG 20) */
exports.FIXATIONS_HG = [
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
const BY_SIZE = new Map(exports.FIXATIONS_HG.map((item) => [item.size, item]));
function getFixationHG(sizeOrCode) {
    const size = typeof sizeOrCode === "string"
        ? Number(sizeOrCode.trim().toUpperCase().replace(/^HG-?/, ""))
        : sizeOrCode;
    const found = BY_SIZE.get(size);
    if (!found) {
        throw new Error(`Tamanho HG não encontrado no catálogo: ${String(sizeOrCode)}`);
    }
    return found;
}
