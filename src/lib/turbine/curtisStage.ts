import { StageLosses } from "./losses";
import { SteamProperties, SteamState } from "./steamProps";

export interface CurtisStageInput {
  inlet_state: SteamState;
  P_out: number;
  mass_flow: number;
  rpm: number;
  d_mean: number;
  c0?: number;
  rho_1?: number;
  rho_guide?: number;
  rho_2?: number;
  alpha1_deg?: number;
  beta2_deg?: number;
  alpha1_prime_deg?: number;
  beta2_prime_deg?: number;
  phi?: number;
  psi?: number;
  psi_guide?: number;
  psi_prime?: number;
  e_partial?: number;
  mu1?: number;
  mu2_prime?: number;
  kappa_exit?: number;
}

export interface CurtisStageOutput {
  u: number;
  u_over_c0: number;
  c1: number;
  mach1: number;
  w1: number;
  beta1_deg: number;
  w2: number;
  c2: number;
  alpha2_deg: number;
  c1_prime: number;
  w1_prime: number;
  beta1_prime_deg: number;
  w2_prime: number;
  c2_prime: number;
  alpha2_prime_deg: number;
  Lu_row1_j_kg: number;
  Lu_row2_j_kg: number;
  Lu_total_j_kg: number;
  eta_blading: number;
  eta_oi: number;
  power_kw: number;
  l1_mm: number;
  l2_prime_mm: number;
  outlet_state: SteamState;
  energy_closure_error_pct: number;
  alerts: string[];
}

export class CurtisStageSolver {
  static solve(inp: CurtisStageInput): CurtisStageOutput {
    const c0 = inp.c0 ?? 50.0;
    const rho_1 = inp.rho_1 ?? 0.03;
    const rho_guide = inp.rho_guide ?? 0.02;
    const rho_2 = inp.rho_2 ?? 0.03;
    const alpha1_deg = inp.alpha1_deg ?? 14.0;
    const beta2_deg = inp.beta2_deg ?? 20.0;
    const alpha1_prime_deg = inp.alpha1_prime_deg ?? 22.0;
    const beta2_prime_deg = inp.beta2_prime_deg ?? 30.0;
    const phi = inp.phi ?? 0.95;
    const psi = inp.psi ?? 0.88;
    const psi_guide = inp.psi_guide ?? 0.88;
    const psi_prime = inp.psi_prime ?? 0.9;
    const e_partial = inp.e_partial ?? 0.5;
    const mu1 = inp.mu1 ?? 0.97;
    const mu2_prime = inp.mu2_prime ?? 0.95;
    const kappa_exit = inp.kappa_exit ?? 0.0;

    const rho_sum = rho_1 + rho_guide + rho_2;
    if (rho_sum >= 1.0 || Math.min(rho_1, rho_guide, rho_2) < 0.0) {
      throw new Error("As reações da Roda Curtis devem ser >= 0 e somar < 1.");
    }

    const u = (Math.PI * inp.d_mean * inp.rpm) / 60.0;
    const h0_stag = inp.inlet_state.h + 0.5 * c0 * c0;
    const state_2t = SteamProperties.from_ps(inp.P_out, inp.inlet_state.s);
    const H0_bar = Math.max(h0_stag - state_2t.h, 1.0);
    const c_f = Math.sqrt(2.0 * H0_bar);

    const H0_c = H0_bar * (1.0 - rho_sum);
    const H0_r1 = H0_bar * rho_1;
    const H0_g = H0_bar * rho_guide;
    const H0_r2 = H0_bar * rho_2;

    // 1. Bocal
    const c1t = Math.sqrt(Math.max(2.0 * H0_c, 0.0));
    const c1 = phi * c1t;
    const dH_c = (1.0 - phi * phi) * H0_c;
    const h1t = h0_stag - H0_c;
    const state_1t = SteamProperties.from_hs(h1t, inp.inlet_state.s);
    const state_1 = SteamProperties.from_ph(state_1t.P, h1t + dH_c);
    const mach1 = c1 / state_1.a;

    const alpha1 = (alpha1_deg * Math.PI) / 180.0;
    const c1u = c1 * Math.cos(alpha1);
    const c1a = c1 * Math.sin(alpha1);
    const w1u = c1u - u;
    const w1 = Math.hypot(w1u, c1a);
    const beta1_deg = (Math.atan2(c1a, w1u) * 180.0) / Math.PI;

    // 2. Primeira coroa móvel
    const w2t = Math.sqrt(Math.max(2.0 * H0_r1 + w1 * w1, 0.0));
    const w2 = psi * w2t;
    const dH_p = (1.0 - psi * psi) * (H0_r1 + 0.5 * w1 * w1);

    const beta2 = (beta2_deg * Math.PI) / 180.0;
    const w2u = w2 * Math.cos(beta2);
    const w2a = w2 * Math.sin(beta2);
    const c2u = w2u - u;
    const c2 = Math.hypot(c2u, w2a);
    const alpha2_deg = (Math.atan2(w2a, c2u) * 180.0) / Math.PI;
    const Lu_row1 = u * (c1u + c2u);

    // 3. Palheta diretriz fixa
    const c1_prime_t = Math.sqrt(Math.max(2.0 * H0_g + c2 * c2, 0.0));
    const c1_prime = psi_guide * c1_prime_t;
    const dH_g = (1.0 - psi_guide * psi_guide) * (H0_g + 0.5 * c2 * c2);

    const alpha1_p = (alpha1_prime_deg * Math.PI) / 180.0;
    const c1_pu = c1_prime * Math.cos(alpha1_p);
    const c1_pa = c1_prime * Math.sin(alpha1_p);
    const w1_pu = c1_pu - u;
    const w1_prime = Math.hypot(w1_pu, c1_pa);
    const beta1_prime_deg = (Math.atan2(c1_pa, w1_pu) * 180.0) / Math.PI;

    // 4. Segunda coroa móvel
    const w2_prime_t = Math.sqrt(Math.max(2.0 * H0_r2 + w1_prime * w1_prime, 0.0));
    const w2_prime = psi_prime * w2_prime_t;
    const dH_p_prime = (1.0 - psi_prime * psi_prime) * (H0_r2 + 0.5 * w1_prime * w1_prime);

    const beta2_p = (beta2_prime_deg * Math.PI) / 180.0;
    const w2_pu = w2_prime * Math.cos(beta2_p);
    const w2_pa = w2_prime * Math.sin(beta2_p);
    const c2_pu = w2_pu - u;
    const c2_prime = Math.hypot(c2_pu, w2_pa);
    const alpha2_prime_deg = (Math.atan2(w2_pa, c2_pu) * 180.0) / Math.PI;

    const Lu_row2 = u * (c1_pu + c2_pu);
    const Lu_total = Lu_row1 + Lu_row2;
    const dH_exit = 0.5 * c2_prime * c2_prime;

    const energy_sum = Lu_total + dH_c + dH_p + dH_g + dH_p_prime + dH_exit;
    const closure_err = (Math.abs(energy_sum - H0_bar) / Math.max(H0_bar, 1e-6)) * 100.0;

    const E0 = Math.max(H0_bar - kappa_exit * dH_exit, 1.0);
    const eta_blading = Lu_total / E0;

    const F1 = (inp.mass_flow * state_1.v) / (mu1 * Math.max(c1 * Math.sin(alpha1), 1e-4));
    const l1 = F1 / (Math.PI * inp.d_mean * e_partial);

    const h2_blade = h0_stag - Lu_total - dH_exit;
    const state_2_blade = SteamProperties.from_ph(inp.P_out, h2_blade);
    const F2_p =
      (inp.mass_flow * state_2_blade.v) /
      (mu2_prime * Math.max(w2_prime * Math.sin(beta2_p), 1e-4));
    const l2_prime = F2_p / (Math.PI * inp.d_mean * e_partial);

    const zeta_disk = StageLosses.disk_friction_loss(
      inp.d_mean,
      u,
      state_2_blade.v,
      inp.mass_flow,
      E0
    );
    const zeta_part = StageLosses.partial_admission_loss(
      e_partial,
      inp.d_mean,
      l2_prime,
      u,
      state_2_blade.v,
      inp.mass_flow,
      E0
    );
    const zeta_wet = StageLosses.wetness_loss(inp.inlet_state.x, state_2_blade.x);

    const eta_oi = Math.max(eta_blading - zeta_disk - zeta_part - zeta_wet, 0.0);
    const H_i = E0 * eta_oi;
    const power_kw = (inp.mass_flow * H_i) / 1e3;

    const h2_real = h0_stag - H_i - kappa_exit * dH_exit;
    const outlet_state = SteamProperties.from_ph(inp.P_out, h2_real);

    const alerts: string[] = [];
    const u_c0 = u / c_f;
    if (u_c0 < 0.18 || u_c0 > 0.3) {
      alerts.push(`Roda Curtis com u/C₀ = ${u_c0.toFixed(3)} fora da faixa ótima (0,20–0,26).`);
    }
    if (Lu_row2 <= 0) {
      alerts.push("Trabalho negativo na 2ª coroa da Roda Curtis: reduzir u/C₀ ou revisar ângulos.");
    }
    if (l1 * 1000 < 12.0) {
      alerts.push(
        `Altura do bocal l1 = ${(l1 * 1000).toFixed(1)} mm < 12 mm: reduzir grau de parcialidade e.`
      );
    }

    return {
      u,
      u_over_c0: u_c0,
      c1,
      mach1,
      w1,
      beta1_deg,
      w2,
      c2,
      alpha2_deg,
      c1_prime,
      w1_prime,
      beta1_prime_deg,
      w2_prime,
      c2_prime,
      alpha2_prime_deg,
      Lu_row1_j_kg: Lu_row1,
      Lu_row2_j_kg: Lu_row2,
      Lu_total_j_kg: Lu_total,
      eta_blading,
      eta_oi,
      power_kw,
      l1_mm: l1 * 1000.0,
      l2_prime_mm: l2_prime * 1000.0,
      outlet_state,
      energy_closure_error_pct: closure_err,
      alerts,
    };
  }
}
