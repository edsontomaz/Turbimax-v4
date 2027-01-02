import { useState } from "react";
import type { CatalogMaterial } from "@/lib/turbine/catalogRegistry";
import type { MaterialTempPoint } from "@/lib/turbine/materials";

export function MaterialEditor({ items, onSaved }: { items: CatalogMaterial[]; onSaved: () => Promise<void> }) {
    const [id, setId] = useState(0);
    const [code, setCode] = useState("");
    const [category, setCategory] = useState("blade");
    const [density, setDensity] = useState("");
    const [source, setSource] = useState("typical");
    const [reference, setReference] = useState("");
    const [curve, setCurve] = useState<MaterialTempPoint[]>([]);
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);
    const selected = items.find((m) => m.id === id);
    function load(item?: CatalogMaterial) {
        const p = item?.propertiesByTemp;
        setId(item?.id ?? 0);
        setCode(item?.code ?? "");
        setCategory(item?.category ?? "blade");
        setDensity(String(item?.densityKgM3 ?? ""));
        setSource(String(p?.dataSource ?? "typical"));
        setReference(String(p?.standardRef ?? ""));
        setCurve(Array.isArray(p?.curve) ? p.curve : []);
        setMessage("");
    }
    async function save(remove = false) {
        if (remove && !window.confirm("Excluir o material " + code + "?")) return;
        setBusy(true);
        try {
            const data = {
                code,
                category,
                densityKgM3: Number(density),
                propertiesByTemp: { ...selected?.propertiesByTemp, curve, dataSource: source, standardRef: reference },
            };
            const res = await fetch(id ? "/api/v1/catalog/material/" + id : "/api/v1/catalog", {
                method: remove ? "DELETE" : id ? "PATCH" : "POST",
                headers: { "Content-Type": "application/json" },
                body: remove ? undefined : JSON.stringify(id ? data : { kind: "material", data }),
            });
            if (!res.ok) throw new Error((await res.json()).detail ?? "Erro ao salvar material.");
            await onSaved();
            load();
            setMessage(remove ? "Material excluído." : "Material salvo.");
        } catch (err) {
            setMessage(err instanceof Error ? err.message : "Erro no catálogo.");
        } finally {
            setBusy(false);
        }
    }
    const field = "block w-full rounded-xs border border-border bg-surface-2 p-1";
    const columns = ["tempC", "yieldMPa", "ultimateMPa", "youngModulusMPa"] as const;
    return (
        <div className="space-y-3">
            <select
                className={field}
                value={id}
                onChange={(e) => load(items.find((m) => m.id === Number(e.target.value)))}
            >
                <option value={0}>Novo material</option>
                {items.map((m) => (
                    <option key={m.id} value={m.id}>
                        {m.code}
                    </option>
                ))}
            </select>
            <div className="grid grid-cols-3 gap-2">
                <label>
                    Código
                    <input className={field} disabled={!!id} value={code} onChange={(e) => setCode(e.target.value)} />
                </label>
                <label>
                    Aplicação
                    <select
                        className={field}
                        disabled={!!id}
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                    >
                        <option value="blade">Palheta</option>
                        <option value="rotor">Rotor</option>
                    </select>
                </label>
                <label>
                    Densidade (kg/m³)
                    <input
                        className={field}
                        type="number"
                        value={density}
                        onChange={(e) => setDensity(e.target.value)}
                    />
                </label>
                <label>
                    Origem
                    <select className={field} value={source} onChange={(e) => setSource(e.target.value)}>
                        <option value="typical">Típica</option>
                        <option value="standard">Norma</option>
                        <option value="certificate">Certificado</option>
                    </select>
                </label>
                <label className="col-span-2">
                    Referência
                    <input className={field} value={reference} onChange={(e) => setReference(e.target.value)} />
                </label>
            </div>
            <table className="w-full">
                <thead>
                    <tr>
                        {["T (°C)", "Escoamento (MPa)", "Resistência (MPa)", "E (MPa)", ""].map((h) => (
                            <th key={h}>{h}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {curve.map((point, i) => (
                        <tr key={i}>
                            {columns.map((key) => (
                                <td key={key}>
                                    <input
                                        type="number"
                                        step="any"
                                        className={field}
                                        aria-label={key}
                                        value={point[key] ?? ""}
                                        onChange={(e) =>
                                            setCurve(
                                                curve.map((p, j) =>
                                                    i === j ? { ...p, [key]: e.target.valueAsNumber } : p,
                                                ),
                                            )
                                        }
                                    />
                                </td>
                            ))}
                            <td>
                                <button onClick={() => setCurve(curve.filter((_, j) => i !== j))}>Remover</button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <button
                className="text-primary"
                onClick={() =>
                    setCurve([
                        ...curve,
                        { tempC: (curve.at(-1)?.tempC ?? -30) + 50, yieldMPa: 0, ultimateMPa: 0, youngModulusMPa: 0 },
                    ])
                }
            >
                + Temperatura
            </button>
            <div className="flex items-center justify-end gap-3">
                <span role="status">{message}</span>
                {selected && (
                    <button disabled={busy} onClick={() => void save(true)}>
                        Excluir
                    </button>
                )}
                <button
                    className="rounded-xs bg-primary-solid px-3 py-1 text-white disabled:opacity-50"
                    disabled={busy || !code.trim() || !curve.length || (!!id && !selected)}
                    onClick={() => void save()}
                >
                    Salvar material
                </button>
            </div>
        </div>
    );
}
