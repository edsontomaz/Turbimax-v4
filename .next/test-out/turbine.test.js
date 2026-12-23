"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_fs_1 = require("node:fs");
const node_path_1 = __importDefault(require("node:path"));
const node_test_1 = require("node:test");
const campbell_1 = require("./campbell");
const curtisStage_1 = require("./curtisStage");
const cycleBalance_1 = require("./cycleBalance");
const fixations_1 = require("./fixations");
const fixationsHG_1 = require("./fixationsHG");
const fixationsTB25_1 = require("./fixationsTB25");
const fixationsTB32_1 = require("./fixationsTB32");
const fixationsTB40_1 = require("./fixationsTB40");
const iapwsIf97_1 = require("./iapwsIf97");
const materials_1 = require("./materials");
const mechanics_1 = require("./mechanics");
const nozzleGoverning_1 = require("./nozzleGoverning");
const profiles20R60_1 = require("./profiles20R60");
const profiles25A115_1 = require("./profiles25A115");
const profiles32A115_1 = require("./profiles32A115");
const profiles36A115_1 = require("./profiles36A115");
const profiles50A127_1 = require("./profiles50A127");
const sectionProperties_1 = require("./sectionProperties");
const solver_1 = require("./solver");
const stage1d_1 = require("./stage1d");
const steamProps_1 = require("./steamProps");
const valveSizing_1 = require("./valveSizing");
(0, node_test_1.describe)("IAPWS-IF97 & SteamProperties", () => {
    (0, node_test_1.it)("valida pressão e temperatura de saturação (Região 4)", () => {
        // 100 °C (373.15 K) -> ~1.01418 bar
        const p100 = (0, iapwsIf97_1.pSat)(373.15);
        strict_1.default.ok(Math.abs(p100 / 1e5 - 1.01418) < 0.005, `pSat(373.15K) = ${p100}`);
        // 10 bar (1 MPa) -> ~453.03 K (179.88 °C)
        const t10 = (0, iapwsIf97_1.tSat)(1.0e6);
        strict_1.default.ok(Math.abs(t10 - 453.03) < 0.1, `tSat(1MPa) = ${t10}`);
    });
    (0, node_test_1.it)("valida vapor superaquecido (Região 2) e inversões (P,h), (P,s), (h,s)", () => {
        // Ponto oficial IAPWS-IF97 Tabela 15: P = 0.35 MPa, T = 500 K (ou 3 MPa, 700 K)
        const st = steamProps_1.SteamProperties.from_pt(3.0e6, 700.0);
        strict_1.default.equal(st.phase, "superheated");
        strict_1.default.ok(Math.abs(st.h / 1e3 - 3294.0) < 15.0, `h = ${st.h / 1e3} kJ/kg`);
        const stPh = steamProps_1.SteamProperties.from_ph(st.P, st.h);
        strict_1.default.ok(Math.abs(stPh.T - st.T) < 0.05, `from_ph T diff = ${Math.abs(stPh.T - st.T)}`);
        const stPs = steamProps_1.SteamProperties.from_ps(st.P, st.s);
        strict_1.default.ok(Math.abs(stPs.h - st.h) < 50.0, `from_ps h diff = ${Math.abs(stPs.h - st.h)}`);
        const stHs = steamProps_1.SteamProperties.from_hs(st.h, st.s);
        strict_1.default.ok(Math.abs(stHs.P - st.P) / st.P < 1e-3, `from_hs P rel diff = ${Math.abs(stHs.P - st.P) / st.P}`);
    });
    (0, node_test_1.it)("gera curva de saturação x=1.00 e limite de erosão x=0.88", () => {
        const dome = steamProps_1.SteamProperties.saturation_curves();
        strict_1.default.ok(dome.x_100.length > 30);
        strict_1.default.equal(dome.x_100.length, dome.x_088.length);
    });
});
(0, node_test_1.describe)("Presets Reais (Modelo 1 e Modelo 2)", () => {
    for (const filename of ["modelo_1.tmx.json", "modelo_2.tmx.json"]) {
        (0, node_test_1.it)(`resolve ${filename} com fechamento de energia < 0.1%`, () => {
            const raw = (0, node_fs_1.readFileSync)(node_path_1.default.join(process.cwd(), "presets", filename), "utf-8");
            const req = JSON.parse(raw);
            const res = solver_1.TurbineSolver.solve_full_turbine({
                P_in: req.P_in_pa,
                T_in: req.T_in_k,
                P_ex: req.P_ex_pa,
                m_dot_in: req.m_dot_in_kg_s,
                extractions: req.extractions.map((e) => ({
                    pressure: e.pressure_pa,
                    mass_flow: e.mass_flow_kg_s,
                })),
                rpm: req.rpm,
                section_diameters: req.sections_geometry.map((s) => s.d_mean_m),
                section_reactions: req.sections_geometry.map((s) => s.reaction),
                e_partial_first_stage: req.e_partial_first_stage,
                P_chamber_pa: req.P_chamber_pa ?? null,
            });
            strict_1.default.ok(res.total_power_mw > 1.0, `Potência inválida: ${res.total_power_mw}`);
            const maxErr = Math.max(...res.sections_channel.map((c) => c.energy_balance_error_pct));
            strict_1.default.ok(maxErr < 0.1, `Erro de balanço energético elevado: ${maxErr}%`);
        });
    }
});
(0, node_test_1.describe)("Roda Curtis, Regulação por Bocais e Válvulas", () => {
    (0, node_test_1.it)("fecha balanço energético interno da Roda Curtis (< 0.01%)", () => {
        const inlet = steamProps_1.SteamProperties.from_pt(8.8e6, 535 + 273.15);
        const out = curtisStage_1.CurtisStageSolver.solve({
            inlet_state: inlet,
            P_out: 5.2e6,
            mass_flow: 60,
            rpm: 3000,
            d_mean: 1.0,
            e_partial: 0.55,
        });
        strict_1.default.ok(out.power_kw > 0);
        strict_1.default.ok(out.energy_closure_error_pct < 0.01);
    });
    (0, node_test_1.it)("simula abertura sequencial V1–V4 no NozzleGoverningSolver", () => {
        const cfg = {
            P_in_design_pa: 4.268e6,
            T_in_design_k: 723.15,
            P_chamber_design_pa: 2.258e6,
            P_ex_design_pa: 2.5e5,
            m_dot_design_kg_s: 52.39,
            valves: [
                { name: "V1", max_flow_kg_s: 18, n_nozzles: 14 },
                { name: "V2", max_flow_kg_s: 14, n_nozzles: 11 },
                { name: "V3", max_flow_kg_s: 12, n_nozzles: 9 },
                { name: "V4", max_flow_kg_s: 10, n_nozzles: 8 },
            ],
            d_mean_reg_m: 0.6725,
            rpm: 6000,
        };
        const low = nozzleGoverning_1.NozzleGoverningSolver.solve_point(cfg, 15.0);
        const high = nozzleGoverning_1.NozzleGoverningSolver.solve_point(cfg, 50.0);
        strict_1.default.ok(high.P_chamber_bar > low.P_chamber_bar);
        strict_1.default.ok(high.power_internal_kw > low.power_internal_kw);
    });
    (0, node_test_1.it)("dimensiona válvula de sede dupla com 2 cones sequenciais", () => {
        const sz = valveSizing_1.ValveSizing.size_valve({
            name: "V1",
            flow_kg_s: 16.0,
            P_in_pa: 4.268e6,
            T_in_k: 723.15,
            seat_type: "double",
            cones: [
                { l_cone_m: 0.012, alpha_cone_deg: 20 },
                { l_cone_m: 0.018, alpha_cone_deg: 35 },
            ],
        });
        strict_1.default.ok(sz.d1_mm > 0);
        strict_1.default.ok(sz.recommended_stroke_mm >= sz.min_full_open_lift_mm);
        strict_1.default.equal(sz.evaluation.cone_count, 2);
    });
    (0, node_test_1.it)("calcula balanço de ciclo 0D com extração", () => {
        const bal = cycleBalance_1.CycleBalance.solve(6.9e6, 758.15, 7200, 16.67, [
            { pressure: 2.4e6, mass_flow: 7.7 },
        ]);
        strict_1.default.equal(bal.sections.length, 2);
        strict_1.default.ok(bal.total_internal_power_mw > 0);
    });
    (0, node_test_1.it)("consulta catálogo de fixação TB por número e código", () => {
        strict_1.default.equal(fixations_1.FIXATIONS_TB.length, 22);
        const tb16 = (0, fixations_1.getFixationTB)(16);
        strict_1.default.equal(tb16.B1, 9.6);
        strict_1.default.equal(tb16.L1, 17.2);
        const tb80 = (0, fixations_1.getFixationTB)("tb80");
        strict_1.default.equal(tb80.size, 80);
        strict_1.default.equal(tb80.B2, 59.0);
        strict_1.default.throws(() => (0, fixations_1.getFixationTB)("TB999"), /Tamanho TB não encontrado/);
    });
    (0, node_test_1.it)("consulta catálogo de perfil 20R60 (12 tamanhos: 16..100)", () => {
        strict_1.default.equal(profiles20R60_1.PROFILES_20R60.length, 12);
        const p16 = (0, profiles20R60_1.getProfile20R60)(16);
        strict_1.default.equal(p16.B1, 10.6);
        strict_1.default.equal(p16.NTp, 18.0);
        const p100 = (0, profiles20R60_1.getProfile20R60)(100);
        strict_1.default.equal(p100.fillets, 10);
        strict_1.default.equal(p100.H1, 42.5);
        strict_1.default.throws(() => (0, profiles20R60_1.getProfile20R60)(12.5), /Tamanho 20R60 não encontrado/);
        const resolvedTb = (0, mechanics_1.resolveStageCatalog)({ type: "TB", size: 25 });
        strict_1.default.equal(resolvedTb.fixationTB?.L1, 27.1);
        const resolved20 = (0, mechanics_1.resolveStageCatalog)({ type: "20R60", size: 20 });
        strict_1.default.equal(resolved20.profile20R60?.B1, 13.2);
        strict_1.default.equal(fixationsHG_1.FIXATIONS_HG.length, 2);
        strict_1.default.equal((0, fixationsHG_1.getFixationHG)("HG16").totalHeight, 19);
        strict_1.default.equal((0, fixationsHG_1.getFixationHG)("HG16").neckWidth, 9);
        strict_1.default.equal((0, fixationsHG_1.getFixationHG)("HG20").totalHeight, 24);
        strict_1.default.throws(() => (0, fixationsHG_1.getFixationHG)("HG99"), /Tamanho HG não encontrado/);
        strict_1.default.equal(profiles25A115_1.PROFILE_25A115.points.length, 16);
        strict_1.default.equal(profiles25A115_1.PROFILE_25A115.arcs.length, 16);
        const resolved25 = (0, mechanics_1.resolveStageCatalog)({ type: "25A115", size: 25, fixationHG: 20 });
        strict_1.default.equal(resolved25.fixationHG?.neckWidth, 11);
        strict_1.default.equal(resolved25.airfoil?.areaMm2, 167.63);
        const resolved20A = (0, mechanics_1.resolveStageCatalog)({ type: "20A115", size: 20, fixationHG: 20 });
        strict_1.default.equal(resolved20A.fixationHG?.baseWidth, 20);
        strict_1.default.deepEqual((0, mechanics_1.resolveStageCatalog)(null), {});
    });
    (0, node_test_1.it)("calcula força centrífuga e tensões para 25A115 / HG-20", () => {
        const res = (0, mechanics_1.evaluateBladeRootStressFromCatalog)({
            dMeanM: 0.5,
            bladeHeightM: 0.055,
            rpm: 6000,
            profileRef: { type: "25A115", size: 25, fixationHG: 20 },
            rootAxialWidthMm: 22,
        });
        strict_1.default.ok(res && res.usedCatalog);
        strict_1.default.equal(res.airfoilCode, "25A115");
        strict_1.default.equal(res.fixationCode, "HG-20");
        strict_1.default.ok(res.centrifugalForceN > 0);
        strict_1.default.ok((res.airfoilRootStressMPa ?? 0) > 0);
        strict_1.default.ok((res.neckStressMPa ?? 0) > 0);
        const res16 = (0, mechanics_1.evaluateBladeRootStressFromCatalog)({
            dMeanM: 0.5,
            bladeHeightM: 0.055,
            rpm: 6000,
            profileRef: { type: "25A115", size: 25, fixationHG: 16 },
            rootAxialWidthMm: 16,
        });
        strict_1.default.ok(res16 && res16.usedCatalog);
        strict_1.default.equal(res16.fixationCode, "HG-16");
        strict_1.default.ok((res16.neckStressMPa ?? 0) > (res.neckStressMPa ?? 0));
    });
    (0, node_test_1.it)("avalia materiais, propriedades de seção 25A115, forças aero, empuxo, torção e pés HG-20/TB", () => {
        const mat = (0, materials_1.interpolateMaterialAtTemp)("X20CrMo13", 300);
        strict_1.default.ok(mat.yieldMPa > 450 && mat.yieldMPa < 530);
        const sf = (0, materials_1.evaluateSafetyFactor)({
            materialId: "X20CrMo13",
            tempC: 400,
            stressMPa: 200,
        });
        strict_1.default.equal(sf.status, "ok");
        strict_1.default.ok(sf.safetyFactor > 2.0);
        const sec = (0, sectionProperties_1.getSerieASectionProperties)("25A115");
        strict_1.default.ok(sec.areaMm2 > 140 && sec.areaMm2 < 200);
        strict_1.default.ok(sec.iMaxMm4 > sec.iMinMm4);
        strict_1.default.ok(sec.wMinMm3 > 0);
        const aero = (0, mechanics_1.computeStageAeroForces)({
            massFlowKgS: 50,
            c1MS: 380,
            alpha1Deg: 15,
            c2MS: 120,
            alpha2Deg: 80,
            p1StaticPa: 3.0e6,
            p2StaticPa: 2.8e6,
            annulusAreaM2: 0.12,
            bladeCount: 80,
        });
        strict_1.default.ok(aero.tangentialTotalN > 0);
        strict_1.default.ok((aero.tangentialPerBladeN ?? 0) > 0);
        const combined = (0, sectionProperties_1.computeCombinedRootStressMPa)({
            centrifugalStressMPa: 120,
            tangentialForcePerBladeN: aero.tangentialPerBladeN ?? 0,
            axialForcePerBladeN: aero.axialPerBladeN ?? 0,
            bladeHeightM: 0.055,
            section: sec,
        });
        strict_1.default.ok(combined.combinedStressMPa > 120);
        const thrust = (0, mechanics_1.computeNetAxialThrust)({
            stageAxialForcesN: [80000, 50000],
            balancePiston: {
                diameterM: 0.336,
                shaftDiameterM: 0.207,
                pHighPa: 2.258e6,
                pLowPa: 0.25e6,
            },
            bearingMaxThrustN: 120000,
        });
        strict_1.default.equal(thrust.status, "ok");
        const torsion = (0, mechanics_1.computeShaftTorsion)({
            powerWatts: 15e6,
            rpm: 6000,
            shaftDiameterMm: 200,
        });
        strict_1.default.ok(torsion.torqueNm > 20000);
        strict_1.default.ok(torsion.nominalShearMPa > 0);
        const hgRoot = (0, mechanics_1.evaluateHG20RootDetails)({
            centrifugalForceN: 25000,
            hg: (0, fixationsHG_1.getFixationHG)(20),
            rootAxialWidthMm: 22,
        });
        strict_1.default.equal(hgRoot.fixationCode, "HG-20");
        strict_1.default.ok(hgRoot.bearingStressMPa > 0 && hgRoot.shearStressMPa > 0);
        const tbRoot = (0, mechanics_1.evaluateTBRootDetails)({
            centrifugalForceN: 25000,
            tb: (0, fixations_1.getFixationTB)(25),
        });
        strict_1.default.equal(tbRoot.fixationCode, "TB25");
        strict_1.default.ok(tbRoot.bearingStressMPa > 0 && tbRoot.shearStressMPa > 0);
        const tb25 = (0, mechanics_1.evaluateTB25RootDetails)({
            centrifugalForceN: 30000,
            tb25: fixationsTB25_1.FIXATION_TB25_32A115,
            rootAxialWidthMm: 25,
        });
        strict_1.default.equal(tb25.fixationCode, "TB25");
        strict_1.default.ok(tb25.neck1StressMPa > 0 && tb25.neck2StressMPa > 0);
        strict_1.default.equal(tb25.governingTensileStressMPa, Math.max(tb25.neck1StressMPa, tb25.neck2StressMPa));
        strict_1.default.ok(tb25.bearingStressMPa > 0 && tb25.shearStressMPa > 0);
    });
    (0, node_test_1.it)("calcula análise modal e Diagrama de Campbell para 25A115", () => {
        const sec = (0, sectionProperties_1.getSerieASectionProperties)("25A115");
        const campbell = (0, campbell_1.computeCampbellDiagram)({
            stageName: "E1",
            bladeHeightM: 0.055,
            dMeanM: 0.6725,
            nominalRpm: 6000,
            materialId: "X22CrMoV12-1",
            tempC: 420,
            section: sec,
            nozzleCount: 73,
        });
        strict_1.default.equal(campbell.stageName, "E1");
        strict_1.default.ok(campbell.f1MinStaticHz > 0);
        strict_1.default.ok(campbell.f1MaxStaticHz > campbell.f1MinStaticHz);
        strict_1.default.ok(campbell.f1MinNominalHz > campbell.f1MinStaticHz);
        strict_1.default.equal(campbell.curve.length, 25);
        strict_1.default.equal(campbell.risksAtNominal.length, 14); // 6 EO + 1 NPF x 2 modos
    });
    (0, node_test_1.it)("valida perfil 36A115 e fixação TB32 (catálogo, seção e tensões)", () => {
        strict_1.default.equal(profiles36A115_1.PROFILE_36A115.points.length, 16);
        strict_1.default.equal(profiles36A115_1.PROFILE_36A115.arcs.length, 16);
        strict_1.default.equal(profiles36A115_1.PROFILE_36A115.areaMm2, 348.6);
        const sec36 = (0, sectionProperties_1.getSerieASectionProperties)("36A115");
        strict_1.default.ok(sec36.areaMm2 > 300 && sec36.iMaxMm4 > sec36.iMinMm4);
        const tb32 = (0, mechanics_1.evaluateTB32RootDetails)({
            centrifugalForceN: 45000,
            tb32: fixationsTB32_1.FIXATION_TB32_36A115,
            rootAxialWidthMm: 32,
        });
        strict_1.default.equal(tb32.fixationCode, "TB32");
        strict_1.default.ok(tb32.neck1StressMPa > 0 && tb32.neck2StressMPa > 0);
        strict_1.default.equal(tb32.governingTensileStressMPa, Math.max(tb32.neck1StressMPa, tb32.neck2StressMPa));
        strict_1.default.ok(tb32.bearingStressMPa > 0 && tb32.shearStressMPa > 0);
        const stress = (0, mechanics_1.evaluateBladeRootStressFromCatalog)({
            dMeanM: 0.72,
            bladeHeightM: 0.085,
            rpm: 6000,
            profileRef: { type: "36A115", size: 36, fixationTB32: 32 },
            rootAxialWidthMm: 32,
        });
        strict_1.default.ok(stress && stress.usedCatalog);
        strict_1.default.equal(stress.airfoilCode, "36A115");
        strict_1.default.equal(stress.fixationCode, "TB32");
        strict_1.default.ok((stress.airfoilRootStressMPa ?? 0) > 0);
        strict_1.default.ok((stress.neckStressMPa ?? 0) > 0);
    });
    (0, node_test_1.it)("valida perfil 50A127 (fechamento R18) e fixação TB40", () => {
        strict_1.default.equal(profiles50A127_1.PROFILE_50A127.points.length, 20);
        strict_1.default.equal(profiles50A127_1.PROFILE_50A127.arcs.length, 19);
        strict_1.default.equal(profiles50A127_1.PROFILE_50A127.closingArcId, "R18");
        const sec50 = (0, sectionProperties_1.getSerieASectionProperties)("50A127");
        strict_1.default.ok(sec50.areaMm2 > 400 && sec50.iMaxMm4 > sec50.iMinMm4);
        const tb40 = (0, mechanics_1.evaluateTB40RootDetails)({
            centrifugalForceN: 70000,
            tb40: fixationsTB40_1.FIXATION_TB40_50A127,
            rootAxialWidthMm: 40,
        });
        strict_1.default.equal(tb40.fixationCode, "TB40");
        strict_1.default.ok(tb40.neck1StressMPa > 0 && tb40.neck2StressMPa > 0);
        strict_1.default.equal(tb40.governingTensileStressMPa, Math.max(tb40.neck1StressMPa, tb40.neck2StressMPa));
        strict_1.default.ok(tb40.bearingStressMPa > 0 && tb40.shearStressMPa > 0);
        const stress = (0, mechanics_1.evaluateBladeRootStressFromCatalog)({
            dMeanM: 0.85,
            bladeHeightM: 0.12,
            rpm: 6000,
            profileRef: { type: "50A127", size: 50, fixationTB40: 40 },
            rootAxialWidthMm: 40,
        });
        strict_1.default.ok(stress && stress.usedCatalog);
        strict_1.default.equal(stress.airfoilCode, "50A127");
        strict_1.default.equal(stress.fixationCode, "TB40");
        strict_1.default.ok((stress.airfoilRootStressMPa ?? 0) > 0);
        strict_1.default.ok((stress.neckStressMPa ?? 0) > 0);
    });
    (0, node_test_1.it)("valida perfil 32A115 com TB25 e HG-20", () => {
        strict_1.default.equal(profiles32A115_1.PROFILE_32A115.points.length, 16);
        strict_1.default.equal(profiles32A115_1.PROFILE_32A115.arcs.length, 16);
        strict_1.default.equal(profiles32A115_1.PROFILE_32A115.areaMm2, 275.4);
        const sec32 = (0, sectionProperties_1.getSerieASectionProperties)("32A115");
        strict_1.default.ok(sec32.areaMm2 > 240 && sec32.iMaxMm4 > sec32.iMinMm4);
        const stressTB25 = (0, mechanics_1.evaluateBladeRootStressFromCatalog)({
            dMeanM: 0.65,
            bladeHeightM: 0.075,
            rpm: 6000,
            profileRef: { type: "32A115", size: 32, fixationTB25: 25 },
            rootAxialWidthMm: 25,
        });
        strict_1.default.ok(stressTB25 && stressTB25.usedCatalog);
        strict_1.default.equal(stressTB25.airfoilCode, "32A115");
        strict_1.default.equal(stressTB25.fixationCode, "TB25");
        strict_1.default.ok((stressTB25.airfoilRootStressMPa ?? 0) > 0);
        strict_1.default.ok((stressTB25.neckStressMPa ?? 0) > 0);
    });
    (0, node_test_1.it)("resolve geometria anular por diâmetro médio (Dm) e por colar (Dc)", () => {
        const areaM2 = Math.PI * 0.65 * 0.05; // Dm=0.65m, h=0.05m -> Dc=0.60m
        const byMean = (0, stage1d_1.resolveAnnulusFromArea)({ areaM2, diameterM: 0.65, mode: "mean" });
        strict_1.default.ok(Math.abs(byMean.bladeHeightM - 0.05) < 1e-9);
        strict_1.default.ok(Math.abs(byMean.dCollarM - 0.6) < 1e-9);
        const byCollar = (0, stage1d_1.resolveAnnulusFromArea)({ areaM2, diameterM: 0.6, mode: "collar" });
        strict_1.default.ok(Math.abs(byCollar.bladeHeightM - 0.05) < 1e-9);
        strict_1.default.ok(Math.abs(byCollar.dMeanM - 0.65) < 1e-9);
        strict_1.default.ok(Math.abs(byCollar.dTipM - 0.7) < 1e-9);
    });
});
