import { computeCampbellDiagram } from "./campbell";
import { getSerieASectionProperties } from "./sectionProperties";
import type { StageSummaryOut } from "@/types/turbine";
import type { FullTurbineRequest, NozzleGoverningRequest, PersistedNozzleGoverningState } from "@/types/turbine";

export type MachineProfile = "auto" | "modelo_1" | "modelo_2" | "custom";

function buildModelo2Base(): Omit<NozzleGoverningRequest, "flow_points_kg_s"> {
    return {
        P_in_design_pa: 42.68e5,
        T_in_design_k: 450.0 + 273.15,
        P_chamber_design_pa: 22.58e5,
        P_ex_design_pa: 2.5e5,
        m_dot_design_kg_s: 188.611 / 3.6,
        valves: [
            { name: "V1", max_flow_kg_s: 67.0 / 3.6, n_nozzles: 26 },
            { name: "V2", max_flow_kg_s: 65.0 / 3.6, n_nozzles: 25 },
            { name: "V3", max_flow_kg_s: 28.0 / 3.6, n_nozzles: 10 },
            { name: "V4", max_flow_kg_s: 28.611 / 3.6, n_nozzles: 12 },
        ],
        d_mean_reg_m: 0.6725,
        rpm: 6000,
        eta_reg_design: 0.73,
        eta_downstream_design: 0.865,
        power_train: {
            bearing_loss_kw: 109.0,
            auxiliary_loss_kw: 0.0,
            gearbox_efficiency: 0.987511888,
            generator_efficiency: 0.957,
            safety_margin_pct: 2.05,
            shaft_limit_kw: 48114.0,
        },
    };
}

function buildModelo1Base(): Omit<NozzleGoverningRequest, "flow_points_kg_s"> {
    return {
        P_in_design_pa: 69.0e5,
        T_in_design_k: 485.0 + 273.15,
        P_chamber_design_pa: 63.3e5,
        P_ex_design_pa: 0.072e5,
        m_dot_design_kg_s: 60.0 / 3.6,
        valves: [
            { name: "V1", max_flow_kg_s: 25.0 / 3.6, n_nozzles: 13 },
            { name: "V2", max_flow_kg_s: 27.0 / 3.6, n_nozzles: 13 },
            { name: "V3", max_flow_kg_s: 8.0 / 3.6, n_nozzles: 7 },
        ],
        d_mean_reg_m: 0.402,
        rpm: 10880,
        eta_reg_design: 0.7,
        eta_downstream_design: 0.84,
        power_train: {
            bearing_loss_kw: 80.0,
            auxiliary_loss_kw: 19.0,
            gearbox_efficiency: 0.98389,
            generator_efficiency: 0.97,
            safety_margin_pct: 0.0,
            shaft_limit_kw: 14516.0,
        },
    };
}

function buildCustomBase(req: FullTurbineRequest): Omit<NozzleGoverningRequest, "flow_points_kg_s"> {
    const m = req.m_dot_in_kg_s > 0 ? req.m_dot_in_kg_s : 50;
    const pIn = req.P_in_pa > 0 ? req.P_in_pa : 42.68e5;
    const tIn = req.T_in_k > 300 ? req.T_in_k : 723.15;
    const pEx = req.P_ex_pa > 0 ? req.P_ex_pa : 2.5e5;
    const dReg = req.sections_geometry[0]?.d_mean_m[0] || 0.75;
    return {
        P_in_design_pa: pIn,
        T_in_design_k: tIn,
        P_chamber_design_pa: pEx + 0.65 * (pIn - pEx),
        P_ex_design_pa: pEx,
        m_dot_design_kg_s: m,
        valves: [
            { name: "V1", max_flow_kg_s: m * 0.35, n_nozzles: 12 },
            { name: "V2", max_flow_kg_s: m * 0.35, n_nozzles: 12 },
            { name: "V3", max_flow_kg_s: m * 0.15, n_nozzles: 6 },
            { name: "V4", max_flow_kg_s: m * 0.15, n_nozzles: 6 },
        ],
        d_mean_reg_m: dReg,
        rpm: req.rpm > 0 ? req.rpm : 6000,
        eta_reg_design: 0.72,
        eta_downstream_design: 0.855,
        power_train: req.power_train ?? null,
    };
}

export function cycleDownstreamBar(req: FullTurbineRequest, stage: "HP" | "LP", inletBar: number, profile: string) {
    const exhaust = req.P_ex_pa / 1e5;
    if (!(inletBar > exhaust && exhaust > 0)) return null;
    if (stage === "HP" && req.P_chamber_pa && req.P_chamber_pa < req.P_in_pa && req.P_chamber_pa > req.P_ex_pa)
        return req.P_chamber_pa / 1e5;
    // Preserve the preset chamber position in the inlet-to-exhaust pressure interval.
    const ratio =
        stage === "LP"
            ? 0.65
            : profile === "modelo_1_ap" || profile === "modelo_1"
              ? (63.3 - 0.072) / (69 - 0.072)
              : profile === "modelo_2"
                ? (22.58 - 2.5) / (42.68 - 2.5)
                : 0.65;
    return Number((exhaust + ratio * (inletBar - exhaust)).toFixed(5));
}

export function nozzleDesign(req: FullTurbineRequest, profile: Exclude<MachineProfile, "auto">) {
    const base =
        profile === "modelo_1"
            ? buildModelo1Base()
            : profile === "modelo_2"
              ? buildModelo2Base()
              : buildCustomBase(req);
    const flow = req.m_dot_in_kg_s > 0 ? req.m_dot_in_kg_s : base.m_dot_design_kg_s;
    const total = base.valves.reduce((sum, v) => sum + v.max_flow_kg_s, 0);
    return {
        ...base,
        P_in_design_pa: req.P_in_pa > 0 ? req.P_in_pa : base.P_in_design_pa,
        T_in_design_k: req.T_in_k > 273.15 ? req.T_in_k : base.T_in_design_k,
        P_ex_design_pa: req.P_ex_pa > 0 ? req.P_ex_pa : base.P_ex_design_pa,
        P_chamber_design_pa:
            (cycleDownstreamBar(req, "HP", req.P_in_pa / 1e5, profile) ?? base.P_chamber_design_pa / 1e5) * 1e5,
        rpm: req.rpm > 0 ? req.rpm : base.rpm,
        m_dot_design_kg_s: flow,
        valves: base.valves.map((v) => ({ ...v, max_flow_kg_s: (v.max_flow_kg_s * flow) / total })),
    };
}

export function syncOperatingPoint(
    state: PersistedNozzleGoverningState,
    old: FullTurbineRequest,
    next: FullTurbineRequest,
) {
    return {
        ...state,
        pInBar: old.P_in_pa === next.P_in_pa ? state.pInBar : next.P_in_pa / 1e5,
        tInC: old.T_in_k === next.T_in_k ? state.tInC : Number((next.T_in_k - 273.15).toFixed(8)),
        pExBar: old.P_ex_pa === next.P_ex_pa ? state.pExBar : next.P_ex_pa / 1e5,
    };
}

export function stodolaInputs(req: FullTurbineRequest) {
    return {
        m_dot_design: req.m_dot_in_kg_s,
        P_in_design: req.P_in_pa,
        P_out_design: req.P_ex_pa,
        P_out_new: req.P_ex_pa,
        T_in_design: req.T_in_k,
        T_in_new: req.T_in_k,
    };
}

export function campbellForStage(req: FullTurbineRequest, stage: StageSummaryOut) {
    const code = stage.bladeStress?.airfoilCode;
    if (!code || !(req.rpm > 0)) return null;
    const nozzleCount = req.sections_geometry.flatMap((section) =>
        section.d_mean_m.map((_, i) => section.cascade?.[i]?.blade_count_nozzle),
    )[stage.stage_global - 1];
    try {
        return computeCampbellDiagram({
            stageName: "E" + stage.stage_global,
            bladeHeightM: stage.l2_mm / 1000,
            dMeanM: stage.d_mean_m,
            nominalRpm: req.rpm,
            tripRpm: req.rotor_dynamics?.tripRpm ?? (req.rpm * 11) / 10,
            nozzleCount: nozzleCount && nozzleCount > 0 ? nozzleCount : undefined,
            materialId: req.blade_material_id ?? "X20CrMo13",
            tempC: stage.T_out_c,
            section: getSerieASectionProperties(code),
        });
    } catch {
        return null;
    }
}

export function valveTargetTH(req: FullTurbineRequest, stage: "HP" | "LP") {
    const flow =
        req.m_dot_in_kg_s - (stage === "HP" ? 0 : req.extractions.reduce((sum, e) => sum + e.mass_flow_kg_s, 0));
    return flow > 0 ? Number((flow * 3.6).toFixed(2)) : undefined;
}
