"use client";

import { useEffect, useState } from "react";

const items = [
  ["new", "Novo", "M14 2H5v20h14V7l-5-5v5h5M8 14h8m-4-4v8"],
  ["open", "Abrir", "M3 19V5h7l2 2h8v4M3 19l3-8h16l-3 8Z"],
  ["save", "Salvar", "M4 3h13l4 4v14H3V3h1M8 3v6h8V3M7 21v-8h10v8"],
  ["catalog", "Rotor - Perfil", "M3 20Q6 3 20 3Q10 9 10 17Q10 22 3 20Z"],
  ["Estator-catalog", "Estator - Perfil", "M4 20Q8 4 20 4Q12 10 12 18Q12 22 4 20Z"],
  ["valve-hp", "Válvula HP", "M3 19a10 10 0 1 1 18 0ZM12 15l5-6M6 13h1m5-6v1"],
  ["valve-bp", "Válvula BP", "M3 9l18 11V9L3 20ZM12 14V4M7 4h10"],
  ["materials", "Materiais", "M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5"],
] as const;

export type SteamSizeMenuAction = (typeof items)[number][0];

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export function Sidebar({ children }: { children: React.ReactNode }) {
  const [expanded, setExpanded] = useState(true);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 767px)");
    const update = () => setExpanded(!narrow.matches && localStorage.getItem("steamsize-sidebar") !== "closed");
    update();
    narrow.addEventListener("change", update);
    return () => narrow.removeEventListener("change", update);
  }, []);

  function toggle() {
    setExpanded(!expanded);
    setQuery("");
    if (window.innerWidth >= 768) localStorage.setItem("steamsize-sidebar", expanded ? "closed" : "open");
  }

  function run(action: SteamSizeMenuAction) {
    window.dispatchEvent(new CustomEvent("steamsize:menu-action", { detail: { action } }));
    if (window.innerWidth < 768) toggle();
  }

  const visible = items.filter(([, label]) => normalize(label).includes(normalize(query)));
  const title = expanded ? "Recolher menu" : "Expandir menu";
  return (
    <div className="flex items-start print:block">
      <aside className={`sticky top-0 z-20 shrink-0 border-r border-gray-200 bg-white text-gray-700 dark:border-[#303842] dark:bg-[#1c2127] dark:text-gray-200 print:hidden ${expanded ? "w-12 md:w-48" : "w-12"}`}
        onKeyDown={(e) => { if (expanded && e.key === "Escape") toggle(); }}>
        <div className={`max-h-screen min-h-[calc(100dvh-44px)] overflow-y-auto bg-inherit p-1 text-sm ${expanded ? "w-48 shadow-lg md:shadow-none" : "w-12"}`}>
          <button type="button" title={title} aria-label={title} aria-expanded={expanded} aria-controls="steam-menu"
            onClick={toggle} className="flex h-10 w-full items-center gap-3 rounded px-2.5 font-semibold hover:bg-gray-100 dark:hover:bg-gray-700">
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path d="M3 6h18M3 12h18M3 18h18" />
            </svg>
            {expanded && "SteamSize"}
          </button>
          <nav id="steam-menu" aria-label="SteamSize" className={expanded ? "" : "hidden md:block"}>
            {expanded && (
              <div className="mx-1 my-2">
                <input type="search" aria-label="Buscar no menu" placeholder="Buscar no menu" value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="w-full rounded border border-gray-300 bg-transparent px-2 py-1.5 text-xs dark:border-gray-600" />
              </div>
            )}
            {visible.map(([action, label, path]) => (
              <button key={action} type="button" aria-label={label} title={label} onClick={() => run(action)}
                className={`flex h-10 w-full items-center gap-3 rounded px-2.5 hover:bg-blue-50 hover:text-blue-800 dark:hover:bg-[#293c50] dark:hover:text-blue-200 ${action === "catalog" ? "mt-2 border-t border-gray-200 dark:border-gray-700" : ""}`}>
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
                  <path d={path} />
                </svg>
                {expanded && label}
              </button>
            ))}
            {!visible.length && <p role="status" className="p-2 text-xs">Nenhum item encontrado.</p>}
          </nav>
        </div>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}