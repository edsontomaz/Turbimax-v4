import { boundaryCsv } from "./boundaryCsv";
import type { FullTurbineRequest, FullTurbineResponse, SectionGeometryIn } from "@/types/turbine";

const finite = (n?: number | null) => (typeof n === "number" && Number.isFinite(n) ? n : null);
const bar = (pa?: number) => (pa == null ? null : finite(pa / 1e5));
const celsius = (k?: number) => (k == null ? null : finite(k - 273.15));
const count = (n?: number | null) => (n && n > 0 && Number.isSafeInteger(n) ? n : null);

type Geometry = FullTurbineRequest | SectionGeometryIn[];

function boundaries(response: FullTurbineResponse, geometry: Geometry) {
    const request = Array.isArray(geometry) ? null : geometry;
    const sections = Array.isArray(geometry) ? geometry : geometry.sections_geometry;
    const offsets = new Map<number, number>();
    return response.stages.map((s) => {
        const i = offsets.get(s.section) ?? 0;
        offsets.set(s.section, i + 1);
        const section = sections[s.section - 1];
        const c = section?.cascade?.[i];
        const rotor = section?.profile_ref?.[i];
        const z1 = count(c?.blade_count_nozzle);
        const z2 = count(c?.blade_count_rotor);
        const d = s.d_mean_m * 1000;
        const first = s.stage_global === 1;
        const e = finite(s.admission?.e ?? request?.e_partial_first_stage);
        const rpm = finite(request?.rpm ?? (60 * s.u_m_s) / (Math.PI * s.d_mean_m));
        const mach = Math.max(finite(s.mach1) ?? 0, finite(s.mach2) ?? 0);
        const x = finite(s.x_out);
        return {
            stageLabel: "E" + s.stage_global,
            sectionIndex: s.section,
            statorRole: c?.stator_role ?? null,
            statorProfileRef: c?.stator_profile_code ?? null,
            rotorProfileRef: rotor?.type === "CUSTOM_COMBO" ? rotor.airfoilCode : (rotor?.type ?? null),
            rotorSize: rotor && "size" in rotor ? finite(rotor.size) : null,
            dMeanMm: finite(d),
            dCollarMm: s.d_collar_m == null ? null : finite(s.d_collar_m * 1000),
            l1Mm: finite(s.l1_mm),
            l2Mm: finite(s.l2_mm),
            bladeHeightMm: finite(s.d_collar_m == null ? s.l2_mm : d - s.d_collar_m * 1000),
            z1,
            z2,
            pitchStatorMm: z1 ? finite((Math.PI * d) / z1) : null,
            pitchRotorMm: z2 ? finite((Math.PI * d) / z2) : null,
            sectorAngleStatorDeg: z1 ? 360 / z1 : null,
            sectorAngleRotorDeg: z2 ? 360 / z2 : null,
            chordAxialMm: finite(c?.chord_axial_mm),
            statorChordAxialMm: finite(c?.stator_chord_axial_mm),
            ePartial: first && e != null && e > 0 && e < 1 ? e : null,
            p0InPa: finite(s.p0InPa),
            t0InK: finite(s.t0InK),
            p0InBar: bar(s.p0InPa),
            t0InC: celsius(s.t0InK),
            massFlowKgS: finite(s.massFlowKgS),
            massFlowTH: s.massFlowKgS == null ? null : finite(s.massFlowKgS * 3.6),
            p1StaticBar: bar(s.p1StaticPa),
            t1StaticC: celsius(s.t1StaticK),
            alpha0Deg: 90,
            turbulenceIntensityPct: first ? 5 : 4,
            p1StaticPa: finite(s.p1StaticPa),
            t1StaticK: finite(s.t1StaticK),
            c1Ms: finite(s.c1_m_s),
            alpha1Deg: finite(s.alpha1_deg ?? section?.alpha1_deg?.[i]),
            w1Ms: finite(s.w1_m_s),
            beta1Deg: finite(s.beta1_deg),
            beta1SkDeg: finite(c?.inlet_blade_angle_deg),
            mach1: finite(s.mach1),
            reynolds1: finite(s.reynolds1),
            p2StaticPa: s.P_out_bar == null ? null : finite(s.P_out_bar * 1e5),
            t2StaticK: s.T_out_c == null ? null : finite(s.T_out_c + 273.15),
            p2StaticBar: finite(s.P_out_bar),
            t2StaticC: finite(s.T_out_c),
            c2Ms: finite(s.c2_m_s),
            alpha2Deg: finite(s.alpha2_deg),
            w2Ms: finite(s.w2_m_s),
            beta2Deg: finite(s.beta2_deg ?? section?.beta2_deg?.[i]),
            mach2: finite(s.mach2),
            x2Quality: x,
            rpm,
            omegaRadS: rpm == null ? null : finite((rpm * Math.PI) / 30),
            uMeanMs: finite(s.u_m_s),
            recommendedPhysics: {
                compressible: mach >= 0.3,
                transonicShockModel: mach >= 0.9,
                wetSteamModel: x != null && x < 0.98,
                turbulenceModel: "k-omega SST" as const,
            },
        };
    });
}

export type CfdStageBoundaryConditions = ReturnType<typeof boundaries>[number];

export interface CfdExportPackage {
    projectName: string;
    referenceCase: Record<string, string>;
    stages: CfdStageBoundaryConditions[];
}

export function buildCfdExportPackage(
    projectName: string,
    response: FullTurbineResponse,
    geometry: Geometry,
): CfdExportPackage {
    return {
        projectName,
        referenceCase: {
            mesh: "One passage per row. Translational pitch in 2D, rotational sector in 3D. Supply missing counts before meshing.",
            interface: "Steady mixing plane with pitch change between stationary stator and rotating rotor.",
            boundaries:
                "Absolute total inlet pressure and temperature, static outlet pressure. Angles from tangent. Mach 2 relative.",
            flow: "Mass flow is a whole-stage check. Partial admission breaks full periodicity. Model the admitted arc separately.",
            wetSteam: "When flagged, assess non-equilibrium condensation and droplet erosion.",
            geometry: "Separate R12 DXF per stage: E{number}_cascata.dxf",
        },
        stages: boundaries(response, geometry),
    };
}

export function formatCfdBoundaryJson(pkg: CfdExportPackage) {
    return JSON.stringify(pkg, null, 2);
}

export function formatCfdBoundaryCsv(pkg: CfdExportPackage) {
    const rows = pkg.stages.map(({ recommendedPhysics, ...stage }) => ({
        projectName: pkg.projectName,
        ...stage,
        ...recommendedPhysics,
    }));
    return boundaryCsv(rows);
}
