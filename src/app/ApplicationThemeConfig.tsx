"use client";

import { useEffect, useState } from "react";

export default function ApplicationThemeConfig() {
  const [theme, setTheme] = useState("system");

  useEffect(() => {
    setTheme(localStorage.getItem("turbimax-theme") || "system");
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => {
      document.documentElement.classList.toggle("dark", theme === "dark" || (theme === "system" && media.matches));
    };
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [theme]);

  return (
    <header className="flex items-center justify-between bg-[#0f4c81] px-4 py-2 text-sm text-white print:hidden">
      <a href="/" className="font-bold">Turbimax</a>
      <label>
        Tema
        <select className="ml-2 rounded bg-white px-2 py-1 text-xs text-gray-900" value={theme}
          onChange={(event) => {
            setTheme(event.target.value);
            localStorage.setItem("turbimax-theme", event.target.value);
          }}>
          <option value="system">Sistema</option>
          <option value="light">Claro</option>
          <option value="dark">Escuro</option>
        </select>
      </label>
    </header>
  );
}
