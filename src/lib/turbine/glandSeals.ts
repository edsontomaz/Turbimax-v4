import { SteamProperties, type SteamState } from "./steamProps";

export interface GlandSealIn {
  /** Identificação (ex.: "Selagem Dianteira AP", "Selagem Traseira BP") */
  name: string;
  /** Diâmetro do eixo na selagem [m] */
  d_shaft_m: number;
  /** Número de dentes do labirinto */
  n_teeth: number;
  /** Folga radial [m] */
  radial_clearance_m: number;
  /** Pressão a montante [Pa] */
  P_high_pa: number;
  /** Pressão a jusante [Pa] */
  P_low_pa: number;
  /** Coeficiente de descarga do labirinto (padrão: 0.7) */
  mu_seal?: number;
  /** Estágio (1-based) onde a fuga retorna; omitido = perda externa / condensador de selagem */
  return_stage_index?: number;
}

export interface GlandSealItemResult {
  name: string;
  leakageKgS: number;
  returnStageIndex: number | null;
}

export interface GlandSealsSummary {
  seals: GlandSealItemResult[];
  totalLeakageKgS: number;
  externalLossKgS: number;
  reinjectionByStage: Record<number, number>;
}

/**
 * Avalia vazamentos em selagens de eixo (gland steam) via equação de labirinto (Stodola/Martin),
 * separando perda externa/condensador de selagem de fugas reinjetadas em estágios internos.
 */
export function evaluateGlandSeals(
  seals: GlandSealIn[],
  inletRefState: SteamState
): GlandSealsSummary {
  const results: GlandSealItemResult[] = [];
  let totalLeakageKgS = 0;
  let externalLossKgS = 0;
  const reinjectionByStage: Record<number, number> = {};

  for (const seal of seals) {
    if (
      seal.d_shaft_m <= 0 ||
      seal.radial_clearance_m <= 0 ||
      seal.P_high_pa <= seal.P_low_pa
    ) {
      results.push({
        name: seal.name,
        leakageKgS: 0,
        returnStageIndex: seal.return_stage_index ?? null,
      });
      continue;
    }

    const mu = seal.mu_seal ?? 0.7;
    const nTeeth = Math.max(seal.n_teeth, 1);
    const vHigh =
      Math.abs(seal.P_high_pa - inletRefState.P) < 1.0
        ? inletRefState.v
        : SteamProperties.from_ps(seal.P_high_pa, inletRefState.s).v;

    const areaSeal = Math.PI * seal.d_shaft_m * seal.radial_clearance_m;
    const leakageKgS =
      mu *
      areaSeal *
      Math.sqrt(
        (seal.P_high_pa * seal.P_high_pa - seal.P_low_pa * seal.P_low_pa) /
          (nTeeth * seal.P_high_pa * Math.max(vHigh, 1e-6))
      );

    totalLeakageKgS += leakageKgS;
    if (seal.return_stage_index != null && seal.return_stage_index >= 1) {
      const idx = Math.floor(seal.return_stage_index);
      reinjectionByStage[idx] = (reinjectionByStage[idx] ?? 0) + leakageKgS;
    } else {
      externalLossKgS += leakageKgS;
    }

    results.push({
      name: seal.name,
      leakageKgS,
      returnStageIndex: seal.return_stage_index ?? null,
    });
  }

  return {
    seals: results,
    totalLeakageKgS,
    externalLossKgS,
    reinjectionByStage,
  };
}
