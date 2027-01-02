import type { FullTurbineRequest, HpValveInput } from "@/types/turbine";
import { injectorAdmission } from "./injector";

const validCount = (n?: number | null): n is number => n != null && Number.isSafeInteger(n) && n > 0;

// Largest remainders, reserving a minimum of one nozzle for very small flows.
function distribute(total: number, flows: number[]) {
    if (!validCount(total) || total < flows.length)
        throw new Error("Informe Boc. em todas as hastes ou um Z1 suficiente para as válvulas ativas.");
    const counts = flows.map(() => 0);
    let remaining = total;
    let pending = flows.map((_, i) => i);
    while (pending.length) {
        const sum = pending.reduce((a, i) => a + flows[i], 0);
        const shares = pending.map((i) => ({ i, value: remaining * (flows[i] / sum) }));
        const small = shares.filter((x) => x.value < 1);
        if (small.length) {
            for (const x of small) counts[x.i] = 1;
            remaining -= small.length;
            pending = pending.filter((i) => !counts[i]);
            continue;
        }
        for (const x of shares) {
            counts[x.i] = Math.floor(x.value);
            remaining -= counts[x.i];
        }
        shares.sort((a, b) => b.value - counts[b.i] - (a.value - counts[a.i]));
        for (const x of shares.slice(0, remaining)) counts[x.i]++;
        break;
    }
    return counts;
}

export function syncHpAdmission(req: FullTurbineRequest, valves: readonly HpValveInput[]) {
    const [first, ...rest] = req.sections_geometry;
    if (!first?.d_mean_m.length) throw new Error("Defina a geometria de E1 antes de sincronizar.");
    if (valves.some((v) => !Number.isFinite(v.max_flow_kg_s) || v.max_flow_kg_s < 0))
        throw new Error("Revise as vazões AP.");
    const active = valves
        .map((v, i) => ({ ...v, name: v.name.trim() || "V" + (i + 1), index: i }))
        .filter((v) => v.max_flow_kg_s > 0);
    if (!active.length || new Set(active.map((v) => v.name)).size !== active.length)
        throw new Error("Informe vazão positiva e nomes distintos para as válvulas ativas.");
    const previous = req.injector_segments ?? [];
    const cascade = [...(first.cascade ?? [])];
    const z = cascade[0]?.blade_count_nozzle;
    const fallback = active.some((v) => v.n_nozzles == null);
    const counts = fallback
        ? distribute(
              validCount(z) ? z : previous.reduce((sum, s) => sum + s.nozzle_count, 0),
              active.map((v) => v.max_flow_kg_s),
          )
        : active.map((v) => v.n_nozzles!);
    const z1 = counts.reduce((sum, n) => sum + n, 0);
    if (!validCount(z1) || !counts.every(validCount)) throw new Error("Use números inteiros positivos em Boc.");
    const segments = active.map((v, i) => {
        const position = previous.length === valves.length ? v.index :
            /^V[1-9]\d*$/.test(v.name) ? Number(v.name.slice(1)) - 1 : -1;
        const old =
            previous.find((s) => s.valve_label === v.name) ??
            (!previous[position]?.valve_label ? previous[position] : undefined);
        return { ...old, valve_label: v.name, nozzle_count: counts[i] };
    });
    let e = req.e_partial_first_stage;
    if (!(e > 0 && e <= 1)) throw new Error("Informe a parcialidade de E1 maior que 0 e menor ou igual a 1.");
    // Without complete pitch data e is the manual reference, not the net arc after dividers.
    if (first.diameter_mode !== "collar") {
        const admission = injectorAdmission(segments, first.d_mean_m[0], e);
        if (segments.every((s) => s.pitch_mm != null)) e = admission.e;
    }
    const changed =
        z !== z1 ||
        cascade[0]?.stator_role !== "injector_segment" ||
        Math.abs(e - req.e_partial_first_stage) > 1e-10 ||
        previous.length !== segments.length ||
        segments.some(
            (s, i) => s.valve_label !== previous[i]?.valve_label || s.nozzle_count !== previous[i]?.nozzle_count,
        );
    cascade[0] = { ...cascade[0], blade_count_nozzle: z1, stator_role: "injector_segment" };
    const request: FullTurbineRequest = {
        ...req,
        injector_segments: segments,
        e_partial_first_stage: e,
        sections_geometry: [{ ...first, cascade }, ...rest],
    };
    return { request, changed, counts, z1, fallback };
}
