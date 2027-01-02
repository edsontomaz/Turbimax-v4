import { installMaterials } from "./materials";
import { PROFILE_20A115 } from "./profiles20A115";
import type { ProfileArc, ProfilePoint } from "./profiles25A115";
import { PROFILE_25A115 } from "./profiles25A115";
import { PROFILE_32A115 } from "./profiles32A115";
import { PROFILE_36A115 } from "./profiles36A115";
import { PROFILE_50A127 } from "./profiles50A127";

export interface CatalogAirfoil {
  id: number;
  code: string;
  fullDesignation: string;
  kind: "airfoil_coords" | "parametric";
  componentType?: "rotor" | "reversor" | "stator";
  areaMm2: number | null;
  weightKgPerM: number | null;
  axialChordMm?: number | null;
  throatMm?: number | null;
  trailingEdgeMm?: number | null;
  inletAngleDeg?: number | null;
  outletAngleDeg?: number | null;
  points: ProfilePoint[] | null;
  arcs: ProfileArc[] | null;
  extraSpecs: Record<string, unknown> | null;
  createdAt?: string;
}

export interface CatalogRoot {
  id: number;
  code: string;
  family: "HG" | "TB" | "CUSTOM";
  topWidthMm: number;
  neck1WidthMm: number;
  neck2WidthMm: number | null;
  totalHeightMm: number;
  flankAngleDeg: number | null;
  grooveRoughnessRmaxUm: number | null;
  dimensions: Record<string, unknown> | null;
  createdAt?: string;
}

export interface CatalogCombo {
  id: number;
  label: string;
  airfoilId: number;
  rootId: number;
  airfoilCode?: string;
  rootCode?: string;
  defaultRootAxialWidthMm: number | null;
}

export interface CatalogMaterial {
  id: number;
  code: string;
  category: "blade" | "rotor";
  densityKgM3: number;
  propertiesByTemp: Record<string, unknown>;
}

export interface CatalogSnapshot {
  airfoils: CatalogAirfoil[];
  roots: CatalogRoot[];
  combos: CatalogCombo[];
  materials: CatalogMaterial[];
}

const STATIC_AIRFOILS: CatalogAirfoil[] = [
  {
    id: -5,
    code: PROFILE_20A115.code,
    fullDesignation: PROFILE_20A115.fullDesignation,
    kind: "airfoil_coords",
    areaMm2: PROFILE_20A115.areaMm2,
    weightKgPerM: PROFILE_20A115.weightKgPerM,
    points: [...PROFILE_20A115.points],
    arcs: [...PROFILE_20A115.arcs],
    extraSpecs: { closingArcId: PROFILE_20A115.closingArcId, drawingRef: PROFILE_20A115.drawingRef },
  },
  {
    id: -1,
    code: PROFILE_25A115.code,
    fullDesignation: "25A115/78°R",
    kind: "airfoil_coords",
    areaMm2: PROFILE_25A115.areaMm2,
    weightKgPerM: PROFILE_25A115.weightKgPerM,
    points: [...PROFILE_25A115.points],
    arcs: [...PROFILE_25A115.arcs],
    extraSpecs: { closingArcId: "R16" },
  },
  {
    id: -2,
    code: PROFILE_32A115.code,
    fullDesignation: PROFILE_32A115.fullDesignation,
    kind: "airfoil_coords",
    areaMm2: PROFILE_32A115.areaMm2,
    weightKgPerM: PROFILE_32A115.weightKgPerM,
    points: [...PROFILE_32A115.points],
    arcs: [...PROFILE_32A115.arcs],
    extraSpecs: { closingArcId: PROFILE_32A115.closingArcId },
  },
  {
    id: -3,
    code: PROFILE_36A115.code,
    fullDesignation: PROFILE_36A115.fullDesignation,
    kind: "airfoil_coords",
    areaMm2: PROFILE_36A115.areaMm2,
    weightKgPerM: PROFILE_36A115.weightKgPerM,
    points: [...PROFILE_36A115.points],
    arcs: [...PROFILE_36A115.arcs],
    extraSpecs: { closingArcId: "R16" },
  },
  {
    id: -4,
    code: PROFILE_50A127.code,
    fullDesignation: PROFILE_50A127.fullDesignation,
    kind: "airfoil_coords",
    areaMm2: null,
    weightKgPerM: null,
    points: [...PROFILE_50A127.points],
    arcs: [...PROFILE_50A127.arcs],
    extraSpecs: { closingArcId: PROFILE_50A127.closingArcId },
  },
];

let currentSnapshot: CatalogSnapshot = {
  airfoils: [...STATIC_AIRFOILS],
  roots: [],
  combos: [],
  materials: [],
};

export function setCatalogSnapshot(snapshot: CatalogSnapshot): void {
  installMaterials(snapshot.materials);
  const byCode = new Map<string, CatalogAirfoil>();
  for (const af of STATIC_AIRFOILS) {
    byCode.set(af.code, af);
  }
  for (const af of snapshot.airfoils) {
    byCode.set(af.code, af);
  }
  currentSnapshot = {
    airfoils: Array.from(byCode.values()),
    roots: snapshot.roots,
    combos: snapshot.combos,
    materials: snapshot.materials,
  };
}

export function getCatalogSnapshot(): CatalogSnapshot {
  return currentSnapshot;
}

export function getAirfoilByCode(code: string): CatalogAirfoil | undefined {
  return currentSnapshot.airfoils.find((a) => a.code === code);
}

export function getRootByCode(code: string): CatalogRoot | undefined {
  return currentSnapshot.roots.find((r) => r.code === code);
}

export function getComboByLabel(label: string): CatalogCombo | undefined {
  return currentSnapshot.combos.find((c) => c.label === label);
}

export function getClosingArcIdForAirfoil(airfoil: CatalogAirfoil): string {
  const extra = airfoil.extraSpecs;
  if (extra && typeof extra.closingArcId === "string" && extra.closingArcId) {
    return extra.closingArcId;
  }
  if (airfoil.arcs && airfoil.arcs.length > 0) {
    const r16 = airfoil.arcs.find((a) => a.id === "R16");
    if (r16) return "R16";
    return airfoil.arcs[airfoil.arcs.length - 1].id;
  }
  return "R16";
}
