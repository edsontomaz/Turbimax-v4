export interface ProfilePoint {
  id: string;
  x: number;
  y: number;
}

export interface ProfileArc {
  id: string;
  radius: number;
  cx: number;
  cy: number;
}

export interface Profile25A115Spec {
  code: "25A115";
  areaMm2: number;
  weightKgPerM: number;
  points: readonly ProfilePoint[];
  arcs: readonly ProfileArc[];
}

/** Cotas em mm — Perfil 25A115/78°R (Escala original 5:1) */
export const PROFILE_25A115: Profile25A115Spec = {
  code: "25A115",
  areaMm2: 167.63,
  weightKgPerM: 1.316,
  points: [
    { id: "A", x: 0.097,  y: -12.129 },
    { id: "B", x: 0.250,  y: -12.494 },
    { id: "C", x: 1.837,  y: -12.049 },
    { id: "D", x: 7.153,  y: -10.159 },
    { id: "E", x: 10.060, y: -8.751 },
    { id: "F", x: 12.944, y: -6.815 },
    { id: "G", x: 14.887, y: -4.659 },
    { id: "H", x: 16.078, y: -2.329 },
    { id: "J", x: 16.627, y: 0.153 },
    { id: "K", x: 16.502, y: 2.792 },
    { id: "L", x: 15.595, y: 5.613 },
    { id: "M", x: 13.851, y: 8.107 },
    { id: "N", x: 10.057, y: 11.081 },
    { id: "O", x: 5.975,  y: 12.462 },
    { id: "P", x: 5.652,  y: 12.498 },
    { id: "Q", x: 5.262,  y: 11.842 },
  ],
  arcs: [
    { id: "R1",  radius: 0.200,  cx: 0.200,   cy: -12.300 },
    { id: "R2",  radius: 43.628, cx: -10.730, cy: 29.730 },
    { id: "R3",  radius: 46.203, cx: -10.954, cy: 32.348 },
    { id: "R4",  radius: 33.398, cx: -5.935,  cy: 20.568 },
    { id: "R5",  radius: 18.966, cx: 0.976,   cy: 7.899 },
    { id: "R6",  radius: 9.437,  cx: 6.989,   cy: 0.506 },
    { id: "R7",  radius: 12.299, cx: 4.594,   cy: 2.073 },
    { id: "R8",  radius: 8.600,  cx: 8.048,   cy: 0.749 },
    { id: "R9",  radius: 11.345, cx: 5.309,   cy: 0.939 },
    { id: "R10", radius: 10.122, cx: 6.517,   cy: 1.139 },
    { id: "R11", radius: 10.026, cx: 6.602,   cy: 1.181 },
    { id: "R12", radius: 16.873, cx: 1.652,   cy: -3.549 },
    { id: "R13", radius: 11.105, cx: 4.525,   cy: 1.452 },
    { id: "R14", radius: 7.385,  cx: 5.011,   cy: 5.141 },
    { id: "R15", radius: 0.42,   cx: 5.607,   cy: 12.081 },
    { id: "R16", radius: 16.797, cx: -8.544,  cy: 2.275 },
  ],
};
