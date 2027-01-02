import type { FullTurbineRequest, StageProfileRef } from "@/types/turbine";
import type { CatalogSnapshot } from "./catalogRegistry";

export function comboLabel(ref: StageProfileRef) {
    if (ref.type === "CUSTOM_COMBO") return ref.label;
    if ("fixationHG" in ref && ref.fixationHG) return ref.type + " / HG-" + ref.fixationHG;
    if ("fixationTB25" in ref && ref.fixationTB25) return "32A115 / TB-25";
    if ("fixationTB32" in ref) return "36A115 / TB-32";
    if ("fixationTB40" in ref) return "50A127 / TB-40";
    return null;
}

export function reconcileCatalog(req: FullTurbineRequest, before: CatalogSnapshot | null, next: CatalogSnapshot) {
    const warnings = new Set<string>();
    let affected = false;
    function inspect<T>(old: T | undefined, current: T | undefined, label: string) {
        if (before && JSON.stringify(old) !== JSON.stringify(current)) affected = true;
        if (!current) warnings.add(label);
    }
    for (const id of [req.blade_material_id ?? "X20CrMo13", req.shaft_material_id ?? "28CrMoNiV4-9"]) {
        inspect(
            before?.materials.find((m) => m.code === id),
            next.materials.find((m) => m.code === id),
            id,
        );
    }
    let stage = 0;
    const sections_geometry = req.sections_geometry.map((sec) => {
        const refs = sec.profile_ref?.slice();
        const widths = sec.root_axial_width_mm?.slice();
        const cascade = sec.cascade?.slice() ?? [];
        sec.d_mean_m.forEach((_, i) => {
            stage++;
            const ref = refs?.[i];
            const current = cascade[i];
            const stator = current?.stator_profile_code;
            if (stator) {
                const old = before?.airfoils.find((a) => a.code === stator);
                const updated = next.airfoils.find((a) => (old ? a.id === old.id : a.code === stator));
                inspect(old, updated, "E" + stage + " · " + stator);
                if (
                    updated &&
                    (updated.code !== stator ||
                        old?.axialChordMm !== updated.axialChordMm ||
                        old?.trailingEdgeMm !== updated.trailingEdgeMm)
                ) {
                    cascade[i] = {
                        ...current,
                        stator_profile_code: updated.code,
                        stator_chord_axial_mm: updated.axialChordMm ?? undefined,
                        trailing_edge_mm: updated.trailingEdgeMm ?? undefined,
                    };
                }
            }
            if (!ref || !refs) return;
            const label = comboLabel(ref);
            if (!label) return;
            const old = before?.combos.find((c) => c.label === label);
            const combo =
                next.combos.find((c) => (old ? c.id === old.id : c.label === label)) ??
                (ref.type === "CUSTOM_COMBO" && !old
                    ? next.combos.find((c) => c.airfoilCode === ref.airfoilCode && c.rootCode === ref.rootCode)
                    : undefined);
            inspect(old, combo, "E" + stage + " · " + label);
            if (!combo) return;
            const af = next.airfoils.find((a) => a.id === combo.airfoilId);
            const rt = next.roots.find((r) => r.id === combo.rootId);
            const oldAf = before?.airfoils.find((a) => a.id === old?.airfoilId);
            const oldRt = before?.roots.find((r) => r.id === old?.rootId);
            inspect(oldAf, af, "E" + stage + " · perfil");
            inspect(oldRt, rt, "E" + stage + " · pé");
            if (!af || !rt) return;
            if (
                ref.type === "CUSTOM_COMBO" ||
                combo.label !== label ||
                (old && (old.airfoilId !== af.id || old.rootId !== rt.id))
            ) {
                refs[i] = {
                    type: "CUSTOM_COMBO",
                    label: combo.label,
                    airfoilCode: af.code,
                    rootCode: rt.code,
                    defaultRootAxialWidthMm: combo.defaultRootAxialWidthMm ?? rt.topWidthMm,
                };
            }
            if (
                widths &&
                widths[i] === old?.defaultRootAxialWidthMm &&
                old &&
                old.defaultRootAxialWidthMm !== combo.defaultRootAxialWidthMm
            )
                widths[i] = combo.defaultRootAxialWidthMm;
            if (af.axialChordMm !== oldAf?.axialChordMm && (af.axialChordMm != null || oldAf?.axialChordMm != null))
                cascade[i] = { ...cascade[i], chord_axial_mm: af.axialChordMm ?? null };
        });
        return {
            ...sec,
            ...(refs && { profile_ref: refs }),
            ...(widths && { root_axial_width_mm: widths }),
            ...(cascade.length && { cascade }),
        };
    });
    if (JSON.stringify(req.sections_geometry) !== JSON.stringify(sections_geometry)) affected = true;
    return { request: affected ? { ...req, sections_geometry } : req, warnings: [...warnings] };
}
