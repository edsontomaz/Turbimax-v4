import { computeLifeComparison, computeValveComparison } from "@/lib/turbine/revampSummary";

const num = (v?: number | null, digits = 2) => v == null || !Number.isFinite(v) ? "—" :
  v.toLocaleString("pt-BR", {minimumFractionDigits: digits, maximumFractionDigits: digits});
const status = (v?: string | null) => v === "ok" ? "OK" : v === "warning" ? "Atenção" : v === "fail" ? "Falha" : "—";
const pair = (a: string, b: string) => a === "—" && b === "—" ? "—" : a + " → " + b;
const table = "w-full whitespace-nowrap text-right text-xs tabular-nums [&_td]:px-3 [&_th]:px-3 [&_td]:py-2 [&_th]:py-2 [&_tr]:border-b [&_tr]:border-border";
const alert = "bg-amber-500/10 text-amber-800 dark:text-amber-300";

export function RevampIntegrity({valves, life}: {
  valves: ReturnType<typeof computeValveComparison>;
  life: ReturnType<typeof computeLifeComparison>;
}) {
  return <>
    <section className="rounded-xs border border-border bg-surface">
      <h3 className="p-3 text-sm font-semibold">Válvulas AP e BP · Base → Repotenciado</h3>
      {valves.map(v => (v.deficitAlert || v.pressureAlert) && (
        <p key={v.group} className={alert + " px-3 py-1 text-xs"}>
          {v.group} · {v.deficitAlert && "Déficit de vazão superior a 2%. "}
          {v.pressureAlert && "Aumento de ΔP/P₀ de pelo menos 1 p.p."}
        </p>
      ))}
      <div className="overflow-x-auto">
        <table className={table}>
          <thead><tr>{["Grupo","Hastes","Vazão inst. (t/h)","Vazão proj. (t/h)","Δ (t/h)","Δ (%)","ΔP/P₀ (%)","V máx. (m/s)","Status"].map(h => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{valves.map(({group, before, after, deficitAlert, pressureAlert}) => (
            <tr key={group} className={deficitAlert || pressureAlert ? alert : ""}>
              <th scope="row">{group}</th>
              {(["count","installed","target","delta","deltaPct","dpPct","velocity"] as const).map(key => (
                <td key={key}>{pair(num(before?.[key], key === "count" ? 0 : 2), num(after?.[key], key === "count" ? 0 : 2))}</td>
              ))}
              <td>{pair(before?.status ?? "—", after?.status ?? "—")}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="p-2 text-xs text-neutral">Δ = vazão instalada − vazão de projeto. Tolerância de ±2%. Traço indica dado indisponível.</p>
    </section>
    <section className="rounded-xs border border-border bg-surface">
      <h3 className="p-3 text-sm font-semibold">Vida e integridade · Fluência / Fadiga · Base → Repotenciado</h3>
      <div className="overflow-x-auto">
        <table className={table}>
          <thead><tr>{["Estágio","T ref. (°C)","σ comb. (MPa)","Δσ (%)","Fator de segurança","Vida fluência (h)","P Larson–Miller","Governante","Goodman (1/n)","HCF","Status da tensão"].map(h => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{life.map(({stage,before,after,stressDeltaPct,lifeAlert,statusAlert}) => {
            const mode = (m: typeof before.governingMode) => m === "creep" ? "Fluência" : m === "yield" ? "Escoamento" : "—";
            const hours = (h: number | null) => h == null ? "N/A" : num(h, h < 1 ? 3 : 0);
            return <tr key={stage} className={lifeAlert || statusAlert ? alert : ""}>
              <th scope="row">E{stage}{lifeAlert && " · Vida ↓ ≥20%"}{statusAlert && " · Atenção"}</th>
              <td>{pair(num(before.temp,1), num(after.temp,1))}</td>
              <td>{pair(num(before.stress), num(after.stress))}</td>
              <td>{num(stressDeltaPct)}</td>
              <td>{pair(num(before.safety), num(after.safety))}</td>
              <td>{pair(hours(before.creepLifeHours), hours(after.creepLifeHours))}</td>
              <td>{pair(num(before.larsonMillerP,0), num(after.larsonMillerP,0))}</td>
              <td>{pair(mode(before.governingMode), mode(after.governingMode))}</td>
              <td>{pair(num(before.goodmanRatio,3), num(after.goodmanRatio,3))}</td>
              <td>{pair(status(before.hcfStatus),status(after.hcfStatus))}</td>
              <td>{pair(status(before.stressStatus),status(after.stressStatus))}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      <p className="p-2 text-xs text-neutral">Vida N/A abaixo de 350 °C ou sem estimativa. Destaque para queda de vida ≥20% ou piora da tensão ou da fadiga.</p>
    </section>
  </>;
}
