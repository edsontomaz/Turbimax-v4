"use client";

import type {
  FullTurbineRequest,
  FullTurbineResponse,
  RevampBaseline,
  StageSummaryOut,
} from "@/types/turbine";
import { exportRevampCsv, type RevampExportRow } from "@/utils/exportProject";

import {
  AlertIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  DownloadIcon,
  LockIcon,
  PrinterIcon,
  RotateCcwIcon,
  XCircleIcon,
} from "./Icons";

interface Props {
  baseline: RevampBaseline | null;
  currentReq: FullTurbineRequest;
  currentData: FullTurbineResponse | null;
  onFreezeBaseline: () => void;
  onClearBaseline: () => void;
  onRestoreBaseline: () => void;
}

function formatDelta(val: number, decimals = 2, unit = "") {
  const sign = val > 0 ? "+" : "";
  return `${sign}${val.toFixed(decimals)}${unit ? ` ${unit}` : ""}`;
}

function formatDeltaPct(base?: number, revamp?: number): string {
  if (!base || !revamp) return "—";
  const pct = ((revamp - base) / base) * 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}%`;
}

function BladeStressComparisonTable({
  nominalStages,
  revampStages,
}: {
  nominalStages: StageSummaryOut[];
  revampStages: StageSummaryOut[];
}) {
  const rows = nominalStages
    .map((nom, idx) => ({
      stageNumber: nom.stage_global,
      nom: nom.bladeStress,
      rev: revampStages[idx]?.bladeStress,
    }))
    .filter((r) => r.nom?.usedCatalog || r.rev?.usedCatalog);

  if (rows.length === 0) return null;

  return (
    <div className="border border-gray-300 dark:border-[#303842] bg-white dark:bg-[#1c2127] rounded-[3px] overflow-hidden">
      <div className="px-3 py-1.5 border-b border-gray-300 dark:border-[#303842] bg-[#f4f6f8] dark:bg-[#222830] text-[11px] font-bold uppercase tracking-wider">
        Comparação de Tensões na Raiz (Catálogo Série A / HG-20)
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-[11px] tabular-nums border-collapse">
          <thead className="bg-[#f8f9fa] dark:bg-[#222830] text-gray-600 dark:text-gray-300 border-b border-gray-300 dark:border-[#303842]">
            <tr>
              <th className="py-1.5 px-3 text-left font-sans font-semibold">Est.</th>
              <th className="py-1.5 px-3 text-left font-sans font-semibold">Perfil / Pé</th>
              <th className="py-1.5 px-3 text-right font-semibold">σ raiz Nom. (MPa)</th>
              <th className="py-1.5 px-3 text-right font-semibold">σ raiz Rev. (MPa)</th>
              <th className="py-1.5 px-3 text-right font-semibold">Δ%</th>
              <th className="py-1.5 px-3 text-right font-semibold">σ HG-20 Nom. (MPa)</th>
              <th className="py-1.5 px-3 text-right font-semibold">σ HG-20 Rev. (MPa)</th>
              <th className="py-1.5 px-3 text-right font-semibold">Δ%</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-[#303842]">
            {rows.map(({ stageNumber, nom, rev }) => {
              const label = rev?.airfoilCode
                ? `${rev.airfoilCode} / ${rev.fixationCode}`
                : `${nom?.airfoilCode} / ${nom?.fixationCode}`;

              return (
                <tr key={stageNumber}>
                  <td className="py-1.5 px-3 font-semibold">E{stageNumber}</td>
                  <td className="py-1.5 px-3 font-sans">{label}</td>
                  <td className="py-1.5 px-3 text-right">
                    {nom?.airfoilRootStressMPa?.toFixed(1) ?? "—"}
                  </td>
                  <td className="py-1.5 px-3 text-right">
                    {rev?.airfoilRootStressMPa?.toFixed(1) ?? "—"}
                  </td>
                  <td className="py-1.5 px-3 text-right">
                    {formatDeltaPct(nom?.airfoilRootStressMPa, rev?.airfoilRootStressMPa)}
                  </td>
                  <td className="py-1.5 px-3 text-right">
                    {nom?.neckStressMPa?.toFixed(1) ?? "—"}
                  </td>
                  <td className="py-1.5 px-3 text-right">
                    {rev?.neckStressMPa?.toFixed(1) ?? "—"}
                  </td>
                  <td className="py-1.5 px-3 text-right">
                    {formatDeltaPct(nom?.neckStressMPa, rev?.neckStressMPa)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function RevampComparator({
  baseline,
  currentReq,
  currentData,
  onFreezeBaseline,
  onClearBaseline,
  onRestoreBaseline,
}: Props) {
  if (!baseline) {
    return (
      <div className="border border-gray-300 dark:border-[#303842] bg-white dark:bg-[#1c2127] rounded-[3px] p-6 text-center space-y-3">
        <LockIcon className="w-7 h-7 mx-auto opacity-50" />
        <div className="space-y-1">
          <h3 className="text-xs font-bold uppercase tracking-wider">
            Comparador Nominal vs. Repotenciamento (Revamping)
          </h3>
          <p className="text-xs opacity-75 max-w-md mx-auto">
            Execute o solver no cenário atual e clique em <strong>Congelar Caso Base</strong>.
            Depois altere pressão, temperatura, vazão ou geometria no painel esquerdo e rode o
            solver novamente para comparar os deltas e limites mecânicos.
          </p>
        </div>
        <button
          onClick={onFreezeBaseline}
          disabled={!currentData}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#0f4c81] hover:bg-[#145e9e] disabled:opacity-40 text-white rounded-[3px] cursor-pointer"
        >
          <LockIcon className="w-3.5 h-3.5" /> Congelar Caso Base Atual
        </button>
      </div>
    );
  }

  if (!currentData) {
    return (
      <div className="border border-gray-300 dark:border-[#303842] bg-white dark:bg-[#1c2127] rounded-[3px] p-4 text-xs">
        Caso base congelado ({baseline.label}). Clique em <strong>Executar Solver</strong> para
        comparar.
      </div>
    );
  }

  const base = baseline.data;
  const baseReq = baseline.req;

  const baseBornesMw = base.power_train
    ? base.power_train.guaranteed_terminals_kw / 1000
    : base.total_power_mw;
  const curBornesMw = currentData.power_train
    ? currentData.power_train.guaranteed_terminals_kw / 1000
    : currentData.total_power_mw;

  const curCouplingKw = currentData.power_train
    ? currentData.power_train.coupling_power_kw
    : currentData.total_power_mw * 1000;

  const baseResidualKn =
    base.piston_relief_kn && base.piston_relief_kn > 0
      ? (base.residual_axial_thrust_kn ?? base.total_axial_thrust_kn)
      : base.total_axial_thrust_kn;
  const curResidualKn =
    currentData.piston_relief_kn && currentData.piston_relief_kn > 0
      ? (currentData.residual_axial_thrust_kn ?? currentData.total_axial_thrust_kn)
      : currentData.total_axial_thrust_kn;

  const rows = [
    {
      label: "Potência Interna 1D",
      base: base.total_power_mw,
      cur: currentData.total_power_mw,
      unit: "MW",
      dec: 2,
      higherIsBetter: true,
    },
    {
      label: base.power_train ? "Potência Bornes / Garantia" : "Potência Acoplamento (est.)",
      base: baseBornesMw,
      cur: curBornesMw,
      unit: "MW",
      dec: 2,
      higherIsBetter: true,
    },
    {
      label: "Temperatura de Exaustão",
      base: base.exhaust_T_c,
      cur: currentData.exhaust_T_c,
      unit: "°C",
      dec: 1,
      higherIsBetter: false,
    },
    {
      label: "Empuxo Axial Bruto (Palhetas)",
      base: base.total_axial_thrust_kn,
      cur: currentData.total_axial_thrust_kn,
      unit: "kN",
      dec: 1,
      higherIsBetter: false,
    },
    {
      label: "Empuxo Residual (Mancal Escora)",
      base: baseResidualKn,
      cur: curResidualKn,
      unit: "kN",
      dec: 1,
      higherIsBetter: false,
    },
    {
      label: "Tensão Centrífuga Máx. (Raiz)",
      base: base.max_centrifugal_stress_mpa,
      cur: currentData.max_centrifugal_stress_mpa,
      unit: "MPa",
      dec: 1,
      higherIsBetter: false,
    },
    {
      label: "Vazão de Admissão",
      base: baseReq.m_dot_in_kg_s * 3.6,
      cur: currentReq.m_dot_in_kg_s * 3.6,
      unit: "t/h",
      dec: 2,
      higherIsBetter: false,
    },
    {
      label: "Pressão de Admissão",
      base: baseReq.P_in_pa / 1e5,
      cur: currentReq.P_in_pa / 1e5,
      unit: "bar",
      dec: 2,
      higherIsBetter: false,
    },
  ];

  const exportRows: RevampExportRow[] = rows.map((r) => {
    const diff = r.cur - r.base;
    const pct = Math.abs(r.base) > 1e-9 ? (diff / r.base) * 100 : 0;
    const status =
      Math.abs(diff) < 1e-6
        ? "Igual"
        : r.higherIsBetter
          ? diff > 0
            ? "Ganho"
            : "Queda"
          : diff > 0
            ? "Aumento"
            : "Redução";
    return {
      metric: r.label,
      unit: r.unit,
      baseline: r.base.toFixed(r.dec),
      current: r.cur.toFixed(r.dec),
      deltaAbs: formatDelta(diff, r.dec),
      deltaPct: formatDelta(pct, 2, "%"),
      status,
    };
  });

  const shaftLimitKw = currentReq.power_train?.shaft_limit_kw ?? null;
  const checks = [
    {
      name: "Tensão Centrífuga na Raiz (≤ 450 MPa)",
      status: currentData.max_centrifugal_stress_mpa <= 450 ? "ok" : "fail",
      detail: `${currentData.max_centrifugal_stress_mpa.toFixed(1)} MPa`,
    },
    {
      name: "Título Final (x ≥ 0,880)",
      status:
        currentData.exhaust_x === null || currentData.exhaust_x >= 0.88
          ? "ok"
          : currentData.exhaust_x >= 0.85
            ? "warn"
            : "fail",
      detail:
        currentData.exhaust_x !== null ? currentData.exhaust_x.toFixed(4) : "Superaquecido",
    },
    {
      name: "Limite Mecânico do Eixo",
      status: shaftLimitKw === null ? "warn" : curCouplingKw <= shaftLimitKw ? "ok" : "fail",
      detail:
        shaftLimitKw === null
          ? "Não informado no projeto"
          : `${(curCouplingKw / 1000).toFixed(2)} / ${(shaftLimitKw / 1000).toFixed(2)} MW`,
    },
    {
      name: "Geometria dos Estágios (l₂/Dm < 1,0)",
      status: currentData.alerts.some((a) => a.includes("l2/Dm") && a.includes("CRÍTICO"))
        ? "fail"
        : currentData.alerts.some((a) => a.includes("l2/Dm"))
          ? "warn"
          : "ok",
      detail: `${currentData.alerts.length} alerta(s) totais`,
    },
  ];

  return (
    <div className="space-y-3">
      <div className="border border-gray-300 dark:border-[#303842] bg-white dark:bg-[#1c2127] rounded-[3px] overflow-hidden">
        <div className="px-3 py-2 border-b border-gray-300 dark:border-[#303842] bg-[#f4f6f8] dark:bg-[#222830] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px]">
            <LockIcon className="w-3.5 h-3.5 text-[#0f4c81] dark:text-blue-400" />
            <span className="font-bold uppercase tracking-wider">
              Caso Base: {baseline.label}
            </span>
            <span className="opacity-65 tabular-nums">({baseline.capturedAt})</span>
            <ArrowRightIcon className="w-3.5 h-3.5 opacity-60" />
            <span className="font-semibold">Cenário Atual</span>
          </div>
          <div className="flex items-center gap-1.5 print:hidden">
            <button
              onClick={() => exportRevampCsv(baseline.label || "turbimax", exportRows)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] border border-gray-400/50 rounded-[3px] hover:bg-gray-500/10 cursor-pointer"
            >
              <DownloadIcon className="w-3 h-3" /> CSV
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] border border-gray-400/50 rounded-[3px] hover:bg-gray-500/10 cursor-pointer"
            >
              <PrinterIcon className="w-3 h-3" /> PDF
            </button>
            <button
              onClick={onFreezeBaseline}
              className="px-2.5 py-1 text-[11px] border border-gray-400/50 rounded-[3px] hover:bg-gray-500/10 cursor-pointer"
            >
              Atualizar Base
            </button>
            <button
              onClick={onRestoreBaseline}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] border border-gray-400/50 rounded-[3px] hover:bg-gray-500/10 cursor-pointer"
            >
              <RotateCcwIcon className="w-3 h-3" /> Restaurar Base
            </button>
            <button
              onClick={onClearBaseline}
              className="px-2.5 py-1 text-[11px] text-red-700 dark:text-red-400 border border-red-300 dark:border-red-800 rounded-[3px] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
            >
              Limpar
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[11px] tabular-nums border-collapse">
            <thead className="bg-[#f8f9fa] dark:bg-[#222830] text-gray-600 dark:text-gray-300 border-b border-gray-300 dark:border-[#303842]">
              <tr>
                <th className="py-1.5 px-3 text-left font-sans font-semibold">Parâmetro</th>
                <th className="py-1.5 px-3 text-right font-semibold">Nominal (Base)</th>
                <th className="py-1.5 px-3 text-right font-semibold">Repotenciamento</th>
                <th className="py-1.5 px-3 text-right font-semibold">Δ Absoluto</th>
                <th className="py-1.5 px-3 text-right font-semibold">Δ Relativo (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-[#303842]">
              {rows.map((r) => {
                const diff = r.cur - r.base;
                const pct = Math.abs(r.base) > 1e-9 ? (diff / r.base) * 100 : 0;
                const colorCls =
                  Math.abs(diff) < 1e-6
                    ? "opacity-60"
                    : r.higherIsBetter
                      ? diff > 0
                        ? "text-emerald-700 dark:text-emerald-400 font-semibold"
                        : "text-red-700 dark:text-red-400 font-semibold"
                      : diff > 0
                        ? "text-amber-700 dark:text-amber-400 font-semibold"
                        : "text-emerald-700 dark:text-emerald-400 font-semibold";
                return (
                  <tr key={r.label}>
                    <td className="py-1.5 px-3 font-sans">{r.label}</td>
                    <td className="py-1.5 px-3 text-right">
                      {r.base.toFixed(r.dec)} {r.unit}
                    </td>
                    <td className="py-1.5 px-3 text-right font-semibold">
                      {r.cur.toFixed(r.dec)} {r.unit}
                    </td>
                    <td className={`py-1.5 px-3 text-right ${colorCls}`}>
                      {formatDelta(diff, r.dec, r.unit)}
                    </td>
                    <td className={`py-1.5 px-3 text-right ${colorCls}`}>
                      {formatDelta(pct, 2, "%")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="border border-gray-300 dark:border-[#303842] bg-white dark:bg-[#1c2127] rounded-[3px] overflow-hidden">
        <div className="px-3 py-1.5 border-b border-gray-300 dark:border-[#303842] bg-[#f4f6f8] dark:bg-[#222830] text-[11px] font-bold uppercase tracking-wider">
          Semáforo de Limites — Cenário Atual
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-gray-200 dark:divide-[#303842]">
          {checks.map((ck) => {
            const Icon =
              ck.status === "ok"
                ? CheckCircleIcon
                : ck.status === "warn"
                  ? AlertIcon
                  : XCircleIcon;
            const cls =
              ck.status === "ok"
                ? "text-emerald-700 dark:text-emerald-400"
                : ck.status === "warn"
                  ? "text-amber-700 dark:text-amber-400"
                  : "text-red-700 dark:text-red-400";
            return (
              <div key={ck.name} className="p-3 space-y-1">
                <div className={`flex items-center gap-1.5 text-[11px] font-semibold ${cls}`}>
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{ck.name}</span>
                </div>
                <div className="text-xs tabular-nums opacity-85">{ck.detail}</div>
              </div>
            );
          })}
        </div>
      </div>

      <BladeStressComparisonTable
        nominalStages={base.stages}
        revampStages={currentData.stages}
      />
    </div>
  );
}
