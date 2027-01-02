import type { FullTurbineRequest, FullTurbineResponse, SectionGeometryIn } from "@/types/turbine";
import { boundaryCsv } from "./boundaryCsv";
import { buildFeaExportPackage } from "./exportFea";
import { equivalentRotorDisk } from "./mechanics";
import { MATERIALS } from "./materials";

const finite = (v?: number | null) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const positive = (v?: number | null) => (v && v > 0 ? finite(v) : null);
type Geometry = FullTurbineRequest | SectionGeometryIn[];

export function buildRotordynamicsExportPackage(
    projectName: string,
    response: FullTurbineResponse,
    geometry: Geometry,
) {
    const req = Array.isArray(geometry) ? null : geometry;
    const cfg = req?.rotor_dynamics;
    const fea = buildFeaExportPackage(projectName, response, geometry).stages;
    const totalStages = response.stages.length;
    const nominalRpm = positive(req?.rpm ?? cfg?.nominalRpm ?? fea[0]?.rpm);
    const trip = positive(cfg?.tripRpm);
    const minContinuousRpm = positive(cfg?.minContinuousRpm);
    const maxContinuousRpm = positive(cfg?.maxContinuousRpm);
    const low = minContinuousRpm ?? nominalRpm;
    const high = maxContinuousRpm ?? nominalRpm;
    const pInBar = req ? finite(req.P_in_pa / 1e5) : (fea[0]?.pSteamInBar ?? null);
    const rotorMaterialId = req?.shaft_material_id ?? "28CrMoNiV4-9";
    const inertia = response.rotorInertia;
    const polar = finite(inertia?.polarInertiaKgM2);
    const mech = response.mechanicalSummary;
    const net = finite(mech?.axialThrust?.netThrustN);
    const lateral = positive(response.rotorDynamics?.firstLateralCriticalRpm);
    const userSpanM = positive(req?.bearing_span_mm != null ? req.bearing_span_mm / 1000 : null) ?? positive(cfg?.bearingSpanM);
    const span = userSpanM ?? Math.max(0.8, 0.35 + Math.max(totalStages, 1) * 0.12);
    const frontJournalMm = positive(req?.front_journal_diameter_mm);
    const rearJournalMm = positive(req?.rear_journal_diameter_mm);
    const journalAvgM =
        frontJournalMm != null && rearJournalMm != null
            ? (frontJournalMm + rearJournalMm) / 2000
            : frontJournalMm != null
                ? frontJournalMm / 1000
                : rearJournalMm != null
                    ? rearJournalMm / 1000
                    : null;
    const userShaftM =
        positive(req?.shaft_equivalent_diameter_mm != null ? req.shaft_equivalent_diameter_mm / 1000 : null) ??
        positive(cfg?.shaftDiameterM) ??
        journalAvgM ??
        positive(req?.balance_pistons?.[0]?.d_shaft_m);
    const shaft = userShaftM ?? 0.2;
    const clearances = response.thermalClearances ?? [];
    const disks = response.stages.map((s, i) => {
        const f = fea[i];
        const axialPosM = (span * (i + 1)) / (totalStages + 1);
        const { diskMass, diskJ } = equivalentRotorDisk(
            { dMeanM: s.d_mean_m, bladeHeightM: s.l2_mm / 1000, axialPosM },
            Math.max(shaft, 0.02),
        );
        const clearance =
            clearances.length === totalStages
                ? clearances[i]
                : i === 0
                  ? clearances[0]
                  : i === totalStages - 1
                    ? clearances[1]
                    : null;
        const single =
            finite(s.bladeStress?.bladeMassKg) ??
            (f.massPerMeterKgM != null && f.bladeHeightMm != null
                ? finite((f.massPerMeterKgM * f.bladeHeightMm) / 1000)
                : null);
        const ring = single != null && f.z2 != null ? finite(single * f.z2) : null;
        return {
            stageLabel: f.stageLabel,
            sectionIndex: f.sectionIndex,
            dMeanMm: f.dMeanMm,
            dCollarMm: f.dCollarMm,
            bladeHeightMm: f.bladeHeightMm,
            z2: f.z2,
            rootAxialWidthMm: f.rootAxialWidthMm,
            estimatedAxialPositionMm: finite(axialPosM * 1000),
            equivalentDiskMassKg: finite(diskMass),
            diskPolarInertiaKgM2: finite(diskJ),
            bladeMassPerMeterKgM: f.massPerMeterKgM,
            estimatedBladeRingMassKg: ring,
            estimatedBladeRingPolarInertiaKgM2: ring == null ? null : finite(ring * (s.d_mean_m / 2) ** 2),
            steamTempC: f.tSteamOutC,
            steamPressureBar: f.pSteamOutBar,
            radialClearanceColdMm: finite(clearance?.coldClearanceMm),
            radialClearanceHotMm: finite(clearance?.hotClearanceMm),
            axialForceRaN: finite(s.axial_thrust_kn * 1000),
        };
    });
    return {
        projectName,
        rotorMaterialId,
        dataSource:
            MATERIALS[rotorMaterialId]?.dataSource === "certificate" ? ("certified" as const) : ("typical" as const),
        totalStages,
        nominalRpm,
        tripRpm: trip ?? (nominalRpm == null ? null : finite((nominalRpm * 11) / 10)),
        tripRpmEstimated: trip == null && nominalRpm != null,
        minContinuousRpm,
        maxContinuousRpm,
        omegaNominalRadS: nominalRpm == null ? null : finite((nominalRpm * Math.PI) / 30),
        pInBar,
        bearingSpanMm: finite(span * 1000),
        bearingSpanEstimated: userSpanM == null,
        frontJournalDiameterMm: frontJournalMm,
        rearJournalDiameterMm: rearJournalMm,
        shaftDiameterMm: finite(shaft * 1000),
        shaftDiameterEstimated: userShaftM == null,
        totalMassKg: finite(inertia?.rotorMassKg),
        polarInertiaJ_kgm2: polar,
        flywheelGD2_kgm2: polar == null ? null : finite(4 * polar),
        netAxialThrustKN: net == null ? finite(response.residual_axial_thrust_kn) : net / 1000,
        shaftTorqueNm: finite(mech?.shaftTorsion?.torqueNm),
        shaftTorsionStressMPa: finite(mech?.shaftTorsion?.peakShearMPa),
        estimatedFirstCriticalLateralRpm: lateral,
        estimatedFirstCriticalTorsionalRpm: positive(response.rotorDynamics?.firstTorsionalCriticalRpm),
        inertiaNote:
            "Solver totals use shaft and equivalent annular disks at 7850 kg/m3. Blade rings at mean radius are separate estimates. Custom critical-speed masses are independent of stage disks.",
        criticalSpeedMasses:
            cfg?.disks?.map((d) => ({
                massKg: finite(d.massKg),
                axialPosM: finite(d.axialPosM),
                outerDiameterM: finite(d.outerDiameterM),
            })) ?? null,
        disks,
        api612Checks: {
            separationMarginRequired: {
                screeningPct: 25,
                mcsPctNote:
                    "Screening only. Use nominal rpm for missing continuous limits, not trip. Verify separation margins against the applicable API 612 edition using actual MCS, bearing coefficients and amplification factor AF.",
            },
            bearingInputsNeeded: [
                ...(userSpanM == null ? ["bearingSpanMm"] : []),
                ...(frontJournalMm == null || rearJournalMm == null ? ["journalDiameterMm"] : []),
                "bearingType",
                "kxx/kyy/cxx/cyy (stiffness/damping vs rpm)",
                "oilViscosity",
            ],
            unbalanceAndStabilityFlags: {
                checkLateralCritical:
                    lateral != null && low != null && high != null && lateral >= 0.75 * low && lateral <= 1.25 * high,
                checkSubsynchronousStability: (nominalRpm ?? 0) >= 4500 || (pInBar ?? 0) >= 40,
                checkTorsionalCoupling: true,
            },
        },
    };
}

export type RotordynamicsExportPackage = ReturnType<typeof buildRotordynamicsExportPackage>;
export type RotordynamicsStageDisk = RotordynamicsExportPackage["disks"][number];

export function formatRotordynamicsJson(pkg: RotordynamicsExportPackage) {
    return JSON.stringify(pkg, null, 2);
}

export function formatRotordynamicsCsv(pkg: RotordynamicsExportPackage) {
    const { disks, api612Checks, criticalSpeedMasses, ...globals } = pkg;
    const header = {
        ...globals,
        ...api612Checks.separationMarginRequired,
        ...api612Checks.unbalanceAndStabilityFlags,
        bearingInputsNeeded: api612Checks.bearingInputsNeeded.join(" | "),
        criticalSpeedMasses: criticalSpeedMasses ? JSON.stringify(criticalSpeedMasses) : null,
    };
    return boundaryCsv(disks.length ? disks.map((d) => ({ ...header, ...d })) : [{ ...header, stageLabel: null }]);
}
