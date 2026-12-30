"use client";

import { useId } from "react";

export function CalculationHelp({ label, text }: { label: string; text: string }) {
  const id = useId();
  return (
    <>
      {label}
      <button
        type="button"
        popoverTarget={id}
        aria-label={`Como se calcula ${label}?`}
        title={text}
        className="ml-1 inline-flex size-4 cursor-help items-center justify-center rounded-full border border-current text-[10px] leading-none font-bold tracking-normal hover:text-blue-500 focus-visible:outline-2"
      >
        ?
      </button>
      <span
        id={id}
        popover="auto"
        className="fixed inset-0 m-auto w-80 max-w-[90vw] rounded-md border border-gray-400 bg-white p-4 text-left text-sm font-normal normal-case leading-relaxed tracking-normal text-gray-900 shadow-xl dark:bg-[#1c2127] dark:text-gray-100"
      >
        <strong className="mb-1 block">{label}</strong>
        {text}
      </span>
    </>
  );
}
