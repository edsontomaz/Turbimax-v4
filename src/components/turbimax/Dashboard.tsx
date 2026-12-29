"use client";

import { CalculationHelp } from "./CalculationHelp";

import { useEffect, useMemo, useRef, useState } from "react";

import {
  computeCampbellDiagram,
  getSerieASectionProperties,
} from "@/lib/turbine";
import {
  BLADE_MATERIALS,
  ROTOR_MATERIALS,
  type MaterialId,
} from "@/lib/turbine/materials";
import {
  fetchSaturationDome,
  listPresets,
  loadPreset,
  type SaturationDome,
  solveFullTurbine,
} from "@/services/turbineApi";
import type {
  FullTurbineRequest,
  FullTurbineResponse,
  RevampBaseline,
} from "@/types/turbine";
import {
  downloadProjectJson,
  exportStagesCsv,
  readProjectJson,
} from "@/utils/exportProject";

import { AirfoilCrossSection } from "./charts/AirfoilCrossSection";
import { CampbellChart } from "./charts/CampbellChart";
import { HG16RootSketch } from "./charts/HG16RootSketch";
import { HG20RootSketch } from "./charts/HG20RootSketch";
import { MeridionalProfile } from "./charts/MeridionalProfile";
import { MollierChart } from "./charts/MollierChart";
import { NozzleGoverningChart } from "./charts/NozzleGoverningChart";
import { OffDesignChart } from "./charts/OffDesignChart";
import { TB25RootSketch } from "./charts/TB25RootSketch";
import { TB32RootSketch } from "./charts/TB32RootSketch";
import { TB40RootSketch } from "./charts/TB40RootSketch";
import { VelocityTriangles } from "./charts/VelocityTriangles";
import { CurtisPanel } from "./CurtisPanel";
import { GeometryEditor } from "./GeometryEditor";
import {
  AlertIcon,
  DownloadIcon,
  LockIcon,
  PlayIcon,
  PrinterIcon,
  UploadIcon,
} from "./Icons";
import { MechanicalSummaryBar } from "./MechanicalSummaryBar";
import { NumericField } from "./NumericField";
import { RevampComparator } from "./RevampComparator";
import { ValveSizingPanel } from "./ValveSizingPanel";

type ActiveTab = "analysis" | "table" | "offdesign" | "revamp" | "curtis";

const EMPTY_REQ: FullTurbineRequest = {
  P_in_pa: 0,
  T_in_k: 273.15,
  P_ex_pa: 0,
  m_dot_in_kg_s: 0,
  rpm: 0,
  extractions: [],
  sections_geometry: [{ d_mean_m: [0], reaction: [0.1] }],
  e_partial_first_stage: 1.0,
};

function presetDisplayName(filename: string): string {
  if (filename === "modelo_1.tmx.json") return "Modelo 1 (Extração + Condensação)";
  if (filename === "modelo_2.tmx.json") return "Modelo 2 (Contrapressão)";
  return filename.replace(".tmx.json", "");
}

export function TurbimaxDashboard() {
  const [req, setReq] = useState<FullTurbineRequest>(EMPTY_REQ);
  const [projectName, setProjectName] = useState("Novo Projeto");
  const [presets, setPresets] = useState<string[]>([]);
  const [selectedPreset, setSelectedPreset] = useState("");
  const [data, setData] = useState<FullTurbineResponse | null>(null);
  const [dome, setDome] = useState<SaturationDome | null>(null);
  const [selectedStage, setSelectedStage] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>("analysis");
  const [baseline, setBaseline] = useState<RevampBaseline | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    listPresets().then(setPresets).catch(() => {});
    fetchSaturationDome().then(setDome).catch(() => {});
  }, []);

  async function handleSelectPreset(filename: string) {
    setSelectedPreset(filename);
    setError(null);
    setData(null);
    setSelectedStage(null);
    if (!filename) {
      setReq(EMPTY_REQ);
      setProjectName("Novo Projeto");
      return;
    }
    try {
      const loaded = await loadPreset(filename);
      setReq(loaded);
      setProjectName(presetDisplayName(filename));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao carregar preset.");
    }
  }

  async function handleRunSolver() {
    setLoading(true);
    setError(null);
    try {
      const res = await solveFullTurbine(req);
      setData(res);
      if (res.stages.length > 0) {
        setSelectedStage(res.stages[0].stage_global);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao executar solver.");
    } finally {
      setLoading(false);
    }
  }

  function handleFreezeBaseline() {
    if (!data) return;
    setBaseline({
      label: projectName,
      capturedAt: new Date().toLocaleTimeString("pt-BR"),
      req: JSON.parse(JSON.stringify(req)) as FullTurbineRequest,
      data: JSON.parse(JSON.stringify(data)) as FullTurbineResponse,
    });
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readProjectJson(file);
      setReq(parsed);
      setProjectName(file.name.replace(/\.json$/i, ""));
      setData(null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao abrir arquivo.");
    } finally {
      e.target.value = "";
    }
  }

  const currentStageObj =
    data?.stages.find((s) => s.stage_global === selectedStage) ?? data?.stages[0] ?? null;

  const nominalRpm = req.rpm > 0 ? req.rpm : 6000;
  const tripRpm = nominalRpm * 1.1;

  const campbellData = useMemo(() => {
    if (!currentStageObj) return null;
    const code = currentStageObj.bladeStress?.airfoilCode;
    if (
      code !== "20A115" &&
      code !== "25A115" &&
      code !== "32A115" &&
      code !== "36A115" &&
      code !== "50A127"
    ) {
      return null;
    }
    try {
      const section = getSerieASectionProperties(code);
      return computeCampbellDiagram({
        stageName: `E${currentStageObj.stage_global}`,
        bladeHeightM: currentStageObj.l2_mm / 1000,
        dMeanM: currentStageObj.d_mean_m,
        nominalRpm,
        tripRpm,
        materialId: req.blade_material_id ?? "X20CrMo13",
        tempC: currentStageObj.T_out_c,
        section,
      });
    } catch {
      return null;
    }
  }, [currentStageObj, nominalRpm, tripRpm, req.blade_material_id]);

  return (
    <div className="flex flex-col gap-3 p-3 text-gray-900 dark:text-gray-100">
      {/* Toolbar CAE */}
      <div className="bg-white dark:bg-[#1c2127] border border-gray-300 dark:border-[#303842] rounded-[3px] px-3 py-2 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#0f4c81] dark:text-blue-400">
            Turbimax v4 CAE
          </span>
          <span className="text-gray-300 dark:text-gray-600">|</span>
          <select
            value={selectedPreset}
            onChange={(e) => handleSelectPreset(e.target.value)}
            className="text-xs bg-white dark:bg-[#14181d] border border-gray-300 dark:border-[#36404d] rounded-[3px] px-2 py-1"
          >
            <option value="">Novo Projeto (do zero)</option>
            {presets.map((p) => (
              <option key={p} value={p}>
                {presetDisplayName(p)}
              </option>
            ))}
          </select>

          <button
            onClick={handleRunSolver}
            disabled={loading}
            className="inline-flex items-center gap-1.5 bg-[#0f4c81] hover:bg-[#145e9e] disabled:opacity-50 text-white font-semibold px-3 py-1 rounded-[3px] text-xs cursor-pointer"
          >
            <PlayIcon className="w-3 h-3" />
            {loading ? "Calculando..." : "Executar Solver"}
          </button>

          <button
            onClick={handleFreezeBaseline}
            disabled={!data}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-gray-300 dark:border-[#36404d] rounded-[3px] hover:bg-gray-100 dark:hover:bg-[#2a323c] disabled:opacity-40 cursor-pointer"
          >
            <LockIcon className="w-3 h-3" /> Congelar Base
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-gray-300 dark:border-[#36404d] rounded-[3px] hover:bg-gray-100 dark:hover:bg-[#2a323c] cursor-pointer"
          >
            <UploadIcon className="w-3 h-3" /> Abrir JSON
          </button>
          <button
            onClick={() =>
              downloadProjectJson(
                req,
                `${projectName.toLowerCase().replace(/\s+/g, "_")}.tmx.json`
              )
            }
            className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-gray-300 dark:border-[#36404d] rounded-[3px] hover:bg-gray-100 dark:hover:bg-[#2a323c] cursor-pointer"
          >
            <DownloadIcon className="w-3 h-3" /> Salvar JSON
          </button>
          <button
            onClick={() => data && exportStagesCsv(data)}
            disabled={!data}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-gray-300 dark:border-[#36404d] rounded-[3px] hover:bg-gray-100 dark:hover:bg-[#2a323c] disabled:opacity-40 cursor-pointer"
          >
            <DownloadIcon className="w-3 h-3" /> Excel (CSV)
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-gray-300 dark:border-[#36404d] rounded-[3px] hover:bg-gray-100 dark:hover:bg-[#2a323c] cursor-pointer"
          >
            <PrinterIcon className="w-3 h-3" /> PDF
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-red-800 dark:text-red-200 px-3 py-2 rounded-[3px] text-xs font-medium">
          {error}
        </div>
      )}

      {/* Layout principal: Inspector à esquerda + Bancada à direita */}
      <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr] gap-3 items-start">
        {/* Inspector lateral */}
        <aside className="space-y-3 print:hidden">
          <div className="bg-white dark:bg-[#1c2127] border border-gray-300 dark:border-[#303842] rounded-[3px] overflow-hidden">
            <div className="px-2.5 py-1.5 bg-[#f4f6f8] dark:bg-[#222830] border-b border-gray-300 dark:border-[#303842]">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200">
                Condições de Contorno
              </h3>
            </div>
            <div className="px-2.5 py-1.5 divide-y divide-gray-100 dark:divide-[#2a323c]">
              <NumericField
                label="Pressão Admissão (P₀)"
                value={Number((req.P_in_pa / 1e5).toFixed(2))}
                unit="bar"
                step={0.5}
                onChange={(v) => setReq({ ...req, P_in_pa: v * 1e5 })}
              />
              <NumericField
                label="Temp. Admissão (T₀)"
                value={Number((req.T_in_k - 273.15).toFixed(1))}
                unit="°C"
                step={1}
                onChange={(v) => setReq({ ...req, T_in_k: v + 273.15 })}
              />
              <NumericField
                label="Pressão Exaustão (P_k)"
                value={Number((req.P_ex_pa / 1e5).toFixed(3))}
                unit="bar"
                step={0.01}
                onChange={(v) => setReq({ ...req, P_ex_pa: v * 1e5 })}
              />
              <NumericField
                label="Vazão Mássica (G₀)"
                value={Number(req.m_dot_in_kg_s.toFixed(3))}
                unit="kg/s"
                step={0.5}
                onChange={(v) => setReq({ ...req, m_dot_in_kg_s: v })}
              />
              <NumericField
                label="Rotação (n)"
                value={req.rpm}
                unit="rpm"
                step={100}
                onChange={(v) => setReq({ ...req, rpm: v })}
              />
              <NumericField
                label="Parcialidade 1º Est. (e)"
                value={req.e_partial_first_stage}
                step={0.05}
                min={0.1}
                max={1}
                onChange={(v) => setReq({ ...req, e_partial_first_stage: v })}
              />
              <div className="flex items-center justify-between gap-2 py-1.5">
                <label className="text-[11px] font-medium text-gray-700 dark:text-gray-300 truncate">
                  Material da palheta
                </label>
                <select
                  value={req.blade_material_id ?? "X20CrMo13"}
                  onChange={(e) =>
                    setReq({ ...req, blade_material_id: e.target.value as MaterialId })
                  }
                  className="w-32 shrink-0 border border-gray-300 dark:border-[#36404d] bg-white dark:bg-[#14181d] rounded-[3px] px-1.5 py-1 text-[11px] text-gray-900 dark:text-gray-100 outline-none"
                >
                  {BLADE_MATERIALS.map((mat) => (
                    <option key={mat.id} value={mat.id}>
                      {mat.id}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-between gap-2 py-1.5">
                <label className="text-[11px] font-medium text-gray-700 dark:text-gray-300 truncate">
                  Material do eixo / rotor
                </label>
                <select
                  value={req.shaft_material_id ?? "28CrMoNiV4-9"}
                  onChange={(e) =>
                    setReq({ ...req, shaft_material_id: e.target.value as MaterialId })
                  }
                  className="w-32 shrink-0 border border-gray-300 dark:border-[#36404d] bg-white dark:bg-[#14181d] rounded-[3px] px-1.5 py-1 text-[11px] text-gray-900 dark:text-gray-100 outline-none"
                >
                  {ROTOR_MATERIALS.map((mat) => (
                    <option key={mat.id} value={mat.id}>
                      {mat.id}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <GeometryEditor req={req} onChange={setReq} />
        </aside>

        {/* Área de resultados */}
        <main className="space-y-3 min-w-0">
          {/* KPI Strip */}
          {data && (
            <div className="bg-gray-200 dark:bg-[#303842] border border-gray-300 dark:border-[#303842] rounded-[3px] grid grid-cols-2 md:grid-cols-5 gap-px overflow-hidden">
              <div className="px-3 py-2 bg-white dark:bg-[#1c2127]">
                <div className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">
                  <CalculationHelp label="Potência Interna 1D" text="Soma das potências dos estágios de todas as seções, convertida de kW para MW. A potência nos bornes considera as perdas e margens configuradas." />
                </div>
                <div className="text-base font-bold tabular-nums text-[#0f4c81] dark:text-blue-400">
                  {data.total_power_mw.toFixed(2)} MW
                </div>
                {data.power_train && (
                  <div className="text-[10px] text-gray-500 tabular-nums">
                    Bornes: {(data.power_train.guaranteed_terminals_kw / 1000).toFixed(2)} MW
                  </div>
                )}
              </div>
              <div className="px-3 py-2 bg-white dark:bg-[#1c2127]">
                <div className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">
                  <CalculationHelp label="Exaustão (T / x)" text="O estado na saída do último estágio fornece a temperatura em °C e a fração de vapor em massa (x). Para vapor superaquecido, x não se aplica." />
                </div>
                <div className="text-base font-bold tabular-nums">
                  {data.exhaust_T_c.toFixed(1)} °C
                </div>
                <div className="text-[10px] text-gray-500 tabular-nums">
                  x = {data.exhaust_x !== null ? data.exhaust_x.toFixed(3) : "Superaq."}
                </div>
              </div>
              <div className="px-3 py-2 bg-white dark:bg-[#1c2127]">
                <div className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">
                  <CalculationHelp label="Empuxo Axial" text="O empuxo bruto soma as forças de pressão e de variação da velocidade axial do vapor nos estágios. Desconta-se o alívio dos pistões. O sinal negativo indica inversão do sentido da carga." />
                </div>
                <div className="text-base font-bold tabular-nums">
                  {(data.residual_axial_thrust_kn ?? data.total_axial_thrust_kn).toFixed(1)} kN
                </div>
                <div className="text-[10px] text-gray-500 tabular-nums">
                  Bruto: {data.total_axial_thrust_kn.toFixed(1)} kN
                </div>
              </div>
              <div className="px-3 py-2 bg-white dark:bg-[#1c2127]">
                <div className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">
                  <CalculationHelp label="Tensão Máx. Raiz" text="Maior tensão centrífuga entre os estágios. O cálculo usa a densidade do material, a rotação ao quadrado, a área anular e a razão entre as áreas da ponta e da raiz." />
                </div>
                <div
                  className={`text-base font-bold tabular-nums ${
                    data.max_centrifugal_stress_mpa > 450 ? "text-red-600" : ""
                  }`}
                >
                  {data.max_centrifugal_stress_mpa.toFixed(1)} MPa
                </div>
                <div className="text-[10px] text-gray-500">Limite: 450 MPa</div>
              </div>
              <div className="px-3 py-2 bg-white dark:bg-[#1c2127]">
                <div className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">
                  <CalculationHelp label="Balanço de Energia" text="Maior erro percentual entre as seções. Em cada seção, divide-se a diferença absoluta entre a soma das potências dos estágios e a potência do balanço de entalpia pelo módulo desta última e multiplica-se por 100." />
                </div>
                <div className="text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {data.max_energy_balance_error_pct.toFixed(4)}%
                </div>
                <div className="text-[10px] text-gray-500">{data.stages.length} estágios</div>
              </div>
            </div>
          )}

          {data?.mechanicalSummary && (
            <MechanicalSummaryBar
              axialThrust={data.mechanicalSummary.axialThrust}
              shaftTorsion={data.mechanicalSummary.shaftTorsion}
              shaftSafety={data.mechanicalSummary.shaftSafety}
              bearingMaxThrustN={data.mechanicalSummary.bearingMaxThrustN}
            />
          )}

          {/* Abas */}
          <div className="flex flex-wrap gap-1 border-b border-gray-300 dark:border-[#303842] print:hidden">
            {(
              [
                ["analysis", "Análise 1D & Diagramas"],
                ["table", "Planilha de Estágios"],
                ["offdesign", "Off-Design (Stodola)"],
                ["revamp", "Repotenciamento"],
                ["curtis", "Roda Curtis"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`px-3 py-1.5 text-xs font-semibold border-b-2 -mb-px cursor-pointer ${
                  activeTab === id
                    ? "border-[#0f4c81] text-[#0f4c81] dark:text-blue-400 dark:border-blue-400"
                    : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Conteúdo das Abas */}
          {activeTab === "analysis" && (
            <div className="space-y-3">
              {!data ? (
                <div className="bg-white dark:bg-[#1c2127] border border-gray-300 dark:border-[#303842] rounded-[3px] p-8 text-center text-xs text-gray-500">
                  Selecione um preset na barra superior (ex.: <strong>Modelo 1</strong> ou{" "}
                  <strong>Modelo 2</strong>) ou preencha os parâmetros à esquerda e clique em{" "}
                  <strong>Executar Solver</strong>.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 items-stretch">
                    <MollierChart points={data.mollier_points} dome={dome} />
                    <div className="space-y-3">
                      <MeridionalProfile
                        stages={data.stages}
                        selectedStage={selectedStage}
                        onSelectStage={setSelectedStage}
                      />
                      <VelocityTriangles stage={currentStageObj} />
                      {currentStageObj?.bladeStress?.usedCatalog && (
                        <div className="bg-white dark:bg-[#1c2127] border border-gray-300 dark:border-[#303842] rounded-[3px] overflow-hidden text-xs">
                          <div className="px-3 py-1.5 bg-[#f4f6f8] dark:bg-[#222830] border-b border-gray-300 dark:border-[#303842] flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200">
                              Tensão na Raiz (Catálogo) — Estágio {currentStageObj.stage_global}
                            </span>
                            <div className="flex items-center gap-2">
                              {currentStageObj.bladeStress.safety && (
                                <span
                                  className={`rounded-xs px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                                    currentStageObj.bladeStress.safety.status === "ok"
                                      ? "bg-[#d1fae5] text-[#065f46]"
                                      : currentStageObj.bladeStress.safety.status === "warning"
                                        ? "bg-[#fef3c7] text-[#92400e]"
                                        : "bg-[#ffe4e6] text-[#9f1239]"
                                  }`}
                                >
                                  n = {currentStageObj.bladeStress.safety.safetyFactor.toFixed(2)}
                                </span>
                              )}
                              <span className="font-mono text-[11px] text-[#0f4c81] dark:text-blue-400 font-semibold">
                                {currentStageObj.bladeStress.airfoilCode} /{" "}
                                {currentStageObj.bladeStress.fixationCode}
                              </span>
                            </div>
                          </div>

                          <div className="p-3 grid grid-cols-2 md:grid-cols-4 gap-3 text-gray-600 dark:text-gray-300">
                            <div>
                              <div className="text-[10px] uppercase text-gray-500 dark:text-gray-400">
                                Massa da palheta
                              </div>
                              <div className="font-mono font-semibold text-gray-900 dark:text-gray-100">
                                {(currentStageObj.bladeStress.bladeMassKg * 1000).toFixed(1)} g
                              </div>
                            </div>

                            <div>
                              <div className="text-[10px] uppercase text-gray-500 dark:text-gray-400">
                                Força centrífuga
                              </div>
                              <div className="font-mono font-semibold text-gray-900 dark:text-gray-100">
                                {(currentStageObj.bladeStress.centrifugalForceN / 1000).toFixed(2)}{" "}
                                kN
                              </div>
                            </div>

                            <div>
                              <div className="text-[10px] uppercase text-gray-500 dark:text-gray-400">
                                Tensão raiz aerofólio
                              </div>
                              <div className="font-mono font-semibold text-gray-900 dark:text-gray-100">
                                {currentStageObj.bladeStress.airfoilRootStressMPa?.toFixed(1)} MPa
                              </div>
                            </div>

                            <div>
                              <div className="text-[10px] uppercase text-gray-500 dark:text-gray-400">
                                Tensão pescoço {currentStageObj.bladeStress.fixationCode ?? "HG"}
                              </div>
                              <div className="font-mono font-semibold text-gray-900 dark:text-gray-100">
                                {currentStageObj.bladeStress.neckStressMPa?.toFixed(1)} MPa
                              </div>
                            </div>

                            {currentStageObj.bladeStress.combinedStressMPa !== undefined && (
                              <div>
                                <div className="text-[10px] uppercase text-gray-500 dark:text-gray-400">
                                  Combinada (Centr.+Flex.)
                                </div>
                                <div className="font-mono font-semibold text-gray-900 dark:text-gray-100">
                                  {currentStageObj.bladeStress.combinedStressMPa.toFixed(1)} MPa
                                </div>
                              </div>
                            )}

                            {currentStageObj.bladeStress.bearingStressMPa !== undefined && (
                              <div>
                                <div className="text-[10px] uppercase text-gray-500 dark:text-gray-400">
                                  Esmagamento {currentStageObj.bladeStress.fixationCode ?? "HG"}
                                </div>
                                <div className="font-mono font-semibold text-gray-900 dark:text-gray-100">
                                  {currentStageObj.bladeStress.bearingStressMPa.toFixed(1)} MPa
                                </div>
                              </div>
                            )}

                            {currentStageObj.bladeStress.shearStressMPa !== undefined && (
                              <div>
                                <div className="text-[10px] uppercase text-gray-500 dark:text-gray-400">
                                  Cisalhamento {currentStageObj.bladeStress.fixationCode ?? "HG"}
                                </div>
                                <div className="font-mono font-semibold text-gray-900 dark:text-gray-100">
                                  {currentStageObj.bladeStress.shearStressMPa.toFixed(1)} MPa
                                </div>
                              </div>
                            )}

                            {currentStageObj.bladeStress.safety && (
                              <div>
                                <div className="text-[10px] uppercase text-gray-500 dark:text-gray-400">
                                  Admissível ({currentStageObj.bladeStress.safety.materialId})
                                </div>
                                <div className="font-mono font-semibold text-gray-900 dark:text-gray-100">
                                  {currentStageObj.bladeStress.safety.allowableMPa.toFixed(1)} MPa
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                      {currentStageObj?.bladeStress?.airfoilCode && (
                        <div
                          className={`grid grid-cols-1 gap-3 ${
                            currentStageObj.bladeStress.fixationCode === "TB25" ||
                            currentStageObj.bladeStress.fixationCode === "TB32" ||
                            currentStageObj.bladeStress.fixationCode === "TB40" ||
                            currentStageObj.bladeStress.fixationCode === "HG-16" ||
                            currentStageObj.bladeStress.fixationCode === "HG-20"
                              ? "lg:grid-cols-2"
                              : ""
                          }`}
                        >
                          {(currentStageObj.bladeStress.airfoilCode === "20A115" ||
                            currentStageObj.bladeStress.airfoilCode === "25A115" ||
                            currentStageObj.bladeStress.airfoilCode === "32A115" ||
                            currentStageObj.bladeStress.airfoilCode === "36A115" ||
                            currentStageObj.bladeStress.airfoilCode === "50A127") && (
                            <AirfoilCrossSection
                              code={currentStageObj.bladeStress.airfoilCode}
                              showR16Guide={true}
                            />
                          )}

                          {currentStageObj.bladeStress.fixationCode === "TB25" && (
                            <TB25RootSketch />
                          )}

                          {currentStageObj.bladeStress.fixationCode === "TB32" && (
                            <TB32RootSketch />
                          )}

                          {currentStageObj.bladeStress.fixationCode === "TB40" && (
                            <TB40RootSketch />
                          )}

                          {currentStageObj.bladeStress.fixationCode === "HG-16" && (
                            <HG16RootSketch />
                          )}

                          {currentStageObj.bladeStress.fixationCode === "HG-20" && (
                            <HG20RootSketch />
                          )}
                        </div>
                      )}
                      {campbellData && (
                        <CampbellChart
                          data={campbellData}
                          nominalRpm={nominalRpm}
                          tripRpm={tripRpm}
                        />
                      )}
                    </div>
                  </div>
                  {data.alerts.length > 0 && (
                    <div className="bg-[#fffbeb] dark:bg-[#451a03]/40 border border-[#f59e0b] border-l-4 rounded-[3px] p-3 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[#92400e] dark:text-[#fcd34d] font-bold text-xs uppercase tracking-wide">
                        <AlertIcon className="w-4 h-4 text-[#d97706] dark:text-[#fbbf24] shrink-0" />{" "}
                        Alertas de Engenharia ({data.alerts.length})
                      </div>
                      <ul className="space-y-1 text-[11px] text-[#78350f] dark:text-[#fde68a]">
                        {data.alerts.map((a, i) => {
                          const isCritical = a.includes("CRÍTICO") || a.includes("excede") || a.includes("negativo");
                          return (
                            <li
                              key={i}
                              className={
                                isCritical
                                  ? "font-semibold text-[#b91c1c] dark:text-[#fca5a5]"
                                  : ""
                              }
                            >
                              • {a}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {activeTab === "table" && (
            <div className="bg-white dark:bg-[#1c2127] border border-gray-300 dark:border-[#303842] rounded-[3px] overflow-x-auto">
              {!data ? (
                <div className="p-6 text-center text-xs text-gray-500">
                  Execute o solver para visualizar a planilha de estágios.
                </div>
              ) : (
                <table className="w-full text-[11px] tabular-nums">
                  <thead className="bg-[#f4f6f8] dark:bg-[#222830] border-b border-gray-300 dark:border-[#303842]">
                    <tr>
                      <th className="py-1.5 px-2 text-left">Est.</th>
                      <th className="py-1.5 px-2 text-center">Seç.</th>
                      <th className="py-1.5 px-2 text-center">Ref.</th>
                      <th className="py-1.5 px-2 text-right">Dc (mm)</th>
                      <th className="py-1.5 px-2 text-right">Dm (mm)</th>
                      <th
                        className="py-1.5 px-2 text-right"
                        title="Altura útil da palheta calculada pelo solver 1D (Dm - Dc)"
                      >
                        Hd (mm)
                      </th>
                      <th className="py-1.5 px-2 text-right">l₁ (mm)</th>
                      <th className="py-1.5 px-2 text-right">l₂ (mm)</th>
                      <th className="py-1.5 px-2 text-right">u/C₀</th>
                      <th className="py-1.5 px-2 text-right">M₁</th>
                      <th className="py-1.5 px-2 text-right">η_oi (%)</th>
                      <th className="py-1.5 px-2 text-right">Pot. (kW)</th>
                      <th className="py-1.5 px-2 text-right">P_out (bar)</th>
                      <th className="py-1.5 px-2 text-right">T_out (°C)</th>
                      <th className="py-1.5 px-2 text-right">Ra (kN)</th>
                      <th className="py-1.5 px-2 text-right">σ_raiz (MPa)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-[#303842]">
                    {data.stages.map((st) => {
                      const mode = st.diameter_mode ?? "mean";
                      const dmMm = st.d_mean_m * 1000;
                      const dcMm =
                        st.d_collar_m !== undefined ? st.d_collar_m * 1000 : dmMm - st.l2_mm;
                      return (
                        <tr
                          key={st.stage_global}
                          onClick={() => setSelectedStage(st.stage_global)}
                          className="hover:bg-blue-50/50 dark:hover:bg-blue-950/20 cursor-pointer"
                        >
                          <td className="py-1 px-2 font-semibold">E{st.stage_global}</td>
                          <td className="py-1 px-2 text-center">{st.section}</td>
                          <td className="py-1 px-2 text-center">
                            <span
                              className={`rounded-xs px-1.5 py-0.5 font-mono text-[10px] font-semibold border ${
                                mode === "collar"
                                  ? "bg-[#fef3c7] text-[#b45309] border-[#f59e0b]"
                                  : "bg-gray-100 dark:bg-[#222830] text-gray-600 dark:text-gray-300 border-gray-300 dark:border-[#36404d]"
                              }`}
                            >
                              {mode === "collar" ? "Dc" : "Dm"}
                            </span>
                          </td>
                          <td
                            className={`py-1 px-2 text-right ${
                              mode === "collar" ? "font-semibold" : "text-gray-500 dark:text-gray-400"
                            }`}
                          >
                            {dcMm.toFixed(1)}
                          </td>
                          <td
                            className={`py-1 px-2 text-right ${
                              mode === "mean" ? "font-semibold" : "text-gray-500 dark:text-gray-400"
                            }`}
                          >
                            {dmMm.toFixed(1)}
                          </td>
                          <td className="py-1 px-2 text-right font-mono font-medium text-[#0f4c81] dark:text-blue-400">
                            {st.l2_mm.toFixed(1)}
                          </td>
                          <td className="py-1 px-2 text-right">{st.l1_mm.toFixed(1)}</td>
                          <td className="py-1 px-2 text-right">{st.l2_mm.toFixed(1)}</td>
                          <td className="py-1 px-2 text-right">{st.u_over_c0.toFixed(3)}</td>
                          <td className="py-1 px-2 text-right">{st.mach1.toFixed(2)}</td>
                          <td className="py-1 px-2 text-right">{(st.eta_oi * 100).toFixed(1)}</td>
                          <td className="py-1 px-2 text-right font-semibold">
                            {st.power_kw.toFixed(1)}
                          </td>
                          <td className="py-1 px-2 text-right">{st.P_out_bar.toFixed(3)}</td>
                          <td className="py-1 px-2 text-right">{st.T_out_c.toFixed(1)}</td>
                          <td className="py-1 px-2 text-right">{st.axial_thrust_kn.toFixed(2)}</td>
                          <td className="py-1 px-2 text-right">
                            {st.centrifugal_stress_mpa.toFixed(1)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === "offdesign" && (() => {
            const hasExtraction = req.extractions && req.extractions.length > 0;
            const firstExt = hasExtraction ? req.extractions[0] : null;
            const totalExtFlowKgS = hasExtraction
              ? req.extractions.reduce((acc, e) => acc + (e.mass_flow_kg_s || 0), 0)
              : 0;
            const bpFlowKgS = Math.max(0, (req.m_dot_in_kg_s || 0) - totalExtFlowKgS);
            const sec1Stages = data?.stages.filter((s) => s.section === 1) ?? [];
            const bpTinC =
              hasExtraction && sec1Stages.length > 0
                ? Number(sec1Stages[sec1Stages.length - 1].T_out_c.toFixed(1))
                : undefined;

            return (
              <div className="space-y-4">
                <OffDesignChart req={req} />
                <NozzleGoverningChart req={req} projectName={projectName} />
                <ValveSizingPanel
                  key="valve-sizing-hp"
                  req={req}
                  projectName={projectName}
                  title="Válvulas de Alta Pressão (AP) — Admissão"
                  stageType="HP"
                  defaultPinBar={
                    req.P_in_pa > 0 ? Number((req.P_in_pa / 1e5).toFixed(2)) : undefined
                  }
                  defaultTinC={
                    req.T_in_k > 273.15 ? Number((req.T_in_k - 273.15).toFixed(1)) : undefined
                  }
                  defaultFlowTH={
                    req.m_dot_in_kg_s > 0
                      ? Number((req.m_dot_in_kg_s * 3.6).toFixed(2))
                      : undefined
                  }
                />
                {hasExtraction && firstExt && (
                  <ValveSizingPanel
                    key="valve-sizing-lp"
                    req={req}
                    projectName={projectName}
                    title={`Válvulas de Baixa Pressão (BP) — Após Extração (${(firstExt.pressure_pa / 1e5).toFixed(2)} bar)`}
                    stageType="LP"
                    defaultPinBar={
                      firstExt.pressure_pa > 0
                        ? Number((firstExt.pressure_pa / 1e5).toFixed(2))
                        : undefined
                    }
                    defaultTinC={bpTinC}
                    defaultFlowTH={
                      bpFlowKgS > 0 ? Number((bpFlowKgS * 3.6).toFixed(2)) : undefined
                    }
                  />
                )}
              </div>
            );
          })()}

          {activeTab === "revamp" && (
            <RevampComparator
              baseline={baseline}
              currentReq={req}
              currentData={data}
              onFreezeBaseline={handleFreezeBaseline}
              onClearBaseline={() => setBaseline(null)}
              onRestoreBaseline={() => {
                if (!baseline) return;
                setReq(baseline.req);
                setData(baseline.data);
              }}
            />
          )}

          {activeTab === "curtis" && <CurtisPanel />}
        </main>
      </div>
    </div>
  );
}
