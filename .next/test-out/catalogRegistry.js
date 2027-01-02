"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setCatalogSnapshot = setCatalogSnapshot;
exports.getCatalogSnapshot = getCatalogSnapshot;
exports.getAirfoilByCode = getAirfoilByCode;
exports.getRootByCode = getRootByCode;
exports.getComboByLabel = getComboByLabel;
exports.getClosingArcIdForAirfoil = getClosingArcIdForAirfoil;
const materials_1 = require("./materials");
const profiles20A115_1 = require("./profiles20A115");
const profiles25A115_1 = require("./profiles25A115");
const profiles32A115_1 = require("./profiles32A115");
const profiles36A115_1 = require("./profiles36A115");
const profiles50A127_1 = require("./profiles50A127");
const STATIC_AIRFOILS = [
    {
        id: -5,
        code: profiles20A115_1.PROFILE_20A115.code,
        fullDesignation: profiles20A115_1.PROFILE_20A115.fullDesignation,
        kind: "airfoil_coords",
        areaMm2: profiles20A115_1.PROFILE_20A115.areaMm2,
        weightKgPerM: profiles20A115_1.PROFILE_20A115.weightKgPerM,
        points: [...profiles20A115_1.PROFILE_20A115.points],
        arcs: [...profiles20A115_1.PROFILE_20A115.arcs],
        extraSpecs: { closingArcId: profiles20A115_1.PROFILE_20A115.closingArcId, drawingRef: profiles20A115_1.PROFILE_20A115.drawingRef },
    },
    {
        id: -1,
        code: profiles25A115_1.PROFILE_25A115.code,
        fullDesignation: "25A115/78°R",
        kind: "airfoil_coords",
        areaMm2: profiles25A115_1.PROFILE_25A115.areaMm2,
        weightKgPerM: profiles25A115_1.PROFILE_25A115.weightKgPerM,
        points: [...profiles25A115_1.PROFILE_25A115.points],
        arcs: [...profiles25A115_1.PROFILE_25A115.arcs],
        extraSpecs: { closingArcId: "R16" },
    },
    {
        id: -2,
        code: profiles32A115_1.PROFILE_32A115.code,
        fullDesignation: profiles32A115_1.PROFILE_32A115.fullDesignation,
        kind: "airfoil_coords",
        areaMm2: profiles32A115_1.PROFILE_32A115.areaMm2,
        weightKgPerM: profiles32A115_1.PROFILE_32A115.weightKgPerM,
        points: [...profiles32A115_1.PROFILE_32A115.points],
        arcs: [...profiles32A115_1.PROFILE_32A115.arcs],
        extraSpecs: { closingArcId: profiles32A115_1.PROFILE_32A115.closingArcId },
    },
    {
        id: -3,
        code: profiles36A115_1.PROFILE_36A115.code,
        fullDesignation: profiles36A115_1.PROFILE_36A115.fullDesignation,
        kind: "airfoil_coords",
        areaMm2: profiles36A115_1.PROFILE_36A115.areaMm2,
        weightKgPerM: profiles36A115_1.PROFILE_36A115.weightKgPerM,
        points: [...profiles36A115_1.PROFILE_36A115.points],
        arcs: [...profiles36A115_1.PROFILE_36A115.arcs],
        extraSpecs: { closingArcId: "R16" },
    },
    {
        id: -4,
        code: profiles50A127_1.PROFILE_50A127.code,
        fullDesignation: profiles50A127_1.PROFILE_50A127.fullDesignation,
        kind: "airfoil_coords",
        areaMm2: null,
        weightKgPerM: null,
        points: [...profiles50A127_1.PROFILE_50A127.points],
        arcs: [...profiles50A127_1.PROFILE_50A127.arcs],
        extraSpecs: { closingArcId: profiles50A127_1.PROFILE_50A127.closingArcId },
    },
];
let currentSnapshot = {
    airfoils: [...STATIC_AIRFOILS],
    roots: [],
    combos: [],
    materials: [],
};
function setCatalogSnapshot(snapshot) {
    (0, materials_1.installMaterials)(snapshot.materials);
    const byCode = new Map();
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
function getCatalogSnapshot() {
    return currentSnapshot;
}
function getAirfoilByCode(code) {
    return currentSnapshot.airfoils.find((a) => a.code === code);
}
function getRootByCode(code) {
    return currentSnapshot.roots.find((r) => r.code === code);
}
function getComboByLabel(label) {
    return currentSnapshot.combos.find((c) => c.label === label);
}
function getClosingArcIdForAirfoil(airfoil) {
    const extra = airfoil.extraSpecs;
    if (extra && typeof extra.closingArcId === "string" && extra.closingArcId) {
        return extra.closingArcId;
    }
    if (airfoil.arcs && airfoil.arcs.length > 0) {
        const r16 = airfoil.arcs.find((a) => a.id === "R16");
        if (r16)
            return "R16";
        return airfoil.arcs[airfoil.arcs.length - 1].id;
    }
    return "R16";
}
