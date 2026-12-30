export interface RadialSectionPoint {
  section: "root" | "mean" | "tip";
  radius_m: number;
  u_m_s: number;
  reaction: number;
  c1_m_s: number;
  c1u_m_s: number;
  alpha1_deg: number;
  w1_m_s: number;
  beta1_deg: number;
  w2_m_s: number;
  beta2_deg: number;
  mach1: number;
}

export interface RadialEquilibriumInput {
  d_mean_m: number;
  blade_height_m: number;
  rpm: number;
  reaction_mean: number;
  c1_m_s: number;
  alpha1_deg: number;
  w2_m_s: number;
  beta2_deg: number;
  /** Velocidade do som na saída do estator [m/s] (opcional; padrão: 480 m/s) */
  sound_speed_1_m_s?: number;
}

export interface RadialEquilibriumResult {
  l_over_dm: number;
  root: RadialSectionPoint;
  mean: RadialSectionPoint;
  tip: RadialSectionPoint;
  twistAngleDeg: number;
  warnings: string[];
}

/**
 * Equilíbrio radial em 3 planos (raiz, médio e ponta) por vórtice livre (c_u * r = const).
 * Indicado para estágios de baixa pressão com palhetas longas (l2 / Dm > 0.25).
 */
export function computeRadialEquilibrium(
  inp: RadialEquilibriumInput
): RadialEquilibriumResult {
  const rm = Math.max(inp.d_mean_m / 2.0, 1e-4);
  const halfL = Math.max(inp.blade_height_m, 0) / 2.0;
  const rk = Math.max(rm - halfL, 1e-4);
  const rp = rm + halfL;
  const omega = (2.0 * Math.PI * inp.rpm) / 60.0;
  const a1 = Math.max(inp.sound_speed_1_m_s ?? 480.0, 50.0);

  const alpha1Rad = (inp.alpha1_deg * Math.PI) / 180.0;
  const c1u_m = inp.c1_m_s * Math.cos(alpha1Rad);
  const c1a_m = inp.c1_m_s * Math.sin(alpha1Rad);

  const beta2Rad = (inp.beta2_deg * Math.PI) / 180.0;
  const u_m = omega * rm;
  const w2u_m = inp.w2_m_s * Math.cos(beta2Rad);
  const w2a_m = inp.w2_m_s * Math.sin(beta2Rad);
  const c2u_m = w2u_m - u_m;

  const evalAt = (
    section: "root" | "mean" | "tip",
    r: number
  ): RadialSectionPoint => {
    const ratio = rm / r;
    const u = omega * r;
    const c1u = c1u_m * ratio;
    const c1 = Math.hypot(c1u, c1a_m);
    const alpha1_deg = (Math.atan2(c1a_m, c1u) * 180.0) / Math.PI;

    const w1u = c1u - u;
    const w1 = Math.hypot(w1u, c1a_m);
    const beta1_deg = (Math.atan2(c1a_m, w1u) * 180.0) / Math.PI;

    const c2u = c2u_m * ratio;
    const w2u = c2u + u;
    const w2 = Math.hypot(w2u, w2a_m);
    const beta2_deg = (Math.atan2(w2a_m, w2u) * 180.0) / Math.PI;

    // Grau de reação local (vórtice livre): ρ(r) = 1 - (1 - ρ_m) * (r_m / r)^2
    const reaction = 1.0 - (1.0 - inp.reaction_mean) * ratio * ratio;

    return {
      section,
      radius_m: r,
      u_m_s: u,
      reaction,
      c1_m_s: c1,
      c1u_m_s: c1u,
      alpha1_deg,
      w1_m_s: w1,
      beta1_deg,
      w2_m_s: w2,
      beta2_deg,
      mach1: c1 / a1,
    };
  };

  const root = evalAt("root", rk);
  const mean = evalAt("mean", rm);
  const tip = evalAt("tip", rp);
  const twistAngleDeg = Math.abs(tip.beta1_deg - root.beta1_deg);
  const l_over_dm = inp.blade_height_m / Math.max(inp.d_mean_m, 1e-4);

  const warnings: string[] = [];
  if (root.reaction < 0) {
    warnings.push(
      `Reação negativa na raiz (ρ_raiz = ${(root.reaction * 100).toFixed(1)}% < 0%): risco de descolamento/refluxo. Elevar ρ_médio ou adotar perfilamento radial.`
    );
  }
  if (tip.mach1 > 1.0 || root.mach1 > 1.0) {
    const maxM = Math.max(tip.mach1, root.mach1);
    const where = tip.mach1 >= root.mach1 ? "ponta" : "raiz";
    warnings.push(
      `Mach supersônico na ${where} (M1 = ${maxM.toFixed(2)} > 1.0): avaliar perdas por onda e perfilamento.`
    );
  }
  if (twistAngleDeg > 35) {
    warnings.push(
      `Torção elevada entre raiz e ponta (Δβ₁ = ${twistAngleDeg.toFixed(1)}° > 35°): exige palheta torcida 3D.`
    );
  }

  return {
    l_over_dm,
    root,
    mean,
    tip,
    twistAngleDeg,
    warnings,
  };
}
