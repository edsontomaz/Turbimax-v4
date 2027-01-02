"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.boundaryCsv = boundaryCsv;
function csvCell(value) {
    const raw = String(value ?? "");
    const safe = typeof value === "string" && /^[\s]*[=+@-]/.test(raw) ? "'" + raw : raw;
    return /[",\r\n]/.test(safe) ? '"' + safe.replaceAll('"', '""') + '"' : safe;
}
function boundaryCsv(rows) {
    return [
        Object.keys(rows[0] ?? { projectName: "", stageLabel: "" }).join(","),
        ...rows.map((row) => Object.values(row).map(csvCell).join(",")),
    ].join("\r\n");
}
