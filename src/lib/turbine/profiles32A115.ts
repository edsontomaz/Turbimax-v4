import type { ProfileArc, ProfilePoint } from "./profiles25A115";

export interface Profile32A115Spec {
  code: "32A115";
  fullDesignation: string;
  areaMm2: number;
  weightKgPerM: number;
  closingArcId: "R16";
  points: readonly ProfilePoint[];
  arcs: readonly ProfileArc[];
}

/** Cotas em mm — Perfil 32A115 (desenho 10006888568) */
export const PROFILE_32A115: Profile32A115Spec = {
  code: "32A115",
  fullDesignation: "32A115",
  areaMm2: 275.4,
  weightKgPerM: 2.16,
  closingArcId: "R16",
  points: [
    { id: "A", x: 0.109, y: -15.761 },
    { id: "B", x: 0.338, y: -16.214 },
    { id: "C", x: 2.327, y: -15.503 },
    { id: "D", x: 8.956, y: -12.611 },
    { id: "E", x: 12.547, y: -10.551 },
    { id: "F", x: 16.063, y: -7.817 },
    { id: "G", x: 18.354, y: -4.887 },
    { id: "H", x: 19.670, y: -1.800 },
    { id: "J", x: 20.148, y: 1.422 },
    { id: "K", x: 19.753, y: 4.786 },
    { id: "L", x: 18.341, y: 8.312 },
    { id: "M", x: 15.887, y: 11.346 },
    { id: "N", x: 10.771, y: 14.810 },
    { id: "O", x: 5.426, y: 16.210 },
    { id: "P", x: 5.011, y: 16.214 },
    { id: "Q", x: 4.571, y: 15.354 },
  ],
  arcs: [
    { id: "R1", radius: 0.256, cx: 0.256, cy: -15.971 },
    { id: "R2", radius: 55.926, cx: -17.478, cy: 36.797 },
    { id: "R3", radius: 59.226, cx: -17.998, cy: 40.125 },
    { id: "R4", radius: 42.812, cx: -10.528, cy: 25.510 },
    { id: "R5", radius: 24.312, cx: -0.558, cy: 9.928 },
    { id: "R6", radius: 12.096, cx: 7.793, cy: 1.012 },
    { id: "R7", radius: 15.766, cx: 4.590, cy: 2.801 },
    { id: "R8", radius: 11.023, cx: 9.125, cy: 1.417 },
    { id: "R9", radius: 14.543, cx: 5.606, cy: 1.416 },
    { id: "R10", radius: 12.974, cx: 7.132, cy: 1.779 },
    { id: "R11", radius: 12.852, cx: 7.237, cy: 1.841 },
    { id: "R12", radius: 21.628, cx: 1.330, cy: -4.650 },
    { id: "R13", radius: 14.235, cx: 4.557, cy: 2.002 },
    { id: "R14", radius: 9.467, cx: 4.849, cy: 6.761 },
    { id: "R15", radius: 0.538, cx: 4.989, cy: 15.689 },
    { id: "R16", radius: 21.530, cx: -12.228, cy: 1.884 },
  ],
};
