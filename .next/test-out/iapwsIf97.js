"use strict";
/**
 * Implementação pura em TypeScript das equações oficiais IAPWS-IF97
 * (Regiões 1, 2 e 4) para propriedades termodinâmicas da água e vapor d'água.
 *
 * Referência: Revised Release on the IAPWS Industrial Formulation 1997
 * for the Thermodynamic Properties of Water and Steam (IAPWS-IF97).
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.P_TRIPLE = exports.T_TRIPLE = exports.P_CRIT = exports.T_CRIT = void 0;
exports.pSat = pSat;
exports.tSat = tSat;
exports.region1Props = region1Props;
exports.region2Props = region2Props;
exports.steamViscosity = steamViscosity;
const R_SPECIFIC = 461.526; // J / (kg·K)
exports.T_CRIT = 647.096; // K
exports.P_CRIT = 22.064e6; // Pa
exports.T_TRIPLE = 273.16; // K
exports.P_TRIPLE = 611.657; // Pa
// ============================================================================
// Região 4 — Linha de Saturação (Equações 30 e 31 da IAPWS-IF97)
// ============================================================================
const N4 = [
    0.11670521452767e4,
    -0.72421316703206e6,
    -0.17073846940092e2,
    0.1202082470247e5,
    -0.32325550322333e7,
    0.1491510861353e2,
    -0.48232657361591e4,
    0.40511340542057e6,
    -0.23855557567849,
    0.65017534844798e3,
];
/** Pressão de saturação [Pa] dada a temperatura T [K] (273.15 <= T <= 647.096). */
function pSat(T) {
    const Tc = Math.min(Math.max(T, 273.15), exports.T_CRIT);
    const theta = Tc + N4[8] / (Tc - N4[9]);
    const A = theta * theta + N4[0] * theta + N4[1];
    const B = N4[2] * theta * theta + N4[3] * theta + N4[4];
    const C = N4[5] * theta * theta + N4[6] * theta + N4[7];
    const disc = Math.max(B * B - 4 * A * C, 0);
    const ratio = (2 * C) / (-B + Math.sqrt(disc));
    return Math.pow(ratio, 4) * 1e6; // MPa -> Pa
}
/** Temperatura de saturação [K] dada a pressão P [Pa] (611.213 <= P <= 22.064e6). */
function tSat(P) {
    const Pc = Math.min(Math.max(P, 611.213), exports.P_CRIT);
    const beta = Math.pow(Pc / 1e6, 0.25);
    const E = beta * beta + N4[2] * beta + N4[5];
    const F = N4[0] * beta * beta + N4[3] * beta + N4[6];
    const G = N4[1] * beta * beta + N4[4] * beta + N4[7];
    const D = (2 * G) / (-F - Math.sqrt(Math.max(F * F - 4 * E * G, 0)));
    return 0.5 * (N4[9] + D - Math.sqrt(Math.max((N4[9] + D) * (N4[9] + D) - 4 * (N4[8] + N4[9] * D), 0)));
}
// ============================================================================
// Região 1 — Líquido Comprimido (Tabela 2 da IAPWS-IF97)
// ============================================================================
const I1 = [
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 8, 8, 21, 23, 29, 30, 31, 32,
];
const J1 = [
    -2, -1, 0, 1, 2, 3, 4, 5, -9, -7, -1, 0, 1, 3, -3, 0, 1, 3, 17, -4, 0, 6, -5, -2, 10, -8, -11, -6, -29, -31, -38, -39, -40, -41,
];
const N1 = [
    0.14632971213167,
    -0.84548187169114,
    -0.3756360367204e1,
    0.33855169168385e1,
    -0.95791963387872,
    0.15772038513228,
    -0.16616417199501e-1,
    0.81214629983568e-3,
    0.28319080123804e-3,
    -0.60706301565874e-3,
    -0.18990068218419e-1,
    -0.32529748770505e-1,
    -0.21841717175414e-1,
    -0.5283835796993e-4,
    -0.47184321073267e-3,
    -0.30001780793026e-3,
    0.47661393906987e-4,
    -0.44141845330846e-5,
    -0.72694996297594e-15,
    -0.31679644845054e-4,
    -0.28270797985312e-5,
    -0.85205128120103e-9,
    -0.22425281908e-5,
    -0.65171222895601e-6,
    -0.14341729937924e-12,
    -0.40516996860117e-6,
    -0.12734301741641e-8,
    -0.17424871230634e-9,
    -0.68762131295531e-18,
    0.14478307828521e-19,
    0.26335781662795e-22,
    -0.11947622640071e-22,
    0.18228094581404e-23,
    -0.93537087292458e-25,
];
function region1Props(P, T) {
    const pi = P / 16.53e6;
    const tau = 1386.0 / T;
    const x = 7.1 - pi;
    const y = tau - 1.222;
    let gamma = 0;
    let gammaPi = 0;
    let gammaPiPi = 0;
    let gammaTau = 0;
    let gammaTauTau = 0;
    let gammaPiTau = 0;
    for (let k = 0; k < N1.length; k++) {
        const n = N1[k];
        const i = I1[k];
        const j = J1[k];
        const xi = Math.pow(x, i);
        const yj = Math.pow(y, j);
        const term = n * xi * yj;
        gamma += term;
        if (i !== 0) {
            gammaPi += -n * i * Math.pow(x, i - 1) * yj;
            if (i > 1) {
                gammaPiPi += n * i * (i - 1) * Math.pow(x, i - 2) * yj;
            }
            if (j !== 0) {
                gammaPiTau += -n * i * Math.pow(x, i - 1) * j * Math.pow(y, j - 1);
            }
        }
        if (j !== 0) {
            gammaTau += n * xi * j * Math.pow(y, j - 1);
            gammaTauTau += n * xi * j * (j - 1) * Math.pow(y, j - 2);
        }
    }
    const v = (pi * gammaPi * R_SPECIFIC * T) / P;
    const h = tau * gammaTau * R_SPECIFIC * T;
    const s = (tau * gammaTau - gamma) * R_SPECIFIC;
    const cp = -tau * tau * gammaTauTau * R_SPECIFIC;
    const num = gammaPi * gammaPi;
    const den = Math.pow(gammaPi - tau * gammaPiTau, 2) / (tau * tau * gammaTauTau) - gammaPiPi;
    const aSq = (R_SPECIFIC * T * num) / Math.max(den, 1e-12);
    const a = Math.sqrt(Math.max(aSq, 1.0));
    return { v, h, s, cp, a };
}
// ============================================================================
// Região 2 — Vapor Superaquecido (Tabelas 10 e 11 da IAPWS-IF97)
// ============================================================================
const J0 = [0, 1, -5, -4, -3, -2, -1, 2, 3];
const N0 = [
    -0.96927686500217e1,
    0.10086655968018e2,
    -0.5608791128302e-2,
    0.71452738081455e-1,
    -0.40710498223928,
    0.14240819171444e1,
    -0.4383951131945e1,
    -0.28408632460772,
    0.21268463753307e-1,
];
const I2 = [
    1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4, 5, 6, 6, 6, 7, 7, 7, 8, 8, 9, 10, 10, 10, 16, 16, 18, 20, 20, 20, 21, 22, 23, 24, 24, 24,
];
const J2 = [
    0, 1, 2, 3, 6, 1, 2, 4, 7, 36, 0, 1, 3, 6, 35, 1, 2, 3, 7, 3, 16, 35, 0, 11, 25, 8, 36, 13, 4, 10, 14, 29, 50, 57, 20, 35, 48, 21, 53, 39, 26, 40, 58,
];
const N2 = [
    -0.17731742473213e-2,
    -0.17834862292358e-1,
    -0.45996013696365e-1,
    -0.57581259083432e-1,
    -0.5032527872793e-1,
    -0.33032641670203e-4,
    -0.18948987516315e-3,
    -0.39392777243355e-2,
    -0.43797295650573e-1,
    -0.26674547914087e-4,
    0.20481737692309e-7,
    0.43870667284435e-6,
    -0.3227767723857e-4,
    -0.15033924542148e-2,
    -0.40668253562649e-1,
    -0.78847309559367e-9,
    0.12790717852285e-7,
    0.48225372718507e-6,
    0.22922076337661e-5,
    -0.16714766451061e-10,
    -0.21171472321355e-2,
    -0.23895741934104e2,
    -0.5905956432427e-17,
    -0.12621808899101e-5,
    -0.38946842435739e-1,
    0.11256211360459e-10,
    -0.82311340897998e1,
    0.19809712802088e-7,
    0.10406965210174e-18,
    -0.10234747095929e-12,
    -0.10018179379511e-8,
    -0.80882908646985e-10,
    0.10693031879409,
    -0.33662250574171,
    0.89185845355421e-24,
    0.30629316876232e-12,
    -0.42002467698208e-5,
    -0.59056029685639e-25,
    0.37826947613457e-5,
    -0.12768608934681e-14,
    0.73087610595061e-28,
    0.55414715350778e-16,
    -0.9436970724121e-6,
];
function region2Props(P, T) {
    const pi = P / 1e6; // MPa
    const tau = 540.0 / T;
    const y = tau - 0.5;
    // Parte gás ideal (gamma0)
    let g0 = Math.log(pi);
    let g0Tau = 0;
    let g0TauTau = 0;
    for (let k = 0; k < N0.length; k++) {
        const n = N0[k];
        const j = J0[k];
        g0 += n * Math.pow(tau, j);
        if (j !== 0) {
            g0Tau += n * j * Math.pow(tau, j - 1);
            g0TauTau += n * j * (j - 1) * Math.pow(tau, j - 2);
        }
    }
    // Parte residual (gammar)
    let gr = 0;
    let grPi = 0;
    let grPiPi = 0;
    let grTau = 0;
    let grTauTau = 0;
    let grPiTau = 0;
    for (let k = 0; k < N2.length; k++) {
        const n = N2[k];
        const i = I2[k];
        const j = J2[k];
        const piI = Math.pow(pi, i);
        const yJ = Math.pow(y, j);
        gr += n * piI * yJ;
        grPi += n * i * Math.pow(pi, i - 1) * yJ;
        if (i > 1) {
            grPiPi += n * i * (i - 1) * Math.pow(pi, i - 2) * yJ;
        }
        if (j !== 0) {
            grTau += n * piI * j * Math.pow(y, j - 1);
            grTauTau += n * piI * j * (j - 1) * Math.pow(y, j - 2);
            grPiTau += n * i * Math.pow(pi, i - 1) * j * Math.pow(y, j - 1);
        }
    }
    const v = ((1.0 + pi * grPi) * R_SPECIFIC * T) / P;
    const h = tau * (g0Tau + grTau) * R_SPECIFIC * T;
    const s = (tau * (g0Tau + grTau) - (g0 + gr)) * R_SPECIFIC;
    const cp = -tau * tau * (g0TauTau + grTauTau) * R_SPECIFIC;
    const num = 1.0 + 2.0 * pi * grPi + pi * pi * grPi * grPi;
    const term1 = 1.0 - pi * pi * grPiPi;
    const term2 = Math.pow(1.0 + pi * grPi - tau * pi * grPiTau, 2) /
        (tau * tau * (g0TauTau + grTauTau));
    const aSq = (R_SPECIFIC * T * num) / Math.max(term1 + term2, 1e-12);
    const a = Math.sqrt(Math.max(aSq, 1.0));
    return { v, h, s, cp, a };
}
/** Viscosidade dinâmica aproximada do vapor d'água [Pa·s] (correlação de Sutherland/IAPWS simplificada). */
function steamViscosity(T, phase) {
    if (phase === "subcooled") {
        // Água líquida: correlação de Vogel
        return 2.414e-5 * Math.pow(10, 247.8 / Math.max(T - 140.0, 20.0));
    }
    // Vapor: ~1.2e-5 Pa·s a 373K até ~3.0e-5 Pa·s a 873K
    return 8.04e-6 + 3.85e-8 * (T - 273.15);
}
