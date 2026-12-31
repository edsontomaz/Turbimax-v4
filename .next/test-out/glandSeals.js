"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.evaluateGlandSeals = evaluateGlandSeals;
const steamProps_1 = require("./steamProps");
/**
 * Avalia vazamentos em selagens de eixo (gland steam) via equação de labirinto (Stodola/Martin),
 * separando perda externa/condensador de selagem de fugas reinjetadas em estágios internos.
 */
function evaluateGlandSeals(seals, inletRefState) {
    const results = [];
    let totalLeakageKgS = 0;
    let externalLossKgS = 0;
    const reinjectionByStage = {};
    for (const seal of seals) {
        if (seal.d_shaft_m <= 0 ||
            seal.radial_clearance_m <= 0 ||
            seal.P_high_pa <= seal.P_low_pa) {
            results.push({
                name: seal.name,
                leakageKgS: 0,
                returnStageIndex: seal.return_stage_index ?? null,
            });
            continue;
        }
        const mu = seal.mu_seal ?? 0.7;
        const nTeeth = Math.max(seal.n_teeth, 1);
        const vHigh = Math.abs(seal.P_high_pa - inletRefState.P) < 1.0
            ? inletRefState.v
            : steamProps_1.SteamProperties.from_ps(seal.P_high_pa, inletRefState.s).v;
        const areaSeal = Math.PI * seal.d_shaft_m * seal.radial_clearance_m;
        const leakageKgS = mu *
            areaSeal *
            Math.sqrt((seal.P_high_pa * seal.P_high_pa - seal.P_low_pa * seal.P_low_pa) /
                (nTeeth * seal.P_high_pa * Math.max(vHigh, 1e-6)));
        totalLeakageKgS += leakageKgS;
        if (seal.return_stage_index != null && seal.return_stage_index >= 1) {
            const idx = Math.floor(seal.return_stage_index);
            reinjectionByStage[idx] = (reinjectionByStage[idx] ?? 0) + leakageKgS;
        }
        else {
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
