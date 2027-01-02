"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildFeaExportPackage = buildFeaExportPackage;
exports.formatFeaBoundaryJson = formatFeaBoundaryJson;
exports.formatFeaBoundaryCsv = formatFeaBoundaryCsv;
const exportCfd_1 = require("./exportCfd");
const boundaryCsv_1 = require("./boundaryCsv");
const fixationsST20_2_1 = require("./fixationsST20_2");
const catalogRegistry_1 = require("./catalogRegistry");
const creep_1 = require("./creep");
const materials_1 = require("./materials");
const mechanics_1 = require("./mechanics");
const sectionProperties_1 = require("./sectionProperties");
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
function material(id, temp) {
    const spec = materials_1.MATERIALS[id];
    const point = spec && temp != null ? (0, materials_1.interpolateMaterialAtTemp)(id, temp) : null;
    return {
        dataSource: spec?.dataSource === "certificate" ? "certified" : "typical",
        yieldStrengthAtTempMPa: num(point?.yieldMPa),
        elasticModulusAtTempGPa: point ? num(point.youngModulusMPa / 1000) : null,
        densityKgM3: num(spec?.densityKgM3),
        thermalExpansionCoeff1e6K: null,
    };
}
function sectionProperties(ref, airfoil, fixation) {
    const cat = (0, mechanics_1.resolveStageCatalog)(ref);
    const tb = cat.fixationTB25 ?? cat.fixationTB32 ?? cat.fixationTB40;
    const custom = ref?.type === "CUSTOM_COMBO" ? ref : null;
    const code = custom?.rootCode ??
        fixation ??
        (tb
            ? "TB" + tb.topWidthMm
            : cat.fixationHG
                ? "HG-" + cat.fixationHG.size
                : cat.fixationTB
                    ? "TB" + cat.fixationTB.size
                    : null);
    const root = code ? (0, catalogRegistry_1.getRootByCode)(code) : undefined;
    const st = code === fixationsST20_2_1.FIXATION_ST20_2.code ? fixationsST20_2_1.FIXATION_ST20_2 : null;
    const profileRef = custom?.airfoilCode ?? airfoil ?? cat.airfoil?.code ?? ref?.type ?? null;
    let props;
    if (profileRef) {
        try {
            props = (0, sectionProperties_1.getSerieASectionProperties)(profileRef);
        }
        catch {
            /* Some catalog entries only have tabulated area and mass. */
        }
    }
    return {
        profileRef,
        fixationCode: code,
        rootAxialWidthMm: num(custom?.defaultRootAxialWidthMm ??
            root?.topWidthMm ??
            tb?.topWidthMm ??
            st?.topWidthMm ??
            cat.fixationHG?.baseWidth ??
            cat.fixationTB?.L1),
        rootNeckWidthMm: num(root?.neck1WidthMm ?? tb?.neck1WidthMm ?? st?.neck1WidthMm ?? cat.fixationHG?.neckWidth),
        rootSecondNeckWidthMm: num(root?.neck2WidthMm ?? tb?.neck2WidthMm),
        rootHeightMm: num(root?.totalHeightMm ?? tb?.totalHeightMm ?? st?.totalHeightMm ?? cat.fixationHG?.totalHeight),
        rootFlankAngleDeg: num(root?.flankAngleDeg ?? tb?.flankAngleDeg ?? cat.fixationHG?.flankAngleDeg),
        areaMm2: num(cat.airfoil?.areaMm2 ?? props?.areaMm2),
        iMinMm4: num(props?.iMinMm4),
        iMaxMm4: num(props?.iMaxMm4),
        wMinMm3: num(props?.wMinMm3),
        wMaxMm3: num(props?.wMaxMm3),
        massPerMeterKgM: num(cat.airfoil?.weightKgPerM),
    };
}
function stages(response, geometry) {
    const req = Array.isArray(geometry) ? null : geometry;
    const sections = Array.isArray(geometry) ? geometry : geometry.sections_geometry;
    const offsets = new Map();
    const bladeMaterialId = req?.blade_material_id ?? "X20CrMo13";
    const rotorMaterialId = req?.shaft_material_id ?? "28CrMoNiV4-9";
    const fluid = (0, exportCfd_1.buildCfdExportPackage)("", response, geometry).stages;
    return response.stages.map((s, index) => {
        const i = offsets.get(s.section) ?? 0;
        offsets.set(s.section, i + 1);
        const g = sections[s.section - 1];
        const f = fluid[index];
        const b = s.bladeStress;
        const profile = sectionProperties(g?.profile_ref?.[i] ?? null, b?.airfoilCode, b?.fixationCode);
        const prev = response.stages[index - 1];
        const inletK = num(s.inletStaticK ?? (index === 0 ? req?.T_in_k : null));
        const inletPa = num(s.inletStaticPa ?? (index === 0 ? req?.P_in_pa : null));
        const tSteamInC = inletK == null ? num(prev?.T_out_c) : num(inletK - 273.15);
        const pSteamInBar = inletPa == null ? num(prev?.P_out_bar) : num(inletPa / 1e5);
        const tSteamOutC = num(s.T_out_c);
        const tBladeRefC = tSteamInC != null && tSteamOutC != null ? num((tSteamInC + tSteamOutC) / 2) : null;
        const blade = material(bladeMaterialId, tBladeRefC);
        const rotor = material(rotorMaterialId, tBladeRefC);
        const creepRequired = tBladeRefC != null && tBladeRefC >= 350;
        const thermalTransientRequired = tSteamInC != null && (tSteamInC >= 400 || (tSteamOutC != null && Math.abs(tSteamInC - tSteamOutC) >= 80));
        const flow = num(s.massFlowKgS ?? (s.section === 1 ? req?.m_dot_in_kg_s : null));
        const aero = flow != null && f.alpha1Deg != null && f.p1StaticPa != null && f.p2StaticPa != null
            ? (0, mechanics_1.computeStageAeroForces)({
                massFlowKgS: flow,
                c1MS: s.c1_m_s,
                alpha1Deg: f.alpha1Deg,
                c2MS: s.c2_m_s,
                alpha2Deg: s.alpha2_deg,
                p1StaticPa: f.p1StaticPa,
                p2StaticPa: f.p2StaticPa,
                annulusAreaM2: (Math.PI * s.d_mean_m * s.l2_mm) / 1000,
                bladeCount: f.z2 ?? undefined,
            })
            : null;
        const ru = num(aero?.tangentialPerBladeN), ra = num(aero?.axialPerBladeN);
        const sf = num(b?.safety?.safetyFactor);
        const stress = num(b?.safety?.stressMPa);
        const curve = materials_1.MATERIALS[bladeMaterialId]?.creep?.curve;
        const goodman = num(b?.fatigue?.goodmanSafetyFactor);
        const centrifugalStress = num(b?.airfoilRootStressMPa ?? s.centrifugal_stress_mpa);
        const highLoad = centrifugalStress != null &&
            blade.yieldStrengthAtTempMPa != null &&
            centrifugalStress >= blade.yieldStrengthAtTempMPa / 2;
        return {
            stageLabel: f.stageLabel,
            sectionIndex: s.section,
            ...profile,
            profileSize: f.rotorSize,
            rootAxialWidthMm: num(g?.root_axial_width_mm?.[i] ?? profile.rootAxialWidthMm),
            dMeanMm: f.dMeanMm,
            dCollarMm: f.dCollarMm,
            bladeHeightMm: f.bladeHeightMm,
            z2: f.z2,
            sectorAngleRotorDeg: f.sectorAngleRotorDeg,
            rpm: f.rpm,
            omegaRadS: f.omegaRadS,
            centrifugalForceN: num(b?.centrifugalForceN),
            shroudCentrifugalForceN: num(b?.shroudStress?.shroudCentrifugalForceN),
            centrifugalStressMPa: centrifugalStress,
            tangentialForceRuN: ru,
            axialForceRaN: ra,
            tangentialForceRuTotalN: num(aero?.tangentialTotalN),
            axialForceRaTotalN: num(aero?.axialTotalN),
            bendingMomentNm: ru != null && ra != null ? num((Math.hypot(ru, ra) * s.l2_mm) / 2000) : null,
            stressFixationCode1D: b?.fixationCode ?? null,
            stressBladeCount1D: num(b?.stressBladeCount),
            sigmaCombinedMPa: num(b?.combinedStressMPa),
            safetyFactor: sf,
            stressStatus: b?.safety?.status ?? null,
            tSteamInC,
            tSteamOutC,
            tBladeRefC,
            pSteamInBar,
            pSteamOutBar: f.p2StaticBar,
            thermalGradientNote: creepRequired ? "Check thermal gradients during startup and shutdown." : null,
            bladeMaterialId,
            rotorMaterialId,
            ...blade,
            rotorDataSource: rotor.dataSource,
            rotorYieldStrengthAtTempMPa: rotor.yieldStrengthAtTempMPa,
            rotorElasticModulusAtTempGPa: rotor.elasticModulusAtTempGPa,
            rotorDensityKgM3: rotor.densityKgM3,
            rotorThermalExpansionCoeff1e6K: rotor.thermalExpansionCoeff1e6K,
            creepLifeHours: num(b?.creep?.ruptureHours),
            larsonMillerP: curve?.length && stress != null && stress > 0 ? num((0, creep_1.interpolateLmpFromStress)(curve, stress)) : null,
            fatigueGoodmanRatio: goodman != null && goodman > 0 ? num(1 / goodman) : null,
            recommendedChecks: {
                toothContactAnalysis: /^TB/i.test(profile.fixationCode ?? "") || highLoad,
                creepRequired,
                thermalTransientRequired,
                notchFactorWarning: blade.dataSource === "typical" || (sf != null && sf < 2),
            },
        };
    });
}
function buildFeaExportPackage(projectName, response, geometry) {
    return {
        projectName,
        notes: [
            "Ru and Ra are per blade at specified Z2. Total forces are for the entire row. Bending assumes midspan loading.",
            "1D stress, safety and life use the solver blade count and outlet temperature. Material properties use mean steam temperature as a proxy.",
            "Contact screening: TB or centrifugal stress at least 50% of blade yield. Validate stress concentration factors at root fillets.",
            "Do not double count centrifugal forces with rotational body loads. Supply contact geometry, thermal properties and transient histories before simulation.",
        ],
        stages: stages(response, geometry),
    };
}
function formatFeaBoundaryJson(pkg) {
    return JSON.stringify(pkg, null, 2);
}
function formatFeaBoundaryCsv(pkg) {
    return (0, boundaryCsv_1.boundaryCsv)(pkg.stages.map(({ recommendedChecks, ...stage }) => ({
        projectName: pkg.projectName,
        ...stage,
        ...recommendedChecks,
    })));
}
