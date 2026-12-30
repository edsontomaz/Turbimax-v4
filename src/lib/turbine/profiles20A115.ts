import type { ProfileArc, ProfilePoint } from "./profiles25A115";

export interface Profile20A115Spec {
  code: "20A115";
  fullDesignation: string;
  drawingRef: string;
  areaMm2: number;
  weightKgPerM: number;
  closingArcId: "R16";
  points: readonly ProfilePoint[];
  arcs: readonly ProfileArc[];
}

/** Cotas em mm — Perfil 20A115/78° - AH (desenho 10006924753) */
export const PROFILE_20A115: Profile20A115Spec = {
  code: "20A115",
  fullDesignation: "20A115/78° - AH",
  drawingRef: "10006924753",
  areaMm2: 107.282,
  weightKgPerM: 0.842,
  closingArcId: "R16",
  points: [
    { id: "A", x: 0.078, y: -9.703 },
    { id: "B", x: 0.2, y: -9.995 },
    { id: "C", x: 1.469, y: -9.639 },
    { id: "D", x: 5.722, y: -8.127 },
    { id: "E", x: 8.048, y: -7.001 },
    { id: "F", x: 10.355, y: -5.452 },
    { id: "G", x: 11.91, y: -3.727 },
    { id: "H", x: 12.863, y: -1.863 },
    { id: "J", x: 13.302, y: 0.122 },
    { id: "K", x: 13.202, y: 2.233 },
    { id: "L", x: 12.476, y: 4.491 },
    { id: "M", x: 11.081, y: 6.486 },
    { id: "N", x: 8.046, y: 8.865 },
    { id: "P", x: 4.78, y: 9.97 },
    { id: "Q", x: 4.522, y: 9.998 },
    { id: "R", x: 4.21, y: 9.473 },
  ],
  arcs: [
    { id: "R1", radius: 0.16, cx: 0.16, cy: -9.84 },
    { id: "R2", radius: 34.902, cx: -8.584, cy: 23.784 },
    { id: "R3", radius: 36.962, cx: -8.763, cy: 25.879 },
    { id: "R4", radius: 26.718, cx: -4.748, cy: 16.454 },
    { id: "R5", radius: 15.173, cx: 0.781, cy: 6.319 },
    { id: "R6", radius: 7.549, cx: 5.592, cy: 0.405 },
    { id: "R7", radius: 9.839, cx: 3.675, cy: 1.658 },
    { id: "R8", radius: 6.88, cx: 6.439, cy: 0.599 },
    { id: "R9", radius: 9.076, cx: 4.247, cy: 0.751 },
    { id: "R10", radius: 8.097, cx: 5.213, cy: 0.911 },
    { id: "R11", radius: 8.021, cx: 5.281, cy: 0.945 },
    { id: "R12", radius: 13.498, cx: 1.321, cy: -2.839 },
    { id: "R13", radius: 8.884, cx: 3.62, cy: 1.162 },
    { id: "R14", radius: 5.908, cx: 4.009, cy: 4.112 },
    { id: "R15", radius: 0.336, cx: 4.485, cy: 9.664 },
    { id: "R16", radius: 13.437, cx: -6.835, cy: 1.82 },
  ],
};
