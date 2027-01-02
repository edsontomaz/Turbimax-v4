import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ValveSizingPanel } from "../components/turbimax/ValveSizingPanel";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  deserializeProjectPayload,
  isProtectedBaseProject,
  serializeProjectPayload,
  suggestModifiedProjectName,
} from "./projectPersistence";
import type {
  FullTurbineRequest,
  PersistedNozzleGoverningState,
  PersistedValvePanelState,
} from "@/types/turbine";

describe("Persistência completa de projeto e proteção de Modelo 1 / Modelo 2", () => {
  it("faz round-trip fiel de válvulas AP personalizadas, nozzleGoverningState, segmentos, estator, Z1/Z2 e altura fixa h", () => {
    const baseReq: FullTurbineRequest = {
      P_in_pa: 42.68e5,
      T_in_k: 450 + 273.15,
      P_ex_pa: 2.5e5,
      m_dot_in_kg_s: 132.02 / 3.6,
      rpm: 6000,
      extractions: [],
      e_partial_first_stage: 0.45,
      injector_segments: [
        { name: "V1", nozzle_count: 12, arc_deg: 60, active: true },
        { name: "V2", nozzle_count: 12, arc_deg: 60, active: true },
      ],
      sections_geometry: [
        {
          d_mean_m: [0.6725, 0.5985],
          reaction: [0.05, 0.08],
          diameter_mode: "mean",
          stator_role: ["injector_segment", "diaphragm"],
          stator_profile_ref: ["17UE40", "17UE50"],
          fixed_blade_heights_m: [0.032, null],
          cascade: [
            {
              chord_axial_mm: 32,
              blade_count_nozzle: 24,
              blade_count_rotor: 88,
              inlet_blade_angle_deg: 31.5,
            },
            {
              chord_axial_mm: 25,
              blade_count_nozzle: 48,
              blade_count_rotor: 94,
              inlet_blade_angle_deg: 36.0,
            },
          ],
        },
      ],
    };

    const hpState: PersistedValvePanelState = {
      profileMode: "custom",
      mode: "evaluate",
      pInBar: 42.68,
      tInC: 450,
      pDownBar: 22.58,
      cTarget: 55,
      cAlert: 70,
      maxDpPct: 5,
      valves: [
        {
          name: "V1",
          seat_type: "double",
          flow_t_h: 66.01,
          d1_mm: 120,
          d2_mm: 121,
          d2_minus_d1_mm: 1,
          d_stem_mm: 0,
          l_cone1_mm: 6,
          alpha_cone1_deg: 20,
          l_cone2_mm: 9,
          alpha_cone2_deg: 26,
          l_cone3_mm: null,
          alpha_cone3_deg: null,
          stroke_mm: 40,
          zeta_open: 3,
          n_nozzles: 12,
        },
        {
          name: "V2",
          seat_type: "double",
          flow_t_h: 66.01,
          d1_mm: 120,
          d2_mm: 121,
          d2_minus_d1_mm: 1,
          d_stem_mm: 0,
          l_cone1_mm: 6,
          alpha_cone1_deg: 20,
          l_cone2_mm: 9,
          alpha_cone2_deg: 26,
          l_cone3_mm: null,
          alpha_cone3_deg: null,
          stroke_mm: 40,
          zeta_open: 3,
          n_nozzles: 12,
        },
      ],
      nozzleEnabled: true,
      nozzleName: "Admissão DN12",
      nozzleIdMm: 300,
      nozzleVelLimit: 55,
    };

    const nozzleGov: PersistedNozzleGoverningState = {
      profileMode: "custom",
      pInBar: 42.68,
      tInC: 450,
      pExBar: 2.5,
    };

    const savedJson = JSON.stringify(
      serializeProjectPayload(baseReq, {
        valveSizingState: { hp: hpState, lp: null },
        nozzleGoverningState: nozzleGov,
      })
    );

    const parsed = JSON.parse(savedJson) as FullTurbineRequest;
    const restored = deserializeProjectPayload(parsed);

    assert.deepEqual(restored.req.injector_segments, baseReq.injector_segments);
    assert.deepEqual(restored.req.sections_geometry[0].stator_role, ["injector_segment", "diaphragm"]);
    assert.deepEqual(restored.req.sections_geometry[0].stator_profile_ref, ["17UE40", "17UE50"]);
    assert.deepEqual(restored.req.sections_geometry[0].fixed_blade_heights_m, [0.032, null]);
    assert.equal(restored.req.sections_geometry[0].cascade?.[0]?.blade_count_nozzle, 24);
    assert.equal(restored.req.sections_geometry[0].cascade?.[0]?.blade_count_rotor, 88);
    assert.deepEqual(restored.valveSizingState?.hp, hpState);
    assert.deepEqual(restored.nozzleGoverningState, nozzleGov);
    const edited = { ...restored.req, P_in_pa: 48e5, T_in_k: 753.15, m_dot_in_kg_s: 186.3 / 3.6 };
    for (const stageType of ["HP", "LP"] as const) {
      const html = renderToStaticMarkup(createElement(ValveSizingPanel, {
        req: edited, projectName: "Test", stageType, initialState: restored.valveSizingState?.hp,
        defaultPinBar: 48, defaultTinC: 480, defaultFlowTH: 186.3,
      }));
      assert.ok(html.includes("Atualizar condi\u00e7\u00f5es do ciclo"));
      assert.ok(html.includes("132,02 / 186,30"));
      assert.ok(html.includes('value="42.68"') && html.includes('value="450"'));
      assert.equal(html.match(/value="66\.01"/g)?.length, 2);
    }
  });

  it("abre projetos antigos sem valveSizingState/nozzleGoverningState com fallback limpo", () => {
    const legacy: FullTurbineRequest = {
      P_in_pa: 40e5,
      T_in_k: 700,
      P_ex_pa: 2e5,
      m_dot_in_kg_s: 30,
      rpm: 6000,
      extractions: [],
      e_partial_first_stage: 1.0,
      sections_geometry: [{ d_mean_m: [0.6], reaction: [0.1] }],
    };
    const restored = deserializeProjectPayload(legacy);
    assert.equal(restored.valveSizingState, null);
    assert.equal(restored.nozzleGoverningState, null);
    assert.equal(restored.req.rpm, 6000);
  });

  it("protege Modelo 1 e Modelo 2 contra sobrescrita/exclusão sem bloquear cópias modificadas", () => {
    assert.equal(isProtectedBaseProject({ code: "modelo_1", model: "Modelo 1" }), true);
    assert.equal(isProtectedBaseProject({ code: "modelo_2", model: "Modelo 2 — TM 35000A" }), true);
    assert.equal(isProtectedBaseProject({ code: "Modelo 1", model: null }), true);
    assert.equal(isProtectedBaseProject({ code: "Modelo 2", model: null }), true);

    const copyName = suggestModifiedProjectName("Modelo 2");
    assert.equal(copyName, "Modelo 2 — Modificado");
    assert.equal(isProtectedBaseProject({ code: copyName, model: copyName }), false);
    assert.equal(isProtectedBaseProject({ code: "Projeto Cliente X", model: "TM 15000" }), false);
  });
});

import { GeometryEditor } from "../components/turbimax/GeometryEditor";
import { getCatalogSnapshot, setCatalogSnapshot, type CatalogSnapshot } from "./turbine/catalogRegistry";
import { reconcileCatalog } from "./turbine/catalogSync";
import { resolveStageCatalog } from "./turbine/mechanics";
import { selectPreliminaryProfileForStage } from "./turbine/preliminaryDesign";

it("atualiza combinação, estator, seletor e pré-projeto sem perder a seleção", () => {
  const saved = getCatalogSnapshot();
  const rotor = {...saved.airfoils[0], id:91, code:"R91", axialChordMm:19};
  const before: CatalogSnapshot = {
    airfoils:[rotor,{...rotor,id:92,code:"S92",componentType:"stator"}],
    combos:[{id:1,label:"Conjunto A",airfoilId:91,rootId:2,airfoilCode:"R91",rootCode:"HG-20",defaultRootAxialWidthMm:20}],
    roots:[{id:2,code:"HG-20",family:"HG",topWidthMm:20,totalHeightMm:25,neck1WidthMm:10,neck2WidthMm:null,flankAngleDeg:null,grooveRoughnessRmaxUm:null,dimensions:null}],
    materials:saved.materials,
  };
  const req: FullTurbineRequest = {
    P_in_pa:42e5,T_in_k:723,P_ex_pa:2e5,m_dot_in_kg_s:50,rpm:6000,extractions:[],
    sections_geometry:[{d_mean_m:[0.65],reaction:[0.1],
      profile_ref:[{type:"CUSTOM_COMBO",label:"Conjunto A",airfoilCode:"R91",rootCode:"HG-20"}],
      cascade:[{stator_profile_code:"S92"}]}]
  };
  const render = (input:FullTurbineRequest,catalog:CatalogSnapshot)=>renderToStaticMarkup(createElement(GeometryEditor,{req:input,catalog,onChange:()=>{}}));
  try {
    setCatalogSnapshot(before);
    assert.match(render(req,before),/Conjunto A/);
    const next = structuredClone(before);
    next.combos[0].label="Conjunto B";
    Object.assign(next.airfoils[0],{areaMm2:112,axialChordMm:21});
    Object.assign(next.airfoils[1],{code:"S93",axialChordMm:17});
    setCatalogSnapshot(next);
    const {request} = reconcileCatalog(req,before,next);
    const sec=request.sections_geometry[0];
    assert.equal(sec.cascade?.[0]?.stator_profile_code,"S93");
    assert.equal(sec.cascade?.[0]?.stator_chord_axial_mm,17);
    assert.equal(sec.cascade?.[0]?.chord_axial_mm,21);
    assert.equal(resolveStageCatalog(sec.profile_ref?.[0]).airfoil?.areaMm2,112);
    assert.match(render(request,next),/value="CUSTOM_COMBO:Conjunto B" selected/);
    const selection=selectPreliminaryProfileForStage({stageGlobal:1,dmStageM:0.65,l2StageM:0.04,rpm:6000,tempSecC:400,materialId:"X20CrMo13",minSafetyFactor:2});
    assert.equal(selection.chordMm,21);
    const removed={...next,combos:[]};
    setCatalogSnapshot(removed);
    assert.ok(reconcileCatalog(request,next,removed).warnings.some(w=>w.includes("Conjunto B")));
    assert.match(render(request,removed),/Conjunto B \(ausente\)/);
  } finally { setCatalogSnapshot(saved); }
});
