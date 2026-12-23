import type { ProfileArc, ProfilePoint } from "./profiles25A115";

export interface Profile36A115Spec {
  code: "36A115";
  fullDesignation: string;
  areaMm2: number;
  weightKgPerM: number;
  points: readonly ProfilePoint[];
  arcs: readonly ProfileArc[];
}

/** Cotas em mm — Perfil 36A115/82° A.H. */
export const PROFILE_36A115: Profile36A115Spec = {
  code: "36A115",
  fullDesignation: "36A115/82° A.H.",
  areaMm2: 348.6,
  weightKgPerM: 2.74,
  points: [
    { id: "A", x: 0.122, y: -17.731 },
    { id: "B", x: 0.380, y: -18.240 },
    { id: "C", x: 2.617, y: -17.441 },
    { id: "D", x: 10.075, y: -14.187 },
    { id: "E", x: 14.115, y: -11.869 },
    { id: "F", x: 18.070, y: -8.794 },
    { id: "G", x: 20.648, y: -5.497 },
    { id: "H", x: 22.128, y: -2.048 },
    { id: "J", x: 22.666, y: 1.600 },
    { id: "K", x: 22.222, y: 5.384 },
    { id: "L", x: 20.633, y: 9.351 },
    { id: "M", x: 17.872, y: 12.764 },
    { id: "N", x: 12.117, y: 16.660 },
    { id: "O", x: 6.104, y: 18.236 },
    { id: "P", x: 5.637, y: 18.240 },
    { id: "Q", x: 5.142, y: 17.273 },
  ],
  arcs: [
    { id: "R1", radius: 0.288, cx: 0.288, cy: -17.967 },
    { id: "R2", radius: 62.916, cx: 19.662, cy: 41.396 },
    { id: "R3", radius: 66.629, cx: -20.247, cy: 45.140 },
    { id: "R4", radius: 48.163, cx: -11.844, cy: 28.698 },
    { id: "R5", radius: 27.351, cx: -0.627, cy: 11.169 },
    { id: "R6", radius: 13.608, cx: 8.767, cy: 1.138 },
    { id: "R7", radius: 17.736, cx: 5.163, cy: 3.151 },
    { id: "R8", radius: 12.401, cx: 10.265, cy: 1.594 },
    { id: "R9", radius: 16.361, cx: 6.306, cy: 1.593 },
    { id: "R10", radius: 14.596, cx: 8.023, cy: 2.001 },
    { id: "R11", radius: 14.458, cx: 8.141, cy: 2.071 },
    { id: "R12", radius: 24.332, cx: 1.496, cy: -5.231 },
    { id: "R13", radius: 16.014, cx: 5.126, cy: 2.252 },
    { id: "R14", radius: 10.649, cx: 5.455, cy: 7.606 },
    { id: "R15", radius: 0.605, cx: 5.612, cy: 17.650 },
    { id: "R16", radius: 24.222, cx: -13.756, cy: 2.119 },
  ],
};
