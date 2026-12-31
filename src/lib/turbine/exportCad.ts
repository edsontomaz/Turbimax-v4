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


export type ExportableProfile = CadExportProfile;

export interface CascadeDxfBladeSpec {
  profile: ExportableProfile;
  /** Quantidade de palhetas a desenhar lado a lado (padrão: 3) */
  count?: number;
  /** Passo circunferencial t = π * Dm / Z (mm) */
  pitchMm: number;
  /** Ângulo de instalação / stagger (graus, padrão: 0) */
  staggerDeg?: number;
  /** Espelhamento opcional em Y se necessário para sentido de rotação */
  mirrorY?: boolean;
  /** Nome da layer DXF (ex.: "STATOR" ou "ROTOR") */
  layer?: string;
}

export interface AssembledCascadeDxfOptions {
  stageLabel?: string;
  stator: CascadeDxfBladeSpec;
  rotor?: CascadeDxfBladeSpec;
  /** Folga axial δ entre bordo de fuga do estator e bordo de ataque do rotor (mm, padrão: 5) */
  axialGapMm?: number;
  /** Desenhar linhas de passo e eixo axial de referência (layer "REF", padrão: true) */
  includeReferenceLines?: boolean;
  /** Garganta O1 do estator (mm, opcional) */
  statorThroatMm?: number;
  /** Garganta O2 do rotor (mm, opcional) */
  rotorThroatMm?: number;
}

export interface Transform2DOptions {
  rotateDeg?: number;
  translateX?: number;
  translateY?: number;
  mirrorY?: boolean;
}

/**
 * Transformação geométrica 2D pura: espelhamento opcional em Y, rotação e translação.
 */
export function transformPoint2D(
  x: number,
  y: number,
  opts: Transform2DOptions = {}
): { x: number; y: number } {
  const sx = Number.isFinite(x) ? x : 0;
  const sy = Number.isFinite(y) ? (opts.mirrorY ? -y : y) : 0;
  const rad = ((opts.rotateDeg ?? 0) * Math.PI) / 180.0;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rx = sx * cos - sy * sin;
  const ry = sx * sin + sy * cos;
  return {
    x: rx + (opts.translateX ?? 0),
    y: ry + (opts.translateY ?? 0),
  };
}

function normAngleDeg(deg: number): number {
  const a = deg % 360;
  return a < 0 ? a + 360 : a;
}

function computeTransformedBounds(spec: CascadeDxfBladeSpec): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const pt of spec.profile.points) {
    const t = transformPoint2D(pt.x, pt.y, {
      rotateDeg: spec.staggerDeg ?? 0,
      mirrorY: spec.mirrorY ?? false,
    });
    if (t.x < minX) minX = t.x;
    if (t.x > maxX) maxX = t.x;
    if (t.y < minY) minY = t.y;
    if (t.y > maxY) maxY = t.y;
  }
  if (!Number.isFinite(minX)) {
    return { minX: 0, maxX: 0, minY: 0, maxY: 0 };
  }
  return { minX, maxX, minY, maxY };
}

/**
 * Gera DXF ASCII R12 válido da cascata montada (Estator + Rotor opcional)
 * com layers separadas (STATOR, ROTOR, REF), passo t, stagger e folga axial δ.
 */
export function exportAssembledCascadeToDxf(options: AssembledCascadeDxfOptions): string {
  const out: string[] = [];
  const push = (code: number, value: string | number) => {
    out.push(String(code));
    out.push(String(value));
  };
  const fmt = (v: number) => (Number.isFinite(v) ? v.toFixed(4) : "0.0000");

  const statorLayer = options.stator.layer ?? "STATOR";
  const rotorLayer = options.rotor?.layer ?? "ROTOR";
  const refLayer = "REF";
  const axialGapMm = Math.max(options.axialGapMm ?? 5.0, 0);
  const includeRef = options.includeReferenceLines ?? true;

  // HEADER
  push(0, "SECTION");
  push(2, "HEADER");
  push(9, "$ACADVER");
  push(1, "AC1009");
  push(9, "$INSUNITS");
  push(70, 4); // milímetros
  push(0, "ENDSEC");

  // TABLES (LAYER definitions: STATOR=5 azul, ROTOR=3 verde, REF=8 cinza)
  push(0, "SECTION");
  push(2, "TABLES");
  push(0, "TABLE");
  push(2, "LAYER");
  push(70, 3);

  const layerDefs = [
    { name: statorLayer, color: 5 },
    { name: rotorLayer, color: 3 },
    { name: refLayer, color: 8 },
  ];
  for (const l of layerDefs) {
    push(0, "LAYER");
    push(2, l.name);
    push(70, 0);
    push(62, l.color);
    push(6, "CONTINUOUS");
  }

  push(0, "ENDTAB");
  push(0, "ENDSEC");

  // ENTITIES
  push(0, "SECTION");
  push(2, "ENTITIES");

  const emitLine = (layer: string, x1: number, y1: number, x2: number, y2: number) => {
    push(0, "LINE");
    push(8, layer);
    push(10, fmt(x1));
    push(20, fmt(y1));
    push(30, "0.0");
    push(11, fmt(x2));
    push(21, fmt(y2));
    push(31, "0.0");
  };

  const emitBladeRow = (
    spec: CascadeDxfBladeSpec,
    layer: string,
    xOffset: number
  ) => {
    const count = Math.max(1, Math.round(spec.count ?? 3));
    const pitch = Math.max(spec.pitchMm, 1e-3);
    const stagger = spec.staggerDeg ?? 0;
    const mirrorY = spec.mirrorY ?? false;
    const pts = spec.profile.points;

    for (let k = 0; k < count; k++) {
      const yOffset = k * pitch;
      const transformed = pts.map((p) =>
        transformPoint2D(p.x, p.y, {
          rotateDeg: stagger,
          translateX: xOffset,
          translateY: yOffset,
          mirrorY,
        })
      );

      for (let i = 0; i < transformed.length; i++) {
        const a = transformed[i];
        const b = transformed[(i + 1) % transformed.length];
        if (!b || (a.x === b.x && a.y === b.y)) continue;
        emitLine(layer, a.x, a.y, b.x, b.y);
      }

      if (spec.profile.arcs && spec.profile.arcs.length > 0) {
        for (const arc of spec.profile.arcs) {
          if (!Number.isFinite(arc.r) || arc.r <= 0) continue;
          const startDeg = arc.startAngleDeg ?? 0;
          const endDeg = arc.endAngleDeg ?? 360;

          if (mirrorY) {
            // Discretiza em segmentos LINE quando há espelhamento para fidelidade total no R12
            const segments = 12;
            const span = endDeg >= startDeg ? endDeg - startDeg : 360 - startDeg + endDeg;
            for (let s = 0; s < segments; s++) {
              const a1 = ((startDeg + (span * s) / segments) * Math.PI) / 180.0;
              const a2 = ((startDeg + (span * (s + 1)) / segments) * Math.PI) / 180.0;
              const p1 = transformPoint2D(
                arc.cx + arc.r * Math.cos(a1),
                arc.cy + arc.r * Math.sin(a1),
                { rotateDeg: stagger, translateX: xOffset, translateY: yOffset, mirrorY: true }
              );
              const p2 = transformPoint2D(
                arc.cx + arc.r * Math.cos(a2),
                arc.cy + arc.r * Math.sin(a2),
                { rotateDeg: stagger, translateX: xOffset, translateY: yOffset, mirrorY: true }
              );
              emitLine(layer, p1.x, p1.y, p2.x, p2.y);
            }
          } else {
            const c = transformPoint2D(arc.cx, arc.cy, {
              rotateDeg: stagger,
              translateX: xOffset,
              translateY: yOffset,
              mirrorY: false,
            });
            push(0, "ARC");
            push(8, layer);
            push(10, fmt(c.x));
            push(20, fmt(c.y));
            push(30, "0.0");
            push(40, fmt(arc.r));
            push(50, normAngleDeg(startDeg + stagger).toFixed(3));
            push(51, normAngleDeg(endDeg + stagger).toFixed(3));
          }
        }
      }
    }
  };

  // Posiciona estator a partir de X = 0
  const statorBounds = computeTransformedBounds(options.stator);
  const statorXOffset = -statorBounds.minX;
  const statorMaxX = statorBounds.maxX + statorXOffset;
  emitBladeRow(options.stator, statorLayer, statorXOffset);

  let totalMaxX = statorMaxX;
  let totalMinY = statorBounds.minY;
  const statorCount = Math.max(1, Math.round(options.stator.count ?? 3));
  let totalMaxY = statorBounds.maxY + (statorCount - 1) * Math.max(options.stator.pitchMm, 1e-3);

  // Posiciona rotor com bordo de ataque em statorMaxX + axialGapMm
  if (options.rotor) {
    const rotorBounds = computeTransformedBounds(options.rotor);
    const rotorXOffset = statorMaxX + axialGapMm - rotorBounds.minX;
    emitBladeRow(options.rotor, rotorLayer, rotorXOffset);
    totalMaxX = Math.max(totalMaxX, rotorBounds.maxX + rotorXOffset);
    totalMinY = Math.min(totalMinY, rotorBounds.minY);
    const rotorCount = Math.max(1, Math.round(options.rotor.count ?? 3));
    totalMaxY = Math.max(
      totalMaxY,
      rotorBounds.maxY + (rotorCount - 1) * Math.max(options.rotor.pitchMm, 1e-3)
    );
  }

  // Linhas de referência (layer REF): separação na folga axial δ e linhas de passo t1/t2
  if (includeRef) {
    const yPad = 5.0;
    const gapMidX = statorMaxX + axialGapMm * 0.5;
    emitLine(refLayer, gapMidX, totalMinY - yPad, gapMidX, totalMaxY + yPad);

    // Linhas de passo do estator
    for (let k = 0; k < statorCount; k++) {
      const yLine = k * Math.max(options.stator.pitchMm, 1e-3);
      emitLine(refLayer, -3.0, yLine, statorMaxX + 2.0, yLine);
    }

    // Garganta O1 (segmento de referência no bordo de fuga do estator, se informado)
    if (options.statorThroatMm && options.statorThroatMm > 0) {
      emitLine(refLayer, statorMaxX, 0, statorMaxX, options.statorThroatMm);
    }
    if (options.rotor && options.rotorThroatMm && options.rotorThroatMm > 0) {
      emitLine(refLayer, totalMaxX, 0, totalMaxX, options.rotorThroatMm);
    }
  }

  push(0, "ENDSEC");
  push(0, "EOF");

  return out.join("\n") + "\n";
}
