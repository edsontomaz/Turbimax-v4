import type { ProfileArc, ProfilePoint } from "./profiles25A115";

export interface AirfoilProfile50A127Spec {
  code: "50A127";
  fullDesignation: string;
  /** Nota: o desenho não traz área/peso na tabela; calcular via Teorema de Green em sectionProperties.ts */
  closingArcId: "R18";
  points: readonly ProfilePoint[];
  arcs: readonly ProfileArc[];
}

/** Cotas em mm — Perfil 50A127 (20 pontos, 19 arcos, fechamento pelo arco R18) */
export const PROFILE_50A127: AirfoilProfile50A127Spec = {
  code: "50A127",
  fullDesignation: "50A127",
  closingArcId: "R18",
  points: [
    { id: "P1",  x: 0.119,  y: -24.678 },
    { id: "P2",  x: 0.432,  y: -25.188 },
    { id: "P3",  x: 3.743,  y: -23.570 },
    { id: "P4",  x: 12.092, y: -18.604 },
    { id: "P5",  x: 14.624, y: -16.676 },
    { id: "P6",  x: 17.008, y: -14.724 },
    { id: "P7",  x: 20.508, y: -11.228 },
    { id: "P8",  x: 22.856, y: -8.036 },
    { id: "P9",  x: 24.963, y: -4.057 },
    { id: "P10", x: 26.136, y: -0.354 },
    { id: "P11", x: 26.614, y: 3.559 },
    { id: "P12", x: 26.348, y: 7.509 },
    { id: "P13", x: 25.382, y: 11.388 },
    { id: "P14", x: 23.725, y: 14.991 },
    { id: "P15", x: 22.009, y: 17.328 },
    { id: "P16", x: 19.280, y: 20.169 },
    { id: "P17", x: 16.193, y: 22.419 },
    { id: "P18", x: 13.393, y: 23.855 },
    { id: "P19", x: 9.001,  y: 25.196 },
    { id: "P20", x: 7.966,  y: 23.654 },
  ],
  arcs: [
    { id: "R1",  radius: 53.135,  cx: -19.133, cy: 24.387 },
    { id: "R2",  radius: 70.653,  cx: -29.428, cy: 38.562 },
    { id: "R3",  radius: 121.648, cx: -61.223, cy: 78.431 },
    { id: "R4",  radius: 28.667,  cx: -1.400,  cy: 7.228 },
    { id: "R5",  radius: 30.330,  cx: -2.700,  cy: 8.298 },
    { id: "R6",  radius: 27.610,  cx: -0.408,  cy: 6.833 },
    { id: "R7",  radius: 19.720,  cx: 6.842,   cy: 3.722 },
    { id: "R8",  radius: 22.738,  cx: 3.888,   cy: 4.346 },
    { id: "R9",  radius: 19.472,  cx: 7.152,   cy: 4.232 },
    { id: "R10", radius: 26.682,  cx: 0.046,   cy: 3.020 },
    { id: "R11", radius: 17.730,  cx: 8.547,   cy: 5.827 },
    { id: "R12", radius: 16.095,  cx: 9.947,   cy: 6.672 },
    { id: "R13", radius: 47.196,  cx: -13.363, cy: -13.918 },
    { id: "R14", radius: 14.315,  cx: 9.380,   cy: 9.831 },
    { id: "R15", radius: 69.990,  cx: -17.123, cy: -39.131 },
    { id: "R16", radius: 14.897,  cx: 6.897,   cy: 10.447 },
    { id: "R17", radius: 1.000,   cx: 8.791,   cy: 24.218 },
    { id: "R18", radius: 35.500,  cx: -21.332, cy: 3.607 },
    { id: "R19", radius: 0.300,   cx: 0.300,   cy: -24.918 },
  ],
};
