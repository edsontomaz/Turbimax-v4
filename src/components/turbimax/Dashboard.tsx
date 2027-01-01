"use client";

import { CalculationHelp } from "./CalculationHelp";

import { useEffect, useMemo, useRef, useState } from "react";

import {
  type CatalogSnapshot,
  computeCampbellDiagram,
  exportAssembledCascadeToDxf,
  getAirfoilByCode,
  getSerieASectionProperties,
  inferPreliminaryArchitecture,
  type PreliminaryArchitecture,
  type PreliminaryDesignResult,
  setCatalogSnapshot,
} from "@/lib/turbine";
import { buildForcedVibrationExportPackage, formatForcedVibrationCsv, formatForcedVibrationJson } from "@/lib/turbine/exportForcedVibration";
import { buildRotordynamicsExportPackage, formatRotordynamicsCsv, formatRotordynamicsJson } from "@/lib/turbine/exportRotordynamics";
import { buildFeaExportPackage, formatFeaBoundaryCsv, formatFeaBoundaryJson } from "@/lib/turbine/exportFea";
import { buildCfdExportPackage, formatCfdBoundaryCsv, formatCfdBoundaryJson } from "@/lib/turbine/exportCfd";
import { downloadTurbineExcel } from "@/lib/exportExcel";
import { exportTurbineToPdf } from "@/lib/exportPdf";
import {
  buildPreliminaryBom,
  exportBomToCsv,
} from "@/lib/exportProject";
import {
  BLADE_MATERIALS,
  formatMaterialDataSourceLabel,
  MATERIALS,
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
  HpValveInput,
  StageProfileRef,
  FullTurbineResponse,
  RevampBaseline,
} from "@/types/turbine";
import {
  exportStagesCsv,
  readProjectJson,
} from "@/utils/exportProject";

import { CatalogManagerModal } from "../steamsize/CatalogManagerModal";
import { FieldHelp } from "../steamsize/FieldHelp";
import { AirfoilCrossSection } from "./charts/AirfoilCrossSection";
import { CampbellChart } from "./charts/CampbellChart";
import { HG16RootSketch } from "./charts/HG16RootSketch";
import { HG20RootSketch } from "./charts/HG20RootSketch";
import { MeridionalProfile } from "./charts/MeridionalProfile";
import { MollierChart } from "./charts/MollierChart";
import { NozzleGoverningChart } from "./charts/NozzleGoverningChart";
import { OffDesignChart } from "./charts/OffDesignChart";
import { ST20_2RootSketch } from "./charts/ST20_2RootSketch";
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
import { InjectorEditor } from "./InjectorEditor";
import { NumericField } from "./NumericField";
import { RevampComparator } from "./RevampComparator";
import { ValveSizingPanel } from "./ValveSizingPanel";

function downloadBoundaries(name: string, json: string, csv: string) {
  for (const [ext, content, type] of [
    ["json", json, "application/json"],
    ["csv", csv, "text/csv;charset=utf-8"],
  ]) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([content], { type }));
    link.download = "steamsize-" + name + "." + ext;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
}

type ActiveTab = "analysis" | "table" | "offdesign" | "revamp" | "curtis";

const statorLabels = {
  injector_segment: "Segmento Injetor",
  diaphragm: "Diafragma / Estator",
  reverser_ring: "Anel Reversor",
};

function rotorLabel(ref?: StageProfileRef | null) {
  if (!ref) return "—";
  switch (ref.type) {
    case "CUSTOM_COMBO": return ref.label?.trim() || "—";
    case "TB": return Number.isFinite(ref.size) ? "TB" + ref.size : "—";
    case "20R60": return Number.isFinite(ref.size) ? "20R60 — " + ref.size : "—";
    case "36A115": return "36A115 / TB-32";
    case "50A127": return "50A127 / TB-40";
    case "32A115":
      if (ref.fixationTB25) return "32A115 / TB-25";
      return ref.fixationHG ? "32A115 / HG-20" : "32A115";
    case "20A115":
    case "25A115": return ref.type + " / HG-" + ref.fixationHG;
    default: return "—";
  }
}

function oneDecimal(value?: number | null) {
  return value != null && Number.isFinite(value) ? value.toFixed(1) : "—";
}

function stageTableRows(request: FullTurbineRequest) {
  const numeric = (value?: number | null) => Number.isFinite(value) ? value : "—";
  return request.sections_geometry.flatMap((section) =>
    section.d_mean_m.map((_, i) => {
      const cascade = section.cascade?.[i];
      return {
        role: statorLabels[cascade?.stator_role ?? "diaphragm"] ?? statorLabels.diaphragm,
        stator: cascade?.stator_profile_code?.trim() || "—",
        fixedChord: oneDecimal(cascade?.stator_chord_axial_mm),
        alpha: oneDecimal(section.alpha1_deg?.[i]),
        nozzles: numeric(cascade?.blade_count_nozzle),
        rotor: rotorLabel(section.profile_ref?.[i]),
        rotorChord: oneDecimal(cascade?.chord_axial_mm),
        beta: oneDecimal(cascade?.inlet_blade_angle_deg),
        blades: numeric(cascade?.blade_count_rotor),
      };
    })
  );
}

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
  const [solvedRequest, setSolvedRequest] = useState<FullTurbineRequest | null>(null);
  const [stageRows, setStageRows] = useState<ReturnType<typeof stageTableRows>>([]);
  const [dome, setDome] = useState<SaturationDome | null>(null);
  const [selectedStage, setSelectedStage] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>("analysis");
  const [baseline, setBaseline] = useState<RevampBaseline | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<CatalogSnapshot | null>(null);
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [catalogMode, setCatalogMode] = useState<"rotor" | "reversor">("rotor");
  const [openModalOpen, setOpenModalOpen] = useState(false);
  const [dbProjects, setDbProjects] = useState<
    Array<{
      id: number;
      code: string;
      docRef: string | null;
      model: string | null;
      client: string | null;
      topology: string | null;
      updatedAt: string;
    }>
  >([]);
  const [activeProjectId, setActiveProjectId] = useState<number | null>(null);
  const [projectResetCounter, setProjectResetCounter] = useState(0);
  const [hpValves, setHpValves] = useState<HpValveInput[] | null>(null);
  const [hpValveWeightedDpRel, setHpValveWeightedDpRel] = useState<number | null>(null);
  const sessionKey = `${activeProjectId ?? "new"}-${projectResetCounter}`;
  const [selectedModalProjectId, setSelectedModalProjectId] = useState<number | null>(null);
  const [pendingDeleteProject, setPendingDeleteProject] = useState<{
    id: number;
    code: string;
  } | null>(null);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [saveCode, setSaveCode] = useState("");
  const [saveModel, setSaveModel] = useState("");
  const [saveClient, setSaveClient] = useState("");
  const [savingProject, setSavingProject] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [prelimModalOpen, setPrelimModalOpen] = useState(false);
  const [prelimArch, setPrelimArch] = useState<PreliminaryArchitecture>("action");
  const [prelimMaxStress, setPrelimMaxStress] = useState("450");
  const [prelimMinFs, setPrelimMinFs] = useState("1.5");
  const [prelimTaperK, setPrelimTaperK] = useState("0.75");
  const [prelimIncludeValves, setPrelimIncludeValves] = useState(true);
  const [prelimValveSeat, setPrelimValveSeat] = useState<"double" | "single">("double");
  const [prelimValveCountHP, setPrelimValveCountHP] = useState<
    "auto" | "1" | "2" | "3" | "4"
  >("auto");
  const [prelimValveVel, setPrelimValveVel] = useState("55");
  const [prelimValveMaxDpPct, setPrelimValveMaxDpPct] = useState("4");
  const [prelimRunning, setPrelimRunning] = useState(false);
  const [prelimSummary, setPrelimSummary] = useState<PreliminaryDesignResult["summary"] | null>(null);
  const [prelimSuggestedValves, setPrelimSuggestedValves] = useState<
    PreliminaryDesignResult["suggestedValves"] | null
  >(null);

  async function handleGeneratePreliminary() {
    setPrelimRunning(true);
    setError(null);
    setSaveFeedback(null);
    try {
      const res = await fetch("/api/v1/turbine/preliminary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          P_in_pa: req.P_in_pa,
          T_in_k: req.T_in_k,
          P_ex_pa: req.P_ex_pa,
          m_dot_in_kg_s: req.m_dot_in_kg_s,
          rpm: req.rpm,
          extractions: req.extractions,
          architecture: prelimArch,
          injector_segments: req.injector_segments,
          e_partial_first_stage: req.e_partial_first_stage,
          sections_geometry: req.sections_geometry.map(({ d_mean_m, reaction, diameter_mode }) => ({
            d_mean_m, reaction, diameter_mode,
          })),
          diameterMode: req.sections_geometry[0]?.diameter_mode ?? "mean",
          sectionDiameterModes: req.sections_geometry.map(
            (s) => s.diameter_mode ?? "mean"
          ),
          blade_material_id: req.blade_material_id ?? "X20CrMo13",
          maxCentrifugalStressMPa: Number(prelimMaxStress) || 450,
          minSafetyFactor: Number(prelimMinFs) || 1.5,
          taperFactorK: Number(prelimTaperK) || 0.75,
          includeValves: prelimIncludeValves,
          valveSeatType: prelimValveSeat,
          valveCountHP:
            prelimValveCountHP === "auto" ? undefined : Number(prelimValveCountHP),
          valveTargetVelocityMs: Number(prelimValveVel) || 55,
          valveMaxDpRel: (Number(prelimValveMaxDpPct) || 4) / 100,
        }),
      });
      const json = (await res.json()) as PreliminaryDesignResult & { detail?: string };
      if (!res.ok) throw new Error(json.detail ?? "Falha ao gerar pré-projeto.");

      const nextReq: FullTurbineRequest = {
        ...req,
        sections_geometry: json.sections_geometry,
      };
      setReq(nextReq);
      setPrelimSummary(json.summary);
      setPrelimSuggestedValves(json.suggestedValves ?? null);
      if (json.suggestedValves?.hp?.weightedDpRel != null) {
        setHpValveWeightedDpRel(json.suggestedValves.hp.weightedDpRel);
      }
      setPrelimModalOpen(false);

      // Dispara automaticamente o solver com a geometria gerada
      setLoading(true);
      try {
        const solved = await solveFullTurbine(nextReq);
        setData(solved);
        setSolvedRequest(nextReq);
        setStageRows(stageTableRows(nextReq));
        if (solved.stages.length > 0) {
          setSelectedStage(solved.stages[0].stage_global);
        }
      } finally {
        setLoading(false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao gerar pré-projeto.");
    } finally {
      setPrelimRunning(false);
    }
  }

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function refreshProjects() {
    try {
      const res = await fetch("/api/v1/projects");
      if (!res.ok) return;
      const json = (await res.json()) as {
        projects?: typeof dbProjects;
      };
      setDbProjects(json.projects ?? []);
    } catch {
      // ignora erro de rede local
    }
  }

  async function handleOpenDbProject(id: number) {
    setError(null);
    setSaveFeedback(null);
    try {
      const res = await fetch(`/api/v1/projects/${id}`);
      if (!res.ok) throw new Error("Falha ao carregar projeto do banco.");
      const proj = (await res.json()) as {
        id: number;
        code: string;
        model: string | null;
        payload: FullTurbineRequest | null;
      };
      if (!proj.payload) throw new Error("Payload do projeto está inválido.");
      setReq(proj.payload);
      setActiveProjectId(proj.id);
      setHpValveWeightedDpRel(null);
      setHpValves(null);
      setPrelimSuggestedValves(null);
      setProjectResetCounter((c) => c + 1);
      setProjectName(proj.model || proj.code);
      setSelectedPreset("");
      setData(null);
      setSelectedStage(null);
      setOpenModalOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao abrir projeto.");
    }
  }

  async function handleDeleteDbProject(id: number, code: string) {
    try {
      const res = await fetch(`/api/v1/projects/${id}`, { method: "DELETE" });
      if (!res.ok) return;
      if (activeProjectId === id) {
        setActiveProjectId(null);
      }
      await refreshProjects();
      setSaveFeedback({ type: "ok", msg: `Projeto '${code}' excluído.` });
    } catch {
      // ignora
    }
  }

  async function handleQuickSaveProject() {
    setSaveFeedback(null);
    if (activeProjectId !== null) {
      setSavingProject(true);
      try {
        const res = await fetch(`/api/v1/projects/${activeProjectId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            payload: req,
            topology:
              req.extractions.length > 0
                ? `Extração (${req.extractions.length})`
                : "Condensação / Contrapressão",
          }),
        });
        const json = (await res.json()) as { detail?: string; code?: string };
        if (!res.ok) throw new Error(json.detail ?? "Falha ao atualizar projeto.");
        await refreshProjects();
        setSaveFeedback({ type: "ok", msg: `Projeto '${json.code ?? projectName}' salvo no banco.` });
      } catch (e) {
        setSaveFeedback({
          type: "err",
          msg: e instanceof Error ? e.message : "Erro ao salvar projeto.",
        });
      } finally {
        setSavingProject(false);
      }
      return;
    }
    setSaveCode(projectName === "Novo Projeto" ? "" : projectName);
    setSaveModel(projectName === "Novo Projeto" ? "" : projectName);
    setSaveClient("");
    setSaveModalOpen(true);
  }

  async function handleCreateDbProject() {
    setSaveFeedback(null);
    setSavingProject(true);
    try {
      const res = await fetch("/api/v1/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: saveCode.trim(),
          model: (saveModel || saveCode).trim(),
          client: saveClient.trim() || null,
          topology:
            req.extractions.length > 0
              ? `Extração (${req.extractions.length})`
              : "Condensação / Contrapressão",
          payload: req,
        }),
      });
      const json = (await res.json()) as {
        id?: number;
        code?: string;
        model?: string | null;
        detail?: string;
      };
      if (!res.ok) throw new Error(json.detail ?? "Falha ao salvar novo projeto.");
      if (json.id) setActiveProjectId(json.id);
      setProjectName(json.model || json.code || saveCode.trim());
      setSaveModalOpen(false);
      await refreshProjects();
      setSaveFeedback({ type: "ok", msg: `Projeto '${json.code}' salvo em SteamSizedb.db.` });
    } catch (e) {
      setSaveFeedback({
        type: "err",
        msg: e instanceof Error ? e.message : "Erro ao salvar projeto.",
      });
    } finally {
      setSavingProject(false);
    }
  }

  async function refreshCatalog() {
    try {
      const res = await fetch("/api/v1/catalog");
      if (!res.ok) return;
      const snap = (await res.json()) as CatalogSnapshot;
      setCatalogSnapshot(snap);
      setCatalog(snap);
    } catch {
      // mantém fallback estático
    }
  }

  useEffect(() => {
    listPresets().then(setPresets).catch(() => {});
    fetchSaturationDome().then(setDome).catch(() => {});
    refreshCatalog();
    refreshProjects();
  }, []);

  const quickSaveRef = useRef(handleQuickSaveProject);
  quickSaveRef.current = handleQuickSaveProject;

  useEffect(() => {
    const onMenuAction = (event: Event) => {
      const action = (event as CustomEvent<{ action?: string }>).detail?.action;
      if (!action) return;
      if (action === "new") {
        setSelectedPreset("");
        setActiveProjectId(null);
        setError(null);
        setSaveFeedback(null);
        setData(null);
        setSelectedStage(null);
        setPrelimSummary(null);
        setHpValveWeightedDpRel(null);
        setHpValves(null);
        setPrelimSuggestedValves(null);
        setReq(EMPTY_REQ);
        setProjectName("Novo Projeto");
        setProjectResetCounter((c) => c + 1);
      } else if (action === "open") {
        refreshProjects();
        setSelectedModalProjectId(activeProjectId);
        setPendingDeleteProject(null);
        setOpenModalOpen(true);
      } else if (action === "save") {
        quickSaveRef.current();
      } else if (action === "catalog") {
        setCatalogMode("rotor");
        setCatalogModalOpen(true);
      } else if (action === "Estator-catalog") {
        setCatalogMode("reversor");
        setCatalogModalOpen(true);
      } else if (action === "valve-hp" || action === "valve-bp") {
        setActiveTab("offdesign");
        setTimeout(() => {
          const el = document.getElementById(
            action === "valve-hp" ? "steamsize-valve-hp" : "steamsize-valve-bp"
          );
          el?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 80);
      } else if (action === "materials") {
        const el = document.getElementById("steamsize-materials-section");
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    };
    window.addEventListener("steamsize:menu-action", onMenuAction);
    return () => window.removeEventListener("steamsize:menu-action", onMenuAction);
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
      setSolvedRequest(req);
      setStageRows(stageTableRows(req));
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

  const nominalRpm = solvedRequest?.rpm ?? (req.rpm > 0 ? req.rpm : 6000);
  const tripRpm = solvedRequest?.rotor_dynamics?.tripRpm ?? nominalRpm * 1.1;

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
    <div className="flex flex-col gap-3 p-3 text-foreground">
      {/* Toolbar CAE */}
      <div className="bg-surface border border-border rounded-xs px-3 py-2 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-primary">
            SteamSize CAE
          </span>
          <span className="text-neutral-muted">|</span>
          <span className="text-xs font-medium text-foreground">
            {projectName || "Novo Projeto"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => {
              setPrelimArch(inferPreliminaryArchitecture(req.sections_geometry));
              setPrelimModalOpen(true);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-primary-solid text-primary bg-surface-2 rounded-xs hover:bg-primary-soft cursor-pointer"
          >
            Gerar Pré-Projeto
          </button>

          <button
            onClick={handleRunSolver}
            disabled={loading}
            className="inline-flex items-center gap-1.5 bg-primary-solid hover:bg-primary-strong disabled:opacity-50 text-primary-on font-semibold px-3 py-1 rounded-xs text-xs cursor-pointer"
          >
            <PlayIcon className="w-3 h-3" />
            {loading ? "Calculando..." : "Executar Solver"}
          </button>

          <button
            onClick={handleFreezeBaseline}
            disabled={!data}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-border bg-surface-2 rounded-xs hover:bg-surface-3 disabled:opacity-40 cursor-pointer"
          >
            <LockIcon className="w-3 h-3" /> Congelar Base
          </button>

          <button
            onClick={() => data && exportStagesCsv(data)}
            disabled={!data}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-border rounded-[3px] hover:bg-surface-3 disabled:opacity-40 cursor-pointer"
          >
            <DownloadIcon className="w-3 h-3" /> Excel (CSV)
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-border rounded-[3px] hover:bg-surface-3 cursor-pointer"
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
          <div className="bg-surface border border-border rounded-[3px] overflow-hidden">
            <div className="px-2.5 py-1.5 bg-surface-2 border-b border-border">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                Dados do Projeto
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
              <InjectorEditor req={req} onChange={setReq} solvedDiameter={data?.stages[0]?.d_mean_m} />
              <div className="flex items-center justify-between gap-2 py-1.5">
                <label className="text-[11px] font-medium text-neutral truncate">
                  Material da palheta
                </label>
                <select
                  value={req.blade_material_id ?? "X20CrMo13"}
                  onChange={(e) =>
                    setReq({ ...req, blade_material_id: e.target.value as MaterialId })
                  }
                  className="w-32 shrink-0 border border-border bg-surface-2 rounded-[3px] px-1.5 py-1 text-[11px] text-foreground outline-none"
                >
                  {BLADE_MATERIALS.map((mat) => (
                    <option key={mat.id} value={mat.id}>
                      {mat.id}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-between gap-2 py-1.5">
                <label className="text-[11px] font-medium text-neutral truncate">
                  Material do eixo / rotor
                </label>
                <select
                  value={req.shaft_material_id ?? "28CrMoNiV4-9"}
                  onChange={(e) =>
                    setReq({ ...req, shaft_material_id: e.target.value as MaterialId })
                  }
                  className="w-32 shrink-0 border border-border bg-surface-2 rounded-[3px] px-1.5 py-1 text-[11px] text-foreground outline-none"
                >
                  {ROTOR_MATERIALS.map((mat) => (
                    <option key={mat.id} value={mat.id}>
                      {mat.id}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-between gap-2 py-1.5">
                <label className="text-[11px] font-medium text-neutral truncate">
                  Vida de projeto (fluência)
                </label>
                <select
                  value={req.design_life_hours ?? 100000}
                  onChange={(e) =>
                    setReq({ ...req, design_life_hours: Number(e.target.value) })
                  }
                  className="w-32 shrink-0 border border-border bg-surface-2 rounded-[3px] px-1.5 py-1 text-[11px] text-foreground outline-none"
                >
                  <option value={100000}>100.000 h</option>
                  <option value={150000}>150.000 h</option>
                  <option value={200000}>200.000 h</option>
                </select>
              </div>
            </div>
          </div>

          <GeometryEditor req={req} onChange={setReq} catalog={catalog} />
        </aside>

        {/* Área de resultados */}
        <main className="space-y-3 min-w-0">
          {/* KPI Strip */}
          {data && (
            <div className="bg-gray-200 dark:bg-[#303842] border border-border rounded-[3px] grid grid-cols-2 md:grid-cols-5 gap-px overflow-hidden">
              <div className="px-3 py-2 bg-surface">
                <div className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">
                  <CalculationHelp label="Potência Interna 1D" text="Soma das potências dos estágios de todas as seções, convertida de kW para MW. A potência nos bornes considera as perdas e margens configuradas." />
                </div>
                <div className="text-base font-bold tabular-nums text-primary">
                  {data.total_power_mw.toFixed(2)} MW
                </div>
                {data.power_train && (
                  <div className="text-[10px] text-gray-500 tabular-nums">
                    Bornes: {(data.power_train.guaranteed_terminals_kw / 1000).toFixed(2)} MW
                  </div>
                )}
              </div>
              <div className="px-3 py-2 bg-surface">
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
              <div className="px-3 py-2 bg-surface">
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
              <div className="px-3 py-2 bg-surface">
                <div className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">
                  <CalculationHelp label="Tensão Máx. Raiz" text="Maior tensão centrífuga nominal na raiz do aerofólio da palheta (seção de engaste junto ao colar/cubo) entre todos os estágios: σ_cf = k · ρ · ω² · r_m · l₂. As tensões específicas do pé de fixação (pescoço, esmagamento e cisalhamento) são exibidas no card Tensão na Raiz." />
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
              <div className="px-3 py-2 bg-surface">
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
          {(data?.exhaustLoss || data?.glandSealsSummary) && (
            <div className="rounded-[3px] border border-border bg-surface px-3 py-2 text-xs flex flex-wrap items-center gap-4">
              {data.exhaustLoss && (
                <span>
                  <span className="text-neutral-muted">Perda de escape (c₂z = {data.exhaustLoss.c2zMs.toFixed(1)} m/s): </span>
                  <strong className="font-mono text-foreground">
                    {data.exhaustLoss.exhaustLossKjKg.toFixed(2)} kJ/kg ({data.exhaustLoss.exhaustLossKw.toFixed(1)} kW)
                  </strong>
                </span>
              )}
              {data.glandSealsSummary && (
                <span>
                  <span className="text-neutral-muted">Fugas em selagens: </span>
                  <strong className="font-mono text-foreground">
                    {data.glandSealsSummary.totalLeakageKgS.toFixed(3)} kg/s
                  </strong>
                  <span className="text-neutral-muted">
                    {" "}(externa: {data.glandSealsSummary.externalLossKgS.toFixed(3)} kg/s)
                  </span>
                </span>
              )}
            </div>
          )}

          {/* Abas */}
          <div className="flex flex-wrap gap-1 border-b border-border print:hidden">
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
                    ? "border-[#0f4c81] text-primary dark:border-blue-400"
                    : "border-transparent text-neutral-muted hover:text-gray-900 dark:hover:text-gray-200"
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
                <div className="bg-surface border border-border rounded-[3px] p-8 text-center text-xs text-gray-500">
                  No menu lateral, clique em <strong>Abrir</strong> e escolha um projeto da lista.{" "}
                  Se preferir, preencha os parâmetros à esquerda. Depois, clique em{" "}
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
                        <div className="bg-surface border border-border rounded-[3px] overflow-hidden text-xs">
                          <div className="px-3 py-1.5 bg-surface-2 border-b border-border flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                              Tensão na Raiz — Estágio {currentStageObj.stage_global}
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
                              {(() => {
                                const matSpec =
                                  MATERIALS[req.blade_material_id ?? "X20CrMo13"];
                                const sourceLabel = formatMaterialDataSourceLabel(
                                  matSpec?.dataSource
                                );
                                return (
                                  <span
                                    title={matSpec?.notes ?? matSpec?.standardRef ?? sourceLabel}
                                    className="inline-flex items-center rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] font-medium text-neutral-muted"
                                  >
                                    {matSpec?.id}: {sourceLabel}
                                  </span>
                                );
                              })()}
                              {currentStageObj.bladeStress.governingMode && (
                                <span
                                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    currentStageObj.bladeStress.governingMode === "creep"
                                      ? "bg-[#fef3c7] text-[#92400e] dark:bg-[#f59e0b26] dark:text-[#fbbf24]"
                                      : "bg-surface text-neutral border border-border"
                                  }`}
                                >
                                  {currentStageObj.bladeStress.governingMode === "creep"
                                    ? "Fluência"
                                    : "Escoamento"}
                                </span>
                              )}
                              <span className="font-mono text-[11px] text-primary font-semibold">
                                {currentStageObj.bladeStress.airfoilCode} /{" "}
                                {currentStageObj.bladeStress.fixationCode}
                              </span>
                            </div>
                          </div>

                          <div className="p-3 grid grid-cols-2 md:grid-cols-4 gap-3 text-neutral">
                            <div>
                              <div className="text-[10px] uppercase text-neutral-muted">
                                Massa da palheta
                              </div>
                              <div className="font-mono font-semibold text-foreground">
                                {(currentStageObj.bladeStress.bladeMassKg * 1000).toFixed(1)} g
                              </div>
                            </div>

                            <div>
                              <div className="text-[10px] uppercase text-neutral-muted">
                                Força centrífuga
                              </div>
                              <div className="font-mono font-semibold text-foreground">
                                {(currentStageObj.bladeStress.centrifugalForceN / 1000).toFixed(2)}{" "}
                                kN
                              </div>
                            </div>

                            <div>
                              <div className="text-[10px] uppercase text-neutral-muted">
                                Tensão raiz aerofólio
                              </div>
                              <div className="font-mono font-semibold text-foreground">
                                {currentStageObj.bladeStress.airfoilRootStressMPa?.toFixed(1)} MPa
                              </div>
                            </div>

                            <div>
                              <div className="text-[10px] uppercase text-neutral-muted">
                                Tensão pescoço {currentStageObj.bladeStress.fixationCode ?? "HG"}
                              </div>
                              <div className="font-mono font-semibold text-foreground">
                                {currentStageObj.bladeStress.neckStressMPa?.toFixed(1)} MPa
                              </div>
                            </div>

                            {currentStageObj.bladeStress.combinedStressMPa !== undefined && (
                              <div>
                                <div className="text-[10px] uppercase text-neutral-muted">
                                  Combinada (Centr.+Flex.)
                                </div>
                                <div className="font-mono font-semibold text-foreground">
                                  {currentStageObj.bladeStress.combinedStressMPa.toFixed(1)} MPa
                                </div>
                              </div>
                            )}

                            {currentStageObj.bladeStress.bearingStressMPa !== undefined && (
                              <div>
                                <div className="text-[10px] uppercase text-neutral-muted">
                                  Esmagamento {currentStageObj.bladeStress.fixationCode ?? "HG"}
                                </div>
                                <div className="font-mono font-semibold text-foreground">
                                  {currentStageObj.bladeStress.bearingStressMPa.toFixed(1)} MPa
                                </div>
                              </div>
                            )}

                            {currentStageObj.bladeStress.shearStressMPa !== undefined && (
                              <div>
                                <div className="text-[10px] uppercase text-neutral-muted">
                                  Cisalhamento {currentStageObj.bladeStress.fixationCode ?? "HG"}
                                </div>
                                <div className="font-mono font-semibold text-foreground">
                                  {currentStageObj.bladeStress.shearStressMPa.toFixed(1)} MPa
                                </div>
                              </div>
                            )}

                            {currentStageObj.bladeStress.safety && (
                              <div>
                                <div className="text-[10px] uppercase text-neutral-muted">
                                  Admissível ({currentStageObj.bladeStress.safety.materialId})
                                </div>
                                <div className="font-mono font-semibold text-foreground">
                                  {currentStageObj.bladeStress.safety.allowableMPa.toFixed(1)} MPa
                                </div>
                              </div>
                            )}

                            {currentStageObj.bladeStress.creep?.ruptureHours != null && (
                              <div>
                                <div className="text-[10px] uppercase text-neutral-muted">
                                  Vida fluência (t_r)
                                </div>
                                <div className="font-mono font-semibold text-foreground">
                                  {currentStageObj.bladeStress.creep.ruptureHours >= 1e7
                                    ? "> 10M h"
                                    : `${Math.round(currentStageObj.bladeStress.creep.ruptureHours).toLocaleString("pt-BR")} h`}
                                </div>
                              </div>
                            )}

                            {currentStageObj.bladeStress.fatigue && (
                              <div>
                                <div className="text-[10px] uppercase text-neutral-muted">
                                  Fadiga Goodman (n_f)
                                </div>
                                <div className="font-mono font-semibold text-foreground">
                                  {currentStageObj.bladeStress.fatigue.goodmanSafetyFactor.toFixed(2)}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                      {currentStageObj?.bladeStress?.airfoilCode && (
                        <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
                          <button
                            type="button"
                            onClick={() => {
                              const rotorCode = currentStageObj.bladeStress?.airfoilCode;
                              const rotorAf = rotorCode ? getAirfoilByCode(rotorCode) : null;
                              const pts = rotorAf?.points ?? [
                                { id: 1, x: 0, y: 0 },
                                { id: 2, x: 18, y: 6 },
                                { id: 3, x: 35, y: 0 },
                                { id: 4, x: 18, y: -3 },
                              ];
                              const arcs = (rotorAf?.arcs ?? []).map((a) => ({
                                id: a.id,
                                r: a.radius,
                                cx: a.cx,
                                cy: a.cy,
                              }));
                              const dmMm = currentStageObj.d_mean_m * 1000;
                              const pitchMm = (Math.PI * dmMm) / 60;
                              const dxf = exportAssembledCascadeToDxf({
                                stageLabel: `E${currentStageObj.stage_global}`,
                                stator: {
                                  profile: {
                                    code: `ESTATOR_E${currentStageObj.stage_global}`,
                                    points: pts,
                                    arcs,
                                  },
                                  count: 3,
                                  pitchMm,
                                  staggerDeg: 0,
                                  layer: "STATOR",
                                },
                                rotor: {
                                  profile: {
                                    code: rotorCode ?? `ROTOR_E${currentStageObj.stage_global}`,
                                    points: pts,
                                    arcs,
                                  },
                                  count: 3,
                                  pitchMm,
                                  staggerDeg: 0,
                                  mirrorY: true,
                                  layer: "ROTOR",
                                },
                                axialGapMm: 5,
                                includeReferenceLines: true,
                              });
                              const blob = new Blob([dxf], { type: "application/dxf;charset=utf-8;" });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement("a");
                              a.href = url;
                              a.download = `E${currentStageObj.stage_global}_cascata.dxf`;
                              a.click();
                              URL.revokeObjectURL(url);
                            }}
                            className="rounded-xs border border-border bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-primary cursor-pointer"
                            title="Exportar DXF R12 da cascata montada (Estator + Rotor, 3 palhetas, folga axial 5 mm)"
                          >
                            Exportar Cascata DXF
                          </button>
                        </div>
                      )}
                      {currentStageObj?.bladeStress?.airfoilCode && (
                        <div
                          className={`grid grid-cols-1 gap-3 ${
                            currentStageObj.bladeStress.fixationCode === "TB25" ||
                            currentStageObj.bladeStress.fixationCode === "TB32" ||
                            currentStageObj.bladeStress.fixationCode === "TB40" ||
                            currentStageObj.bladeStress.fixationCode === "HG-16" ||
                            currentStageObj.bladeStress.fixationCode === "HG-20" ||
                            currentStageObj.bladeStress.fixationCode === "ST20,2"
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

                          {currentStageObj.bladeStress.fixationCode === "ST20,2" && (
                            <ST20_2RootSketch />
                          )}
                        </div>
                      )}
                      {currentStageObj?.radialEquilibrium && (
                        <div className="rounded-xs border border-border bg-surface p-3 text-xs">
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-foreground">
                              Equilíbrio Radial — Vórtice Livre (l₂/Dm ={" "}
                              {currentStageObj.radialEquilibrium.l_over_dm.toFixed(3)} · Δβ₁ ={" "}
                              {currentStageObj.radialEquilibrium.twistAngleDeg.toFixed(1)}°)
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                currentStageObj.radialEquilibrium.root.reaction < 0
                                  ? "bg-[#fee2e2] text-[#991b1b] dark:bg-[#EF444426] dark:text-[#f87171]"
                                  : currentStageObj.radialEquilibrium.warnings.length > 0
                                    ? "bg-[#fef3c7] text-[#92400e] dark:bg-[#f59e0b26] dark:text-[#fbbf24]"
                                    : "bg-[#def7ec] text-[#03543f] dark:bg-[#22C55E26] dark:text-[#4ade80]"
                              }`}
                            >
                              {currentStageObj.radialEquilibrium.root.reaction < 0
                                ? "Reação Negativa na Raiz"
                                : currentStageObj.radialEquilibrium.warnings.length > 0
                                  ? "Atenção"
                                  : "OK"}
                            </span>
                          </div>
                          <div className="overflow-x-auto">
                            <table className="w-full text-[11px] tabular-nums">
                              <thead>
                                <tr className="border-b border-border text-neutral-muted">
                                  <th className="py-1 px-2 text-left font-medium">Plano</th>
                                  <th className="py-1 px-2 text-right font-medium">r (mm)</th>
                                  <th className="py-1 px-2 text-right font-medium">ρ (%)</th>
                                  <th className="py-1 px-2 text-right font-medium">u (m/s)</th>
                                  <th className="py-1 px-2 text-right font-medium">α₁ (°)</th>
                                  <th className="py-1 px-2 text-right font-medium">β₁ (°)</th>
                                  <th className="py-1 px-2 text-right font-medium">β₂ (°)</th>
                                  <th className="py-1 px-2 text-right font-medium">M₁</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border">
                                {[
                                  { label: "Raiz", pt: currentStageObj.radialEquilibrium.root },
                                  { label: "Médio", pt: currentStageObj.radialEquilibrium.mean },
                                  { label: "Ponta", pt: currentStageObj.radialEquilibrium.tip },
                                ].map(({ label, pt }) => (
                                  <tr
                                    key={label}
                                    className={
                                      label === "Raiz" && pt.reaction < 0
                                        ? "bg-[#fee2e2]/40 dark:bg-[#EF444426]/40"
                                        : ""
                                    }
                                  >
                                    <td className="py-1 px-2 font-medium text-foreground">
                                      {label}
                                    </td>
                                    <td className="py-1 px-2 text-right text-neutral">
                                      {(pt.radius_m * 1000).toFixed(1)}
                                    </td>
                                    <td
                                      className={`py-1 px-2 text-right font-semibold ${
                                        pt.reaction < 0
                                          ? "text-[#991b1b] dark:text-[#f87171]"
                                          : "text-foreground"
                                      }`}
                                    >
                                      {(pt.reaction * 100).toFixed(1)}%
                                    </td>
                                    <td className="py-1 px-2 text-right text-neutral">
                                      {pt.u_m_s.toFixed(1)}
                                    </td>
                                    <td className="py-1 px-2 text-right text-neutral">
                                      {pt.alpha1_deg.toFixed(1)}
                                    </td>
                                    <td className="py-1 px-2 text-right text-neutral">
                                      {pt.beta1_deg.toFixed(1)}
                                    </td>
                                    <td className="py-1 px-2 text-right text-neutral">
                                      {pt.beta2_deg.toFixed(1)}
                                    </td>
                                    <td
                                      className={`py-1 px-2 text-right ${
                                        pt.mach1 > 1.0
                                          ? "font-semibold text-[#92400e] dark:text-[#fbbf24]"
                                          : "text-neutral"
                                      }`}
                                    >
                                      {pt.mach1.toFixed(2)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          {currentStageObj.radialEquilibrium.warnings.length > 0 && (
                            <ul className="mt-2 space-y-0.5 text-[10px] text-neutral-muted">
                              {currentStageObj.radialEquilibrium.warnings.map((w, idx) => (
                                <li key={idx}>• {w}</li>
                              ))}
                            </ul>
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
                      {data.rotorDynamics && data.rotorInertia && (
                        <div className="rounded-xs border border-border bg-surface p-3 text-xs">
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-foreground">
                              Dinâmica do Rotor &amp; Inércia (Preliminar)
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  data.rotorDynamics.status === "ok"
                                    ? "bg-[#def7ec] text-[#03543f] dark:bg-[#22C55E26] dark:text-[#4ade80]"
                                    : data.rotorDynamics.status === "warning"
                                      ? "bg-[#fef3c7] text-[#92400e] dark:bg-[#f59e0b26] dark:text-[#fbbf24]"
                                      : "bg-[#fee2e2] text-[#991b1b] dark:bg-[#EF444426] dark:text-[#f87171]"
                                }`}
                              >
                                {data.rotorDynamics.status === "ok"
                                  ? "OK"
                                  : data.rotorDynamics.status === "warning"
                                    ? "Atenção"
                                    : "Crítico"}
                              </span>
                              <button
                                type="button"
                                disabled={!data}
                                onClick={() => {
                                  void downloadTurbineExcel(req, data, projectName);
                                }}
                                className="rounded-xs border border-border bg-surface-2 px-2 py-0.5 text-[10px] font-medium text-foreground hover:border-primary disabled:opacity-50 cursor-pointer print:hidden"
                                title="Exportar Folha de Dados + BOM em Excel (.xlsx)"
                              >
                                Exportar Excel (.xlsx)
                              </button>
                              <button
                                type="button"
                                disabled={!data}
                                onClick={() => {
                                  void exportTurbineToPdf(req, data, projectName);
                                }}
                                className="rounded-xs border border-border bg-surface-2 px-2 py-0.5 text-[10px] font-medium text-foreground hover:border-primary disabled:opacity-50 cursor-pointer print:hidden"
                                title="Exportar Relatório Executivo em PDF (A4)"
                              >
                                Exportar PDF
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const bom = buildPreliminaryBom(req, data);
                                  const csv = exportBomToCsv(bom);
                                  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                                  const url = URL.createObjectURL(blob);
                                  const a = document.createElement("a");
                                  a.href = url;
                                  a.download = "steamsize-bom-preliminar.csv";
                                  a.click();
                                  URL.revokeObjectURL(url);
                                }}
                                className="rounded-xs border border-border bg-surface-2 px-2 py-0.5 text-[10px] font-medium text-foreground hover:border-primary cursor-pointer print:hidden"
                              >
                                Exportar BOM (CSV)
                              </button>
                              <button
                                type="button"
                                onClick={() => window.print()}
                                className="rounded-xs border border-border bg-surface-2 px-2 py-0.5 text-[10px] font-medium text-foreground hover:border-primary cursor-pointer print:hidden"
                              >
                                Imprimir Folha
                              </button>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                            <div className="rounded-xs border border-border bg-surface-2 px-2 py-1.5">
                              <div className="text-[10px] text-neutral-muted">1ª Crítica Lateral (Nc1)</div>
                              <div className="font-semibold tabular-nums text-foreground">
                                {data.rotorDynamics.firstLateralCriticalRpm.toFixed(0)} rpm
                              </div>
                            </div>
                            <div className="rounded-xs border border-border bg-surface-2 px-2 py-1.5">
                              <div className="text-[10px] text-neutral-muted">Separação (Nom.)</div>
                              <div className="font-semibold tabular-nums text-foreground">
                                {data.rotorDynamics.separationNominalPct >= 0 ? "+" : ""}
                                {data.rotorDynamics.separationNominalPct.toFixed(1)}%
                              </div>
                            </div>
                            <div className="rounded-xs border border-border bg-surface-2 px-2 py-1.5">
                              <div className="text-[10px] text-neutral-muted">Massa Rotor / CG</div>
                              <div className="font-semibold tabular-nums text-foreground">
                                {data.rotorInertia.rotorMassKg.toFixed(0)} kg ·{" "}
                                {data.rotorInertia.cgAxialMm.toFixed(0)} mm
                              </div>
                            </div>
                            <div className="rounded-xs border border-border bg-surface-2 px-2 py-1.5">
                              <div className="text-[10px] text-neutral-muted">Inércia GD² (4J)</div>
                              <div className="font-semibold tabular-nums text-foreground">
                                {data.rotorInertia.gd2KgM2.toFixed(1)} kg·m²
                              </div>
                            </div>
                          </div>
                        </div>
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
            <div className="min-w-0 space-y-3">
              {!data ? (
                <div className="p-6 text-center text-xs text-gray-500">
                  Execute o solver para visualizar a planilha de estágios.
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto rounded-[3px] border border-border bg-surface">
                    {solvedRequest && (
                      <>
                        <button type="button" className="m-2 rounded-xs border border-border bg-surface-2 px-2 py-1 text-[11px] hover:border-primary print:hidden"
                          onClick={() => {
                            const pkg = buildCfdExportPackage(projectName, data, solvedRequest);
                            downloadBoundaries("cfd", formatCfdBoundaryJson(pkg), formatCfdBoundaryCsv(pkg));
                          }}>
                          Exportar CFD (.json / .csv)
                        </button>
                        <button type="button" className="m-2 rounded-xs border border-border bg-surface-2 px-2 py-1 text-[11px] hover:border-primary print:hidden"
                          onClick={() => {
                            const pkg = buildFeaExportPackage(projectName, data, solvedRequest);
                            downloadBoundaries("fea", formatFeaBoundaryJson(pkg), formatFeaBoundaryCsv(pkg));
                          }}>
                          Exportar FEA (.json / .csv)
                        </button>
                        <button type="button" className="m-2 rounded-xs border border-border bg-surface-2 px-2 py-1 text-[11px] hover:border-primary print:hidden"
                          onClick={() => {
                            const pkg = buildRotordynamicsExportPackage(projectName, data, solvedRequest);
                            downloadBoundaries("rotordynamics", formatRotordynamicsJson(pkg), formatRotordynamicsCsv(pkg));
                          }}>
                          Exportar Rotordinâmica (.json / .csv)
                        </button>
                        <button type="button" className="m-2 rounded-xs border border-border bg-surface-2 px-2 py-1 text-[11px] hover:border-primary print:hidden"
                          onClick={() => {
                            const pkg = buildForcedVibrationExportPackage(projectName, data, solvedRequest);
                            downloadBoundaries("forced-vibration", formatForcedVibrationJson(pkg), formatForcedVibrationCsv(pkg));
                          }}>
                          Exportar Vibração Forçada (.json / .csv)
                        </button>
                      </>
                    )}
                    <table className="w-full text-[10px] xl:text-[11px] tabular-nums [&_td]:whitespace-nowrap">
                      <caption className="px-3 py-2 text-left text-xs font-semibold">Termodinâmica 1D</caption>
                      <thead className="bg-surface-2 border-b border-border">
                        <tr>
                          <th className="py-1.5 px-1 text-left">Est.</th>
                          <th className="py-1.5 px-1 text-center">Seç.</th>
                          <th className="py-1.5 px-1 text-center">Ref.</th>
                          <th className="py-1.5 px-1 text-right">Dc<br />(mm)</th>
                          <th className="py-1.5 px-1 text-right">Dm<br />(mm)</th>
                          <th
                            className="py-1.5 px-1 text-right"
                            title="Altura útil da palheta calculada pelo solver 1D (Dm - Dc)"
                          >
                            Hd<br />(mm)
                          </th>
                          <th className="py-1.5 px-1 text-right">l₁<br />(mm)</th>
                          <th className="py-1.5 px-1 text-right">l₂<br />(mm)</th>
                          <th className="py-1.5 px-1 text-right">u/C₀</th>
                          <th className="py-1.5 px-1 text-right">M₁</th>
                          <th className="py-1.5 px-1 text-right">η_oi<br />(%)</th>
                          <th className="py-1.5 px-1 text-right">Pot.<br />(kW)</th>
                          <th className="py-1.5 px-1 text-right">P_out<br />(bar)</th>
                          <th className="py-1.5 px-1 text-right">T_out<br />(°C)</th>
                          <th className="py-1.5 px-1 text-right">Ra<br />(kN)</th>
                          <th className="py-1.5 px-1 text-right">σ_raiz<br />(MPa)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {data.stages.map((st) => {
                          const mode = st.diameter_mode ?? "mean";
                          const dmMm = st.d_mean_m * 1000;
                          const dcMm =
                            st.d_collar_m !== undefined ? st.d_collar_m * 1000 : dmMm - st.l2_mm;
                          return (
                            <tr
                              key={st.stage_global}
                              onClick={() => setSelectedStage(st.stage_global)}
                              className="hover:bg-surface-3 cursor-pointer"
                            >
                              <td className="py-1 px-1 font-semibold">E{st.stage_global}</td>
                              <td className="py-1 px-1 text-center">{st.section}</td>
                              <td className="py-1 px-1 text-center">
                                <span
                                  className={`rounded-xs px-1.5 py-0.5 font-mono text-[10px] font-semibold border ${
                                    mode === "collar"
                                      ? "bg-[#fef3c7] text-[#b45309] border-[#f59e0b]"
                                      : "bg-surface-2 text-neutral border-border"
                                  }`}
                                >
                                  {mode === "collar" ? "Dc" : "Dm"}
                                </span>
                              </td>
                              <td
                                className={`py-1 px-1 text-right ${
                                  mode === "collar" ? "font-semibold" : "text-neutral-muted"
                                }`}
                              >
                                {dcMm.toFixed(1)}
                              </td>
                              <td
                                className={`py-1 px-1 text-right ${
                                  mode === "mean" ? "font-semibold" : "text-neutral-muted"
                                }`}
                              >
                                {dmMm.toFixed(1)}
                              </td>
                              <td className="py-1 px-1 text-right font-mono font-medium text-primary">
                                {st.l2_mm.toFixed(1)}
                              </td>
                              <td className="py-1 px-1 text-right">{st.l1_mm.toFixed(1)}</td>
                              <td className="py-1 px-1 text-right">{st.l2_mm.toFixed(1)}</td>
                              <td className="py-1 px-1 text-right">{st.u_over_c0.toFixed(3)}</td>
                              <td className="py-1 px-1 text-right">{st.mach1.toFixed(2)}</td>
                              <td className="py-1 px-1 text-right">{(st.eta_oi * 100).toFixed(1)}</td>
                              <td className="py-1 px-1 text-right font-semibold">
                                {st.power_kw.toFixed(1)}
                              </td>
                              <td className="py-1 px-1 text-right">{st.P_out_bar.toFixed(3)}</td>
                              <td className="py-1 px-1 text-right">{st.T_out_c.toFixed(1)}</td>
                              <td className="py-1 px-1 text-right">{st.axial_thrust_kn.toFixed(2)}</td>
                              <td className="py-1 px-1 text-right">
                                {st.centrifugal_stress_mpa.toFixed(1)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div className="overflow-x-auto rounded-[3px] border border-border bg-surface">
                    <table className="w-full text-right text-[11px] tabular-nums [&_td]:px-1.5 [&_td]:py-1 [&_th]:p-1.5">
                      <caption className="px-3 py-2 text-left text-xs font-semibold">
                        Sequência do Canal / Palhetamento
                      </caption>
                      <thead className="border-b border-border bg-surface-2">
                        <tr>
                          <th className="text-left">Est.</th>
                          <th className="text-left">Elemento</th>
                          <th className="text-left">Perfil / Pé</th>
                          <th>Dm (mm)</th>
                          <th>Altura (mm)</th>
                          <th title="Fixa: α₁ · Rotativa: β₁sk">Ângulo (°)</th>
                          <th>Corda b (mm)</th>
                          <th>Z (qtd.)</th>
                          <th>σ_raiz (MPa)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {data.stages.map((st) => {
                          const row = stageRows[st.stage_global - 1];
                          return [false, true].map((rotor) => (
                            <tr
                              key={st.stage_global + (rotor ? "-rotor" : "-fixa")}
                              onClick={() => setSelectedStage(st.stage_global)}
                              className={rotor ? "cursor-pointer hover:bg-surface-3" : "cursor-pointer bg-surface-2/60 hover:bg-surface-3"}
                            >
                              <td className="text-left font-semibold">E{st.stage_global}</td>
                              <td className="text-left">{rotor ? "Palheta Rotativa" : row?.role ?? statorLabels.diaphragm}</td>
                              <td className="text-left [overflow-wrap:anywhere]">{(rotor ? row?.rotor : row?.stator) ?? "—"}</td>
                              <td>{oneDecimal(st.d_mean_m * 1000)}</td>
                              <td>{oneDecimal(rotor ? st.l2_mm : st.l1_mm)}</td>
                              <td>{(rotor ? row?.beta : row?.alpha) ?? "—"}</td>
                              <td>{(rotor ? row?.rotorChord : row?.fixedChord) ?? "—"}</td>
                              <td>{(rotor ? row?.blades : row?.nozzles) ?? "—"}</td>
                              <td>{rotor ? oneDecimal(st.centrifugal_stress_mpa) : "—"}</td>
                            </tr>
                          ));
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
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
                <OffDesignChart
                  key={`offdesign-${sessionKey}`}
                  req={req}
                  hasSolverData={Boolean(data)}
                />
                <NozzleGoverningChart
                  key={`nozzle-${sessionKey}`}
                  req={req}
                  projectName={projectName}
                  hasSolverData={Boolean(data)}
                  hpValves={hpValves}
                  defaultValveDpRelFullOpen={hpValveWeightedDpRel}
                />
                <div id="steamsize-valve-hp">
                  <ValveSizingPanel
                    key={`valve-hp-${sessionKey}`}
                    req={req}
                    projectName={projectName}
                    hasSolverData={Boolean(data)}
                    suggestedValveGroup={prelimSuggestedValves?.hp ?? null}
                    onHpValvesChange={setHpValves}
                    onSizingResultChange={(res) =>
                      setHpValveWeightedDpRel(res?.weighted_dp_rel ?? null)
                    }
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
                </div>
                {hasExtraction && firstExt && (
                  <div id="steamsize-valve-bp">
                    <ValveSizingPanel
                      key={`valve-lp-${sessionKey}`}
                      req={req}
                      projectName={projectName}
                      hasSolverData={Boolean(data)}
                      suggestedValveGroup={prelimSuggestedValves?.lp ?? null}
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
                  </div>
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
                setSolvedRequest(baseline.req);
                setStageRows(stageTableRows(baseline.req));
              }}
            />
          )}

          {activeTab === "curtis" && <CurtisPanel />}
        </main>
      </div>

      <CatalogManagerModal
        open={catalogModalOpen}
        mode={catalogMode}
        onClose={() => setCatalogModalOpen(false)}
        catalog={catalog}
        onSaved={refreshCatalog}
      />

      {prelimSummary && (
        <div className="rounded-xs border border-border bg-surface-2 px-3 py-1.5 text-[11px] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span className="font-semibold text-primary">Pré-Projeto:</span>
            <span>
              <strong>{prelimSummary.totalStages}</strong> estágios
            </span>
            <span>
              σ_cf máx ({prelimSummary.criticalStageLabel}):{" "}
              <strong>{prelimSummary.maxEstimatedStressMPa} MPa</strong> /{" "}
              {prelimSummary.stressLimitMPa} MPa
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                prelimSummary.stressStatus === "fail"
                  ? "bg-[#fee2e2] text-[#991b1b] dark:bg-[#EF444426] dark:text-[#f87171]"
                  : prelimSummary.stressStatus === "warning"
                    ? "bg-[#fef3c7] text-[#92400e] dark:bg-[#f59e0b26] dark:text-[#fbbf24]"
                    : "bg-[#def7ec] text-[#03543f] dark:bg-[#22C55E26] dark:text-[#4ade80]"
              }`}
            >
              {prelimSummary.stressStatus === "fail"
                ? "Crítico"
                : prelimSummary.stressStatus === "warning"
                  ? "Atenção"
                  : "OK"}
            </span>
            {prelimSummary.stageCountWarnings?.map(message => (
              <span key={message} className="text-amber-700 dark:text-amber-300">{message}</span>
            ))}
            {prelimSummary.assignedStatorStages != null && (
              <span>
                {prelimSummary.assignedStatorStages
                  ? `Estatores: ${prelimSummary.assignedStatorStages}/${prelimSummary.totalStages}`
                  : "Nenhum perfil de estator disponível no catálogo."}
              </span>
            )}
            {prelimSummary.hpValveCount !== undefined && (
              <span>
                Válvulas AP: <strong>{prelimSummary.hpValveCount}</strong> (ΔP/P₀ ≈{" "}
                {prelimSummary.hpWeightedDpPct}%)
              </span>
            )}
            {prelimSummary.lpValveCount !== undefined && (
              <span>
                Válvulas BP: <strong>{prelimSummary.lpValveCount}</strong> (ΔP/P₀ ≈{" "}
                {prelimSummary.lpWeightedDpPct}%)
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setPrelimSummary(null)}
            className="text-[10px] text-neutral-muted hover:text-foreground underline cursor-pointer"
          >
            Ocultar
          </button>
        </div>
      )}

      {saveFeedback && (
        <div
          className={`rounded-xs border px-3 py-1.5 text-xs flex items-center justify-between ${
            saveFeedback.type === "ok"
              ? "bg-positive-soft border-positive-strong text-positive"
              : "bg-negative-soft border-negative-strong text-negative"
          }`}
        >
          <span>{saveFeedback.msg}</span>
          <button
            type="button"
            onClick={() => setSaveFeedback(null)}
            className="text-[11px] underline cursor-pointer"
          >
            Fechar
          </button>
        </div>
      )}

      {openModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay-background p-4">
          <div className="w-full max-w-3xl rounded-sm border border-border bg-surface shadow-xl text-xs text-foreground overflow-hidden">
            <div className="flex items-center justify-between border-b border-border bg-surface-2 px-4 py-2.5">
              <span className="font-bold uppercase tracking-wider text-primary">
                Abrir Projeto (SteamSizedb.db)
              </span>
              <button
                type="button"
                onClick={() => setOpenModalOpen(false)}
                className="rounded-xs border border-border bg-surface px-2.5 py-1 text-[11px] text-foreground hover:bg-surface-3 cursor-pointer"
              >
                Fechar
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="text-[10px] font-semibold uppercase text-neutral-muted">
                Projetos salvos no banco ({dbProjects.length})
              </div>

              <div className="max-h-72 overflow-y-auto rounded-xs border border-border">
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead className="sticky top-0 bg-surface-2 border-b border-border text-[10px] uppercase text-neutral-muted">
                    <tr>
                      <th className="py-2 px-2.5 font-semibold">Código</th>
                      <th className="py-2 px-2.5 font-semibold">Modelo</th>
                      <th className="py-2 px-2.5 font-semibold">Cliente</th>
                      <th className="py-2 px-2.5 font-semibold">Topologia</th>
                      <th className="py-2 px-2.5 font-semibold whitespace-nowrap">Atualizado</th>
                      <th className="py-2 px-2.5 font-semibold text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {dbProjects.map((p) => {
                      const isSelected = selectedModalProjectId === p.id;
                      const isActive = activeProjectId === p.id;
                      return (
                        <tr
                          key={p.id}
                          onClick={() => setSelectedModalProjectId(p.id)}
                          onDoubleClick={() => handleOpenDbProject(p.id)}
                          className={`cursor-pointer select-none transition-colors ${
                            isSelected
                              ? "bg-primary-soft text-primary font-semibold"
                              : isActive
                                ? "bg-surface-2 text-foreground font-medium hover:bg-surface-3"
                                : "bg-surface hover:bg-surface-3 text-foreground"
                          }`}
                          title="Clique para selecionar · Duplo clique para abrir"
                        >
                          <td className="py-2 px-2.5 font-mono whitespace-nowrap">{p.code}</td>
                          <td className="py-2 px-2.5">{p.model || "—"}</td>
                          <td className="py-2 px-2.5 text-neutral-muted">{p.client || "—"}</td>
                          <td className="py-2 px-2.5 text-neutral-muted">{p.topology || "—"}</td>
                          <td className="py-2 px-2.5 font-mono text-[10px] text-neutral-muted whitespace-nowrap">
                            {p.updatedAt?.slice(0, 16).replace("T", " ")}
                          </td>
                          <td
                            className="py-2 px-2.5 text-right whitespace-nowrap space-x-1.5"
                            onClick={(e) => e.stopPropagation()}
                            onDoubleClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => handleOpenDbProject(p.id)}
                              className="px-2 py-0.5 text-[10px] rounded-xs bg-primary-solid hover:bg-primary-strong text-primary-on font-semibold cursor-pointer"
                            >
                              Abrir
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteProject({ id: p.id, code: p.code })}
                              className="px-2 py-0.5 text-[10px] rounded-xs border border-border bg-surface-2 hover:bg-negative-soft hover:text-negative cursor-pointer"
                              title="Excluir projeto"
                            >
                              Excluir
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {dbProjects.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-[11px] text-neutral-muted">
                          Nenhum projeto salvo no banco.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {pendingDeleteProject && (
                <div className="rounded-xs border border-negative-strong bg-negative-soft px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-negative">
                  <span>
                    Confirmar exclusão definitiva do projeto{" "}
                    <strong className="font-mono">{pendingDeleteProject.code}</strong>?
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPendingDeleteProject(null)}
                      className="px-2.5 py-1 rounded-xs border border-border bg-surface text-foreground hover:bg-surface-3 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const target = pendingDeleteProject;
                        setPendingDeleteProject(null);
                        await handleDeleteDbProject(target.id, target.code);
                      }}
                      className="px-2.5 py-1 rounded-xs bg-negative-solid text-negative-on font-semibold hover:opacity-90 cursor-pointer"
                    >
                      Confirmar Exclusão
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-border flex justify-between items-center">
                <span className="text-[11px] text-neutral-muted">Importar arquivo local:</span>
                <button
                  type="button"
                  onClick={() => {
                    setOpenModalOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-1.5 border border-border bg-surface-2 hover:bg-surface-3 text-foreground font-medium px-3 py-1 rounded-xs text-xs cursor-pointer"
                >
                  <UploadIcon className="w-3.5 h-3.5" /> Abrir arquivo .json
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {prelimModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay-background p-4">
          <div className="w-full max-w-lg rounded-sm border border-border bg-surface shadow-xl text-xs text-foreground overflow-visible">
            <div className="flex items-center justify-between border-b border-border bg-surface-2 px-4 py-2.5 rounded-t-sm">
              <span className="font-bold uppercase tracking-wider text-primary">
                Gerar Pré-Projeto Automático
              </span>
              <button
                type="button"
                onClick={() => setPrelimModalOpen(false)}
                className="rounded-xs border border-border bg-surface px-2.5 py-1 text-[11px] text-foreground hover:bg-surface-3 cursor-pointer"
              >
                Fechar
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <div className="flex items-center text-[10px] font-semibold uppercase text-neutral-muted">
                    <span>Arquitetura</span>
                    <FieldHelp
                      title="Arquitetura da Turbina"
                      description="Define o grau de reação e a relação ótima u/C₀ por estágio: Ação/Rateau (u/C₀ ≈ 0,48), Reação 50% (u/C₀ ≈ 0,70) ou Curtis + Ação (1º estágio regulador u/C₀ ≈ 0,24 seguido de estágios Rateau)."
                    />
                  </div>
                  <select
                    value={prelimArch}
                    onChange={(e) => setPrelimArch(e.target.value as PreliminaryArchitecture)}
                    className="h-8 w-full rounded-xs border border-border bg-surface-2 px-2 text-xs text-foreground"
                  >
                    <option value="action">Ação / Rateau (u/C₀ ≈ 0,48)</option>
                    <option value="reaction">Reação 50% (u/C₀ ≈ 0,70)</option>
                    <option value="curtis_action">Curtis + Ação (1º est. regulador)</option>
                  </select>
                </div>
              </div>

              <details className="rounded-xs border border-border bg-surface-2 p-2.5">
                <summary className="cursor-pointer font-semibold text-[11px] text-foreground">
                  Limites Mecânicos (Tensão Centrífuga)
                </summary>
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center text-[10px] text-neutral-muted">
                      <span>σ_adm máx (MPa)</span>
                      <FieldHelp
                        title="Tensão Admissível Máxima"
                        description="Teto conservador de tensão centrífuga nominal na raiz do aerofólio (MPa). O limite efetivo será o menor valor entre este teto e Rp0,2(T) / FS."
                        example="Padrão: 450 MPa"
                      />
                    </div>
                    <input
                      value={prelimMaxStress}
                      onChange={(e) => setPrelimMaxStress(e.target.value)}
                      className="h-8 w-full rounded-xs border border-border bg-surface px-2 font-mono text-right text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center text-[10px] text-neutral-muted">
                      <span>FS mínimo</span>
                      <FieldHelp
                        title="Fator de Segurança Mínimo"
                        description="Divisor aplicado ao limite de escoamento Rp0,2 do material na temperatura estimada da seção."
                        example="Padrão: 1,5"
                      />
                    </div>
                    <input
                      value={prelimMinFs}
                      onChange={(e) => setPrelimMinFs(e.target.value)}
                      className="h-8 w-full rounded-xs border border-border bg-surface px-2 font-mono text-right text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center text-[10px] text-neutral-muted">
                      <span>Fator afil. k</span>
                      <FieldHelp
                        title="Fator de Afilamento (k)"
                        description="Coeficiente de alívio de massa centrífuga por afilamento da seção da raiz até a ponta (σ_cf = k·ρ·ω²·r_m·l₂)."
                        example="1,0 = seção constante | 0,50–0,75 = afilada"
                        align="right"
                      />
                    </div>
                    <input
                      value={prelimTaperK}
                      onChange={(e) => setPrelimTaperK(e.target.value)}
                      className="h-8 w-full rounded-xs border border-border bg-surface px-2 font-mono text-right text-xs"
                    />
                  </div>
                </div>
                <p className="mt-1.5 text-[10px] text-neutral-muted">
                  k = 1,0 (seção constante) | ~0,50–0,75 (palheta afilada/torcida).
                </p>
              </details>

              <details className="rounded-xs border border-border bg-surface-2 p-2.5">
                <summary className="cursor-pointer font-semibold text-[11px] text-foreground">
                  Válvulas de Controle (AP / BP)
                </summary>
                <div className="mt-2.5 space-y-2">
                  <label className="inline-flex items-center gap-2 text-[11px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prelimIncludeValves}
                      onChange={(e) => setPrelimIncludeValves(e.target.checked)}
                    />
                    Gerar sugestão automática de válvulas
                  </label>
                  {prelimIncludeValves && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center text-[10px] text-neutral-muted">
                          <span>Sede</span>
                          <FieldHelp
                            title="Tipo de Sede"
                            description="Sede Dupla (balanceada, menor força de atuação) ou Sede Simples (menor vazamento em fechamento)."
                          />
                        </div>
                        <select
                          value={prelimValveSeat}
                          onChange={(e) =>
                            setPrelimValveSeat(e.target.value as "double" | "single")
                          }
                          className="h-8 w-full rounded-xs border border-border bg-surface px-1.5 text-xs"
                        >
                          <option value="double">Dupla</option>
                          <option value="single">Simples</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center text-[10px] text-neutral-muted">
                          <span>Qtd. AP</span>
                          <FieldHelp
                            title="Quantidade de Válvulas AP"
                            description="Número de válvulas de controle na admissão. Em 'Auto', usa 3 válvulas para vazões até 25 kg/s e 4 válvulas acima disso."
                          />
                        </div>
                        <select
                          value={prelimValveCountHP}
                          onChange={(e) =>
                            setPrelimValveCountHP(
                              e.target.value as "auto" | "1" | "2" | "3" | "4"
                            )
                          }
                          className="h-8 w-full rounded-xs border border-border bg-surface px-1.5 text-xs"
                        >
                          <option value="auto">Auto</option>
                          <option value="1">1</option>
                          <option value="2">2</option>
                          <option value="3">3</option>
                          <option value="4">4</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center text-[10px] text-neutral-muted">
                          <span>c_alvo (m/s)</span>
                          <FieldHelp
                            title="Velocidade Alvo do Vapor"
                            description="Velocidade de referência na sede da válvula totalmente aberta e no bocal de admissão (evita erosão e ruído excessivo)."
                            example="Padrão: 55 m/s"
                            align="right"
                          />
                        </div>
                        <input
                          value={prelimValveVel}
                          onChange={(e) => setPrelimValveVel(e.target.value)}
                          className="h-8 w-full rounded-xs border border-border bg-surface px-2 font-mono text-right text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center text-[10px] text-neutral-muted">
                          <span>ΔP máx (%)</span>
                          <FieldHelp
                            title="Perda de Carga Máxima"
                            description="Queda de pressão relativa máxima permitida na válvula totalmente aberta (ΔP / P₀)."
                            example="Padrão: 4%"
                            align="right"
                          />
                        </div>
                        <input
                          value={prelimValveMaxDpPct}
                          onChange={(e) => setPrelimValveMaxDpPct(e.target.value)}
                          className="h-8 w-full rounded-xs border border-border bg-surface px-2 font-mono text-right text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </details>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPrelimModalOpen(false)}
                  className="px-3 py-1.5 rounded-xs border border-border bg-surface-2 hover:bg-surface-3 text-foreground cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={prelimRunning}
                  onClick={handleGeneratePreliminary}
                  className="bg-primary-solid hover:bg-primary-strong disabled:opacity-50 text-primary-on font-semibold px-4 py-1.5 rounded-xs cursor-pointer"
                >
                  {prelimRunning ? "Gerando..." : "Gerar e Executar Solver"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {saveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay-background p-4">
          <div className="w-full max-w-md rounded-sm border border-border bg-surface shadow-xl text-xs text-foreground overflow-hidden">
            <div className="flex items-center justify-between border-b border-border bg-surface-2 px-4 py-2.5">
              <span className="font-bold uppercase tracking-wider text-primary">
                Salvar Novo Projeto
              </span>
              <button
                type="button"
                onClick={() => setSaveModalOpen(false)}
                className="rounded-xs border border-border bg-surface px-2.5 py-1 text-[11px] text-foreground hover:bg-surface-3 cursor-pointer"
              >
                Fechar
              </button>
            </div>
            <div className="p-4 space-y-3">
              <label className="block space-y-1">
                <span className="block text-[10px] font-semibold uppercase text-neutral-muted">
                  Código do Projeto *
                </span>
                <input
                  value={saveCode}
                  onChange={(e) => setSaveCode(e.target.value)}
                  placeholder="ex: 1202600300"
                  className="h-8 w-full rounded-xs border border-border bg-surface-2 px-2 text-xs text-foreground placeholder:text-placeholder focus:outline-none focus:border-primary-solid"
                />
              </label>
              <label className="block space-y-1">
                <span className="block text-[10px] font-semibold uppercase text-neutral-muted">
                  Modelo / Descrição
                </span>
                <input
                  value={saveModel}
                  onChange={(e) => setSaveModel(e.target.value)}
                  placeholder="ex: TM 35000A"
                  className="h-8 w-full rounded-xs border border-border bg-surface-2 px-2 text-xs text-foreground placeholder:text-placeholder focus:outline-none focus:border-primary-solid"
                />
              </label>
              <label className="block space-y-1">
                <span className="block text-[10px] font-semibold uppercase text-neutral-muted">
                  Cliente
                </span>
                <input
                  value={saveClient}
                  onChange={(e) => setSaveClient(e.target.value)}
                  placeholder="Opcional"
                  className="h-8 w-full rounded-xs border border-border bg-surface-2 px-2 text-xs text-foreground placeholder:text-placeholder focus:outline-none focus:border-primary-solid"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSaveModalOpen(false)}
                  className="px-3 py-1.5 rounded-xs border border-border bg-surface-2 hover:bg-surface-3 text-foreground cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={savingProject || !saveCode.trim()}
                  onClick={handleCreateDbProject}
                  className="bg-primary-solid hover:bg-primary-strong disabled:opacity-50 text-primary-on font-semibold px-4 py-1.5 rounded-xs cursor-pointer"
                >
                  {savingProject ? "Salvando..." : "Salvar no Banco"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
