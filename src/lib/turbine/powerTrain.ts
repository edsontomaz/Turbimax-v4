export interface PowerTrainConfig {
  bearing_loss_kw?: number;
  auxiliary_loss_kw?: number;
  gearbox_efficiency?: number;
  generator_efficiency?: number;
  safety_margin_pct?: number;
  shaft_limit_kw?: number | null;
}

export interface PowerTrainResult {
  internal_power_kw: number;
  coupling_power_kw: number;
  gearbox_output_kw: number;
  generator_terminals_kw: number;
  guaranteed_terminals_kw: number;
  mechanical_losses_kw: number;
  gearbox_loss_kw: number;
  generator_loss_kw: number;
  overall_mech_elec_eff: number;
  alerts: string[];
}

export class PowerTrainEvaluator {
  static evaluate(internal_power_kw: number, cfg: PowerTrainConfig): PowerTrainResult {
    const bearing_loss = cfg.bearing_loss_kw ?? 82.5;
    const aux_loss = cfg.auxiliary_loss_kw ?? 0.0;
    const gearbox_eff = cfg.gearbox_efficiency ?? 0.9875;
    const gen_eff = cfg.generator_efficiency ?? 0.957;
    const safety_margin = cfg.safety_margin_pct ?? 0.0;

    const mech_loss = bearing_loss + aux_loss;
    const coupling_kw = Math.max(internal_power_kw - mech_loss, 0.0);

    const gearbox_out_kw = coupling_kw * gearbox_eff;
    const gearbox_loss_kw = coupling_kw - gearbox_out_kw;

    const terminals_kw = gearbox_out_kw * gen_eff;
    const gen_loss_kw = gearbox_out_kw - terminals_kw;

    const guaranteed_kw = terminals_kw * (1.0 - safety_margin / 100.0);
    const overall_eff = internal_power_kw > 0 ? terminals_kw / internal_power_kw : 0.0;

    const alerts: string[] = [];
    if (
      cfg.shaft_limit_kw !== null &&
      cfg.shaft_limit_kw !== undefined &&
      coupling_kw > cfg.shaft_limit_kw
    ) {
      alerts.push(
        `CRÍTICO: Potência no acoplamento (${coupling_kw.toFixed(1)} kW) excede o limite mecânico do eixo (${cfg.shaft_limit_kw.toFixed(1)} kW).`
      );
    }

    return {
      internal_power_kw,
      coupling_power_kw: coupling_kw,
      gearbox_output_kw: gearbox_out_kw,
      generator_terminals_kw: terminals_kw,
      guaranteed_terminals_kw: guaranteed_kw,
      mechanical_losses_kw: mech_loss,
      gearbox_loss_kw,
      generator_loss_kw: gen_loss_kw,
      overall_mech_elec_eff: overall_eff,
      alerts,
    };
  }
}
