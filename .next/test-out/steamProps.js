"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SteamProperties = void 0;
const iapwsIf97_1 = require("./iapwsIf97");
let cachedSaturationDome = null;
function twoPhaseState(P, x) {
    const Ts = (0, iapwsIf97_1.tSat)(P);
    const liq = (0, iapwsIf97_1.region1Props)(P, Ts);
    const vap = (0, iapwsIf97_1.region2Props)(P, Ts);
    const xc = Math.min(Math.max(x, 0.0), 1.0);
    const h = liq.h + xc * (vap.h - liq.h);
    const s = liq.s + xc * (vap.s - liq.s);
    const v = liq.v + xc * (vap.v - liq.v);
    // Velocidade do som efetiva na zona bifásica (aproximação homogênea suave)
    const a = Math.max(vap.a * (0.88 + 0.12 * xc), 100.0);
    const mu = (0, iapwsIf97_1.steamViscosity)(Ts, "two_phase");
    return { P, T: Ts, h, s, v, x: xc, a, mu, phase: "two_phase" };
}
class SteamProperties {
    static from_pt(P, T) {
        if (P <= 0 || T <= 273.15) {
            throw new Error(`Estado (P=${P}, T=${T}) fisicamente inválido.`);
        }
        if (P < iapwsIf97_1.P_CRIT) {
            const Ts = (0, iapwsIf97_1.tSat)(P);
            if (T < Ts - 1e-4) {
                const p1 = (0, iapwsIf97_1.region1Props)(P, T);
                return {
                    P,
                    T,
                    h: p1.h,
                    s: p1.s,
                    v: p1.v,
                    x: null,
                    a: p1.a,
                    mu: (0, iapwsIf97_1.steamViscosity)(T, "subcooled"),
                    phase: "subcooled",
                };
            }
            const p2 = (0, iapwsIf97_1.region2Props)(P, Math.max(T, Ts));
            return {
                P,
                T,
                h: p2.h,
                s: p2.s,
                v: p2.v,
                x: null,
                a: p2.a,
                mu: (0, iapwsIf97_1.steamViscosity)(T, "superheated"),
                phase: "superheated",
            };
        }
        // Supercrítico (P >= P_CRIT)
        if (T <= 623.15) {
            const p1 = (0, iapwsIf97_1.region1Props)(P, T);
            return {
                P,
                T,
                h: p1.h,
                s: p1.s,
                v: p1.v,
                x: null,
                a: p1.a,
                mu: (0, iapwsIf97_1.steamViscosity)(T, "subcooled"),
                phase: "subcooled",
            };
        }
        const p2 = (0, iapwsIf97_1.region2Props)(P, T);
        return {
            P,
            T,
            h: p2.h,
            s: p2.s,
            v: p2.v,
            x: null,
            a: p2.a,
            mu: (0, iapwsIf97_1.steamViscosity)(T, "superheated"),
            phase: "superheated",
        };
    }
    static from_ph(P, h) {
        if (P <= 0) {
            throw new Error(`Pressão inválida: P=${P}`);
        }
        if (P < iapwsIf97_1.P_CRIT) {
            const Ts = (0, iapwsIf97_1.tSat)(P);
            const liq = (0, iapwsIf97_1.region1Props)(P, Ts);
            const vap = (0, iapwsIf97_1.region2Props)(P, Ts);
            if (h >= liq.h && h <= vap.h) {
                const x = (h - liq.h) / Math.max(vap.h - liq.h, 1e-6);
                return twoPhaseState(P, x);
            }
            if (h > vap.h) {
                // Região 2: Newton-Raphson em T a partir de Ts
                let T = Ts + (h - vap.h) / Math.max(vap.cp, 1800.0);
                T = Math.min(Math.max(T, Ts + 0.01), 1200.0);
                for (let iter = 0; iter < 30; iter++) {
                    const props = (0, iapwsIf97_1.region2Props)(P, T);
                    const diff = props.h - h;
                    if (Math.abs(diff) < 1e-3) {
                        return {
                            P,
                            T,
                            h: props.h,
                            s: props.s,
                            v: props.v,
                            x: null,
                            a: props.a,
                            mu: (0, iapwsIf97_1.steamViscosity)(T, "superheated"),
                            phase: "superheated",
                        };
                    }
                    const dT = diff / Math.max(props.cp, 1000.0);
                    T = Math.min(Math.max(T - dT, Ts), 1300.0);
                }
                const props = (0, iapwsIf97_1.region2Props)(P, T);
                return {
                    P,
                    T,
                    h: props.h,
                    s: props.s,
                    v: props.v,
                    x: null,
                    a: props.a,
                    mu: (0, iapwsIf97_1.steamViscosity)(T, "superheated"),
                    phase: "superheated",
                };
            }
            // Líquido sub-resfriado (Região 1)
            let T = Math.max(273.16, Ts - (liq.h - h) / Math.max(liq.cp, 4180.0));
            for (let iter = 0; iter < 30; iter++) {
                const props = (0, iapwsIf97_1.region1Props)(P, T);
                const diff = props.h - h;
                if (Math.abs(diff) < 1e-3)
                    break;
                T = Math.min(Math.max(T - diff / Math.max(props.cp, 3500.0), 273.16), Ts);
            }
            const props = (0, iapwsIf97_1.region1Props)(P, T);
            return {
                P,
                T,
                h: props.h,
                s: props.s,
                v: props.v,
                x: null,
                a: props.a,
                mu: (0, iapwsIf97_1.steamViscosity)(T, "subcooled"),
                phase: "subcooled",
            };
        }
        // Supercrítico: busca em T na Região 2
        let T = 700.0;
        for (let iter = 0; iter < 35; iter++) {
            const props = (0, iapwsIf97_1.region2Props)(P, T);
            const diff = props.h - h;
            if (Math.abs(diff) < 1e-3)
                break;
            T = Math.min(Math.max(T - diff / Math.max(props.cp, 1200.0), 623.16), 1300.0);
        }
        const props = (0, iapwsIf97_1.region2Props)(P, T);
        return {
            P,
            T,
            h: props.h,
            s: props.s,
            v: props.v,
            x: null,
            a: props.a,
            mu: (0, iapwsIf97_1.steamViscosity)(T, "superheated"),
            phase: "superheated",
        };
    }
    static from_ps(P, s) {
        if (P <= 0) {
            throw new Error(`Pressão inválida: P=${P}`);
        }
        if (P < iapwsIf97_1.P_CRIT) {
            const Ts = (0, iapwsIf97_1.tSat)(P);
            const liq = (0, iapwsIf97_1.region1Props)(P, Ts);
            const vap = (0, iapwsIf97_1.region2Props)(P, Ts);
            if (s >= liq.s && s <= vap.s) {
                const x = (s - liq.s) / Math.max(vap.s - liq.s, 1e-6);
                return twoPhaseState(P, x);
            }
            if (s > vap.s) {
                // Região 2: Newton-Raphson em T usando ds/dT = cp / T
                let T = Ts * Math.exp((s - vap.s) / Math.max(vap.cp, 2000.0));
                T = Math.min(Math.max(T, Ts + 0.01), 1200.0);
                for (let iter = 0; iter < 30; iter++) {
                    const props = (0, iapwsIf97_1.region2Props)(P, T);
                    const diff = props.s - s;
                    if (Math.abs(diff) < 1e-6) {
                        return {
                            P,
                            T,
                            h: props.h,
                            s: props.s,
                            v: props.v,
                            x: null,
                            a: props.a,
                            mu: (0, iapwsIf97_1.steamViscosity)(T, "superheated"),
                            phase: "superheated",
                        };
                    }
                    const dT = (diff * T) / Math.max(props.cp, 1000.0);
                    T = Math.min(Math.max(T - dT, Ts), 1300.0);
                }
                const props = (0, iapwsIf97_1.region2Props)(P, T);
                return {
                    P,
                    T,
                    h: props.h,
                    s: props.s,
                    v: props.v,
                    x: null,
                    a: props.a,
                    mu: (0, iapwsIf97_1.steamViscosity)(T, "superheated"),
                    phase: "superheated",
                };
            }
            // Líquido sub-resfriado (Região 1)
            let T = Math.max(273.16, Ts * Math.exp((s - liq.s) / Math.max(liq.cp, 4180.0)));
            for (let iter = 0; iter < 30; iter++) {
                const props = (0, iapwsIf97_1.region1Props)(P, T);
                const diff = props.s - s;
                if (Math.abs(diff) < 1e-6)
                    break;
                T = Math.min(Math.max(T - (diff * T) / Math.max(props.cp, 3500.0), 273.16), Ts);
            }
            const props = (0, iapwsIf97_1.region1Props)(P, T);
            return {
                P,
                T,
                h: props.h,
                s: props.s,
                v: props.v,
                x: null,
                a: props.a,
                mu: (0, iapwsIf97_1.steamViscosity)(T, "subcooled"),
                phase: "subcooled",
            };
        }
        // Supercrítico
        let T = 700.0;
        for (let iter = 0; iter < 35; iter++) {
            const props = (0, iapwsIf97_1.region2Props)(P, T);
            const diff = props.s - s;
            if (Math.abs(diff) < 1e-6)
                break;
            T = Math.min(Math.max(T - (diff * T) / Math.max(props.cp, 1200.0), 623.16), 1300.0);
        }
        const props = (0, iapwsIf97_1.region2Props)(P, T);
        return {
            P,
            T,
            h: props.h,
            s: props.s,
            v: props.v,
            x: null,
            a: props.a,
            mu: (0, iapwsIf97_1.steamViscosity)(T, "superheated"),
            phase: "superheated",
        };
    }
    /**
     * Encontra o estado dado (h, s) por bissecção em ln(P),
     * aproveitando a monotonicidade estrita (∂h/∂P)_s = v > 0.
     */
    static from_hs(h, s) {
        let lo = Math.log(1000.0); // 0.01 bar
        let hi = Math.log(40.0e6); // 400 bar
        for (let iter = 0; iter < 50; iter++) {
            const mid = 0.5 * (lo + hi);
            const st = SteamProperties.from_ps(Math.exp(mid), s);
            if (Math.abs(st.h - h) < 1e-2) {
                return st;
            }
            if (st.h < h) {
                lo = mid;
            }
            else {
                hi = mid;
            }
        }
        return SteamProperties.from_ps(Math.exp(0.5 * (lo + hi)), s);
    }
    /** Curva de saturação (x = 1.00) e limite de erosão (x = 0.88) em cache para o Diagrama de Mollier. */
    static saturation_curves() {
        if (cachedSaturationDome)
            return cachedSaturationDome;
        const x_100 = [];
        const x_088 = [];
        // Espaçamento logarítmico de 0.03 bar até 200 bar
        const nPts = 70;
        const pMin = 0.03e5;
        const pMax = 200.0e5;
        for (let i = 0; i < nPts; i++) {
            const frac = i / (nPts - 1);
            const P = pMin * Math.pow(pMax / pMin, frac);
            if (P >= iapwsIf97_1.P_CRIT * 0.98)
                continue;
            const st100 = twoPhaseState(P, 1.0);
            const st088 = twoPhaseState(P, 0.88);
            x_100.push({
                s: st100.s / 1e3,
                h: st100.h / 1e3,
                P_bar: P / 1e5,
            });
            x_088.push({
                s: st088.s / 1e3,
                h: st088.h / 1e3,
                P_bar: P / 1e5,
            });
        }
        // Garante T_CRIT / pSat importado e utilizado
        void (0, iapwsIf97_1.pSat)(iapwsIf97_1.T_CRIT - 1);
        cachedSaturationDome = { x_100, x_088 };
        return cachedSaturationDome;
    }
}
exports.SteamProperties = SteamProperties;
