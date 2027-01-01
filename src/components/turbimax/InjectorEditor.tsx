import { evaluateInjectorRingPreliminary, injectorAdmission } from "@/lib/turbine/injector";
import { MATERIALS, type MaterialId } from "@/lib/turbine/materials";
import type { FullTurbineRequest, InjectorSegment } from "@/types/turbine";
import { NumericField } from "./NumericField";

export function InjectorEditor({ req, onChange, solvedDiameter }: {
  req: FullTurbineRequest;
  onChange: (req: FullTurbineRequest) => void;
  solvedDiameter?: number;
}) {
  const segments = req.injector_segments ?? [];
  const ring = req.injector_ring;
  const section = req.sections_geometry[0];
  const dm = section?.diameter_mode === "collar" ? solvedDiameter : section?.d_mean_m[0];
  function update(list: InjectorSegment[]) {
    onChange({ ...req, injector_segments: list.length ? list : undefined });
  }
  function patch(index: number, values: Partial<InjectorSegment>) {
    update(segments.map((s, j) => j === index ? { ...s, ...values } : s));
  }
  let summary, admission, error;
  try {
    if (dm && segments.length) admission = injectorAdmission(segments, dm, req.e_partial_first_stage);
    if (ring?.wall_mm && ring.radial_height_mm && dm && req.P_chamber_pa) {
      summary = evaluateInjectorRingPreliminary(ring, dm, req.P_in_pa, req.P_chamber_pa, req.T_in_k - 273.15);
    }
  } catch (e) {
    error = (e as Error).message;
  }
  const field = "min-w-0 w-full rounded border border-border bg-surface-2 p-1";
  return (
    <details className="my-1 rounded border border-border p-2 text-[11px] text-neutral">
      <summary className="cursor-pointer">Anel injetor · 1º estágio</summary>
      <p className="my-2 text-neutral-muted">Um setor por válvula, na ordem de abertura ou pelo nome. Desconte cada divisória uma vez. Sem passo, usa a parcialidade de referência.</p>
      {segments.map((s, i) => (
        <div key={i} className="mb-2 grid grid-cols-2 gap-1 border-b border-border pb-1">
          <label>Válvula<input className={field} placeholder={String(i + 1)} value={s.valve_label ?? ""}
            onChange={e => patch(i, { valve_label: e.target.value || undefined })} /></label>
          <label>Bocais<input className={field} type="number" min="1" value={s.nozzle_count || ""}
            onChange={e => patch(i, { nozzle_count: Number(e.target.value) })} /></label>
          <label>Passo (mm)<input className={field} type="number" min="0" step="any" value={s.pitch_mm ?? ""}
            onChange={e => patch(i, { pitch_mm: e.target.value ? Number(e.target.value) : undefined })} /></label>
          <label>Divisória (mm)<input className={field} type="number" min="0" step="any" value={s.divider_width_mm ?? ""}
            onChange={e => patch(i, { divider_width_mm: Number(e.target.value) })} /></label>
          <button type="button" onClick={() => update(segments.filter((_, j) => i !== j))}>Remover setor</button>
        </div>
      ))}
      <button className="text-primary" type="button" onClick={() => update([...segments, { nozzle_count: 1 }])}>+ Segmento</button>
      {admission && <p>Arco {admission.activeArcMm.toFixed(1)} mm · e efetivo {admission.e.toFixed(4)}</p>}
      <label className="my-2 flex items-center gap-2">
        <input type="checkbox" checked={!!ring} onChange={e => onChange({ ...req, injector_ring: e.target.checked
          ? { wall_mm: 0, radial_height_mm: 0, material_id: req.blade_material_id ?? "X20CrMo13" } : undefined })} />
        Verificar corpo do anel
      </label>
      {ring && <>
        <NumericField label="Parede" unit="mm" min={0} value={ring.wall_mm}
          onChange={wall_mm => onChange({ ...req, injector_ring: { ...ring, wall_mm } })} />
        <NumericField label="Altura radial" unit="mm" min={0} value={ring.radial_height_mm}
          onChange={radial_height_mm => onChange({ ...req, injector_ring: { ...ring, radial_height_mm } })} />
        <NumericField label="Pressão da câmara" unit="bar" step={0.01} min={0} value={(req.P_chamber_pa ?? 0) / 1e5}
          onChange={v => onChange({ ...req, P_chamber_pa: v ? v * 1e5 : undefined })} />
        <label>Material do anel<select className={field} value={ring.material_id}
          onChange={e => onChange({ ...req, injector_ring: { ...ring, material_id: e.target.value as MaterialId } })}>
          {Object.keys(MATERIALS).map(id => <option key={id}>{id}</option>)}
        </select></label>
        {summary && <p className="mt-2">Membrana preliminar ({MATERIALS[ring.material_id].dataSource}) · {summary.status.toUpperCase()} · ΔP {(summary.deltaPa / 1e5).toFixed(2)} bar · F {(summary.axialN / 1000).toFixed(1)} kN · σ {summary.stressMPa.toFixed(1)} MPa · admissível {summary.allowableMPa.toFixed(1)} MPa</p>}
      </>}
      {error && <p role="alert" className="text-red-500">{error}</p>}
    </details>
  );
}
