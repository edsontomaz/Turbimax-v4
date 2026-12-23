"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_fs_1 = require("node:fs");
const node_path_1 = __importDefault(require("node:path"));
const node_test_1 = require("node:test");
const curtisStage_1 = require("./curtisStage");
const cycleBalance_1 = require("./cycleBalance");
const fixations_1 = require("./fixations");
const fixationsHG_1 = require("./fixationsHG");
const iapwsIf97_1 = require("./iapwsIf97");
const mechanics_1 = require("./mechanics");
const nozzleGoverning_1 = require("./nozzleGoverning");
const profiles20R60_1 = require("./profiles20R60");
const profiles25A115_1 = require("./profiles25A115");
const solver_1 = require("./solver");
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
        strict_1.default.equal(fixationsHG_1.FIXATIONS_HG.length, 1);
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
    });
});
