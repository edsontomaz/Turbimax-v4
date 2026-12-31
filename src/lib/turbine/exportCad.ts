export interface CadProfilePoint {
  id?: number | string;
  x: number;
  y: number;
}

export interface CadProfileArc {
  id?: number | string;
  r: number;
  cx: number;
  cy: number;
  startAngleDeg?: number;
  endAngleDeg?: number;
}

export interface CadExportProfile {
  code: string;
  fullDesignation?: string;
  points: CadProfilePoint[];
  arcs?: CadProfileArc[] | null;
}

/**
 * Exporta pontos (ID, X, Y) e arcos (ID, R, CX, CY) do perfil em CSV.
 */
export function exportProfileToCsv(profile: CadExportProfile): string {
  const lines: string[] = [];
  lines.push(`# Perfil: ${profile.code}${profile.fullDesignation ? ` - ${profile.fullDesignation}` : ""}`);
  lines.push("SECTION,ID,X_OU_CX_MM,Y_OU_CY_MM,R_MM");

  profile.points.forEach((pt, idx) => {
    lines.push(
      `POINT,${pt.id ?? idx + 1},${pt.x.toFixed(4)},${pt.y.toFixed(4)},`
    );
  });

  if (profile.arcs && profile.arcs.length > 0) {
    profile.arcs.forEach((arc, idx) => {
      lines.push(
        `ARC,${arc.id ?? `R${idx + 1}`},${arc.cx.toFixed(4)},${arc.cy.toFixed(4)},${arc.r.toFixed(4)}`
      );
    });
  }

  return lines.join("\n") + "\n";
}

/**
 * Gera um arquivo DXF ASCII mínimo (R12 / AC1009) com entidades LINE e ARC
 * pronto para importação direta em AutoCAD / SolidWorks / FreeCAD.
 */
export function exportProfileToDxf(profile: CadExportProfile): string {
  const out: string[] = [];
  const push = (code: number, value: string | number) => {
    out.push(String(code));
    out.push(String(value));
  };

  // HEADER
  push(0, "SECTION");
  push(2, "HEADER");
  push(9, "$ACADVER");
  push(1, "AC1009");
  push(9, "$INSUNITS");
  push(70, 4); // milímetros
  push(0, "ENDSEC");

  // ENTITIES
  push(0, "SECTION");
  push(2, "ENTITIES");

  const pts = profile.points;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if (!b || (a.x === b.x && a.y === b.y)) continue;
    push(0, "LINE");
    push(8, "AIRFOIL_CONTOUR");
    push(10, a.x.toFixed(4));
    push(20, a.y.toFixed(4));
    push(30, "0.0");
    push(11, b.x.toFixed(4));
    push(21, b.y.toFixed(4));
    push(31, "0.0");
  }

  if (profile.arcs && profile.arcs.length > 0) {
    for (const arc of profile.arcs) {
      if (!Number.isFinite(arc.r) || arc.r <= 0) continue;
      push(0, "ARC");
      push(8, "AIRFOIL_ARCS");
      push(10, arc.cx.toFixed(4));
      push(20, arc.cy.toFixed(4));
      push(30, "0.0");
      push(40, arc.r.toFixed(4));
      push(50, (arc.startAngleDeg ?? 0).toFixed(3));
      push(51, (arc.endAngleDeg ?? 360).toFixed(3));
    }
  }

  push(0, "ENDSEC");
  push(0, "EOF");

  return out.join("\n") + "\n";
}
