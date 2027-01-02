import { flowBalance } from "@/lib/turbine/revampSummary";

type FlowRow = { flow_t_h: number };

export function hpFlowBalance(rows: readonly FlowRow[], targetTotalFlowTH?: number) {
  const balance = flowBalance(rows, targetTotalFlowTH);
  return balance?.outsideTolerance ? balance : null;
}

// Distribui os centesimos restantes sem acumular erro de arredondamento.
export function resizeHpValves<T extends FlowRow>(rows: readonly T[], targetTH: number): T[] {
  const cents = Math.round(targetTH * 100);
  const base = Math.floor(cents / rows.length);
  return rows.map((row, i) => ({
    ...row, flow_t_h: (base + (i < cents % rows.length ? 1 : 0)) / 100,
  }));
}

const flow = new Intl.NumberFormat("pt-BR", {minimumFractionDigits: 2, maximumFractionDigits: 2});
const pct = new Intl.NumberFormat("pt-BR", {minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: "always"});
const action = "rounded-xs border border-current px-2 py-1 font-semibold cursor-pointer hover:underline";

interface Props {
  stageType?: "HP" | "LP";
  rows: readonly FlowRow[];
  targetTH?: number;
  onResize: (targetTH: number) => void;
  onAdd: (missingTH: number) => void;
}

export function HpFlowNotice({stageType = "HP", rows, targetTH, onResize, onAdd}: Props) {
  const balance = hpFlowBalance(rows, targetTH);
  if (!balance) return null;
  const {sumValveFlowTH, targetTotalFlowTH, deltaFlowTH, deficitPct, missingFlowTH, oversized} = balance;
  const label = stageType === "HP" ? "AP" : "BP";
  const deficit = missingFlowTH > 0;
  return (
    <div role="status" className={`border-t px-3 py-2 text-[11px] space-y-1 ${deficit
      ? "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200"
      : "border-border bg-surface-2 text-foreground"}`}>
      <p className="font-semibold tabular-nums">
        Vazão {label} instalada / projeto: {flow.format(sumValveFlowTH)} / {flow.format(targetTotalFlowTH)} t/h
        {" — "}{deficit ? "déficit" : "excesso"} de {flow.format(Math.abs(deltaFlowTH))} t/h ({pct.format(-deficitPct)}%)
      </p>
      {deficit ? (
        <>
          <p>A vazão configurada é insuficiente para atingir o ponto nominal de potência e rendimento.</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="button" className={action} onClick={() => onResize(targetTotalFlowTH)}>
              Redimensionar restantes
            </button>
            <button type="button" className={action} onClick={() => onAdd(missingFlowTH)}>
              Adicionar haste (+ Válvula)
            </button>
          </div>
        </>
      ) : oversized && (
        <p>Capacidade {label} sobredimensionada. Ajuste as vazões ou revise o número de hastes.</p>
      )}
    </div>
  );
}
