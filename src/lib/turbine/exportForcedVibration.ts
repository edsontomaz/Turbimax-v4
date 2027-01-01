import type { FullTurbineRequest, FullTurbineResponse, SectionGeometryIn } from "@/types/turbine";
import { boundaryCsv } from "./boundaryCsv";
import { computeCampbellDiagram, evalDynamicHz } from "./campbell";
import { buildCfdExportPackage } from "./exportCfd";
import { buildFeaExportPackage } from "./exportFea";
import { evaluateGoodmanFatigue } from "./fatigue";
import { getSerieASectionProperties } from "./sectionProperties";

type Geometry = FullTurbineRequest | SectionGeometryIn[];
const finite = (n?: number | null) => (typeof n === "number" && Number.isFinite(n) ? n : null);
const positive = (n?: number | null) => (n && n > 0 ? finite(n) : null);

function naturalBand(
    profile: string | null,
    heightMm: number,
    diameter: number,
    stageName: string,
    nominal: number | null,
    trip: number | null,
    materialId: NonNullable<FullTurbineRequest["blade_material_id"]>,
    tempC: number,
) {
    if (!profile || !positive(heightMm) || !nominal || !trip || !Number.isFinite(tempC)) return null;
    let section;
    try {
        section = getSerieASectionProperties(profile);
    } catch {
        return null;
    }
    const result = computeCampbellDiagram({
        stageName,
        bladeHeightM: heightMm / 1000,
        dMeanM: diameter,
        nominalRpm: nominal,
        tripRpm: trip,
        materialId,
        tempC,
        section,
    });
    const band = {
        f1MinHz: result.f1MinNominalHz,
        f1MaxHz: result.f1MaxNominalHz,
        f1MinTripHz: evalDynamicHz(result.f1MinStaticHz, trip),
        f1MaxTripHz: evalDynamicHz(result.f1MaxStaticHz, trip),
    };
    return Object.values(band).every(Number.isFinite) ? band : null;
}

function nearMultiple(a: number | null, b: number | null) {
    if (!a || !b) return false;
    const ratio = Math.max(a, b) / Math.min(a, b);
    const multiple = Math.round(ratio);
    return Math.abs(ratio - multiple) <= 0.02 * multiple;
}

export function buildForcedVibrationExportPackage(
    projectName: string,
    response: FullTurbineResponse,
    geometry: Geometry,
) {
    const req = Array.isArray(geometry) ? null : geometry;
    const fluid = buildCfdExportPackage(projectName, response, geometry).stages;
    const mechanical = buildFeaExportPackage(projectName, response, geometry).stages;
    const trip = positive(req?.rotor_dynamics?.tripRpm);
    const stages = response.stages.map((s, i) => {
        const f = fluid[i],
            m = mechanical[i];
        const nominalRpm = positive(f.rpm);
        const tripRpm = trip ?? (nominalRpm ? finite((nominalRpm * 11) / 10) : null);
        const fShaftNominalHz = nominalRpm ? nominalRpm / 60 : null;
        const fShaftTripHz = tripRpm ? tripRpm / 60 : null;
        const first = s.stage_global === 1;
        const segments = first ? req?.injector_segments : null;
        const injectorSegments =
            segments?.length && segments.every((x) => Number.isSafeInteger(x.nozzle_count) && x.nozzle_count > 0)
                ? segments.map((x) => x.nozzle_count).join(" / ")
                : null;
        const partialAdmissionExcitation = first && f.ePartial != null && f.ePartial < 1;
        const active = first
            ? positive(s.admission?.activeSegments ?? (injectorSegments ? segments?.length : null))
            : null;
        const band = naturalBand(
            m.profileRef,
            s.l2_mm,
            s.d_mean_m,
            f.stageLabel,
            nominalRpm,
            tripRpm,
            m.bladeMaterialId,
            s.T_out_c,
        );
        function excitation(label: string, order: number | null) {
            const nominalHz = order && fShaftNominalHz ? finite(order * fShaftNominalHz) : null;
            const tripHz = order && fShaftTripHz ? finite(order * fShaftTripHz) : null;
            // Under Southwell, natural frequency / excitation decreases monotonically
            // with speed. The endpoint ratios bound the whole interval, including crossings.
            let marginPct: number | null = null;
            if (band && nominalHz && tripHz) {
                const lower = Math.min(band.f1MinHz / nominalHz, band.f1MinTripHz / tripHz);
                const upper = Math.max(band.f1MaxHz / nominalHz, band.f1MaxTripHz / tripHz);
                marginPct = finite(100 * Math.max(0, lower - 1, 1 - upper));
            }
            return { label, order, nominalHz, tripHz, marginPct };
        }
        const shaft = Array.from({ length: 6 }, (_, k) => excitation(k + 1 + "EO", k + 1));
        const npf = excitation("NPF", f.z1);
        const admission = [1, 2, 3].map((k) =>
            excitation(
                "Admission" + k,
                active && (partialAdmissionExcitation || injectorSegments) ? finite(active * k) : null,
            ),
        );
        const nearest = [...shaft, npf]
            .filter((h) => h.marginPct != null)
            .sort((a, b) => a.marginPct! - b.marginPct!)[0];
        const minMarginPct = nearest?.marginPct ?? null;
        const harmonicResponseRequired = minMarginPct != null && minMarginPct < 10;
        const b = s.bladeStress;
        const steadyStressMPa = finite(b?.combinedStressMPa ?? b?.airfoilRootStressMPa);
        const fatigue =
            steadyStressMPa != null && Number.isFinite(s.T_out_c)
                ? evaluateGoodmanFatigue({
                      steadyStressMPa,
                      bendingStressMPa: b?.bendingStressMPa ?? 0,
                      materialId: m.bladeMaterialId,
                      tempC: s.T_out_c,
                  })
                : null;
        const nd = f.z1 && f.z2 ? f.z1 % f.z2 : null;
        return {
            stageLabel: f.stageLabel,
            sectionIndex: f.sectionIndex,
            statorRole: f.statorRole,
            profileRef: m.profileRef,
            fixationCode: m.fixationCode,
            bladeHeightMm: f.bladeHeightMm,
            dMeanMm: f.dMeanMm,
            z1: f.z1,
            z2: f.z2,
            injectorSegments,
            activeSegments: active,
            ePartial: f.ePartial,
            nominalRpm,
            tripRpm,
            tripRpmEstimated: trip == null && tripRpm != null,
            fShaftNominalHz,
            fShaftTripHz,
            f1MinHz: band?.f1MinHz ?? null,
            f1MaxHz: band?.f1MaxHz ?? null,
            f1MinTripHz: band?.f1MinTripHz ?? null,
            f1MaxTripHz: band?.f1MaxTripHz ?? null,
            harmonics: { shaft, npf, admission },
            resonanceChecks: {
                nearestHarmonicOrder: nearest?.label ?? null,
                minMarginPct,
                safeDiagramRecommended: harmonicResponseRequired || f.z1 != null,
                npfNodalDiameter: nd != null && f.z2 ? Math.min(nd, f.z2 - nd) : null,
            },
            steadyStressMPa,
            goodmanAllowableAlternatingMPa: fatigue
                ? finite(Math.max(0, fatigue.enduranceLimitMPa * (1 - fatigue.meanStressMPa / fatigue.ultimateMPa)))
                : null,
            hcfStatus: b?.fatigue?.status ?? null,
            recommendedChecks: {
                harmonicResponseRequired,
                partialAdmissionExcitation,
                acousticInteractionCheck: (f.mach1 ?? 0) >= 0.9 || nearMultiple(f.z1, f.z2),
            },
        };
    });
    return {
        projectName,
        notes: [
            "1F uses nominal and trip speeds. Margin is distance to the Southwell band divided by excitation frequency. Inside the band counts as zero for screening.",
            "Nearest order uses 1EO through 6EO and NPF. Admission orders are reported separately at 1x, 2x and 3x active segments.",
            "Acoustic screening uses Mach 1 >= 0.9 or blade-count ratios within 2% of an integer. Goodman limit is at unit safety factor.",
            "Frequencies only. Supply forcing amplitudes, phases and damping for response analysis.",
        ],
        stages,
    };
}

export type ForcedVibrationExportPackage = ReturnType<typeof buildForcedVibrationExportPackage>;
export type ForcedVibrationStageSpec = ForcedVibrationExportPackage["stages"][number];

export function formatForcedVibrationJson(pkg: ForcedVibrationExportPackage) {
    return JSON.stringify(pkg, null, 2);
}
export function formatForcedVibrationCsv(pkg: ForcedVibrationExportPackage) {
    return boundaryCsv(
        pkg.stages.map(({ harmonics, resonanceChecks, recommendedChecks, ...stage }) => {
            const columns: Record<string, number | null> = {};
            for (const h of [...harmonics.shaft, harmonics.npf, ...harmonics.admission]) {
                columns[h.label + "Order"] = h.order;
                columns[h.label + "NominalHz"] = h.nominalHz;
                columns[h.label + "TripHz"] = h.tripHz;
                columns[h.label + "MarginPct"] = h.marginPct;
            }
            return { projectName: pkg.projectName, ...stage, ...columns, ...resonanceChecks, ...recommendedChecks };
        }),
    );
}
