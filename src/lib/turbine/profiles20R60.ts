export interface Profile20R60Spec {
  size: number;
  fillets: number;
  mrbX: number;
  mrbR: number;
  /** Coluna com cabeçalho cortado na imagem: "(sobreme / tura Cabeç" */
  headAllowance: number;
  B1: number;
  B2: number;
  H1: number;
  H2: number;
  R1: number;
  R2: number;
  F1: number;
  NTp: number;
}

/** Cotas em mm — Perfil 20R60 (12 tamanhos: 16 a 100) */
export const PROFILES_20R60: readonly Profile20R60Spec[] = [
  { size: 16,  fillets: 2,  mrbX: 0.8, mrbR: 1.6,  headAllowance: 6.0,  B1: 10.6, B2: 5.6,  H1: 6.7,  H2: 4.0,  R1: 0.6, R2: 0.3, F1: 1.8,  NTp: 18.0 },
  { size: 20,  fillets: 2,  mrbX: 1.0, mrbR: 2.0,  headAllowance: 6.5,  B1: 13.2, B2: 7.1,  H1: 8.5,  H2: 5.0,  R1: 0.8, R2: 0.4, F1: 2.3,  NTp: 21.2 },
  { size: 25,  fillets: 2,  mrbX: 1.0, mrbR: 2.0,  headAllowance: 7.3,  B1: 17.0, B2: 9.0,  H1: 10.6, H2: 6.3,  R1: 1.0, R2: 0.5, F1: 2.9,  NTp: 25.5 },
  { size: 32,  fillets: 3,  mrbX: 1.5, mrbR: 3.0,  headAllowance: 8.3,  B1: 21.2, B2: 11.2, H1: 13.4, H2: 8.0,  R1: 1.2, R2: 0.6, F1: 4.0,  NTp: 31.0 },
  { size: 40,  fillets: 4,  mrbX: 2.0, mrbR: 4.0,  headAllowance: 10.0, B1: 26.5, B2: 14.0, H1: 17.0, H2: 9.0,  R1: 1.6, R2: 0.8, F1: 4.5,  NTp: 38.6 },
  { size: 50,  fillets: 5,  mrbX: 2.5, mrbR: 5.0,  headAllowance: 11.5, B1: 33.5, B2: 18.0, H1: 21.2, H2: 12.5, R1: 2.0, R2: 1.0, F1: 6.3,  NTp: 47.1 },
  { size: 56,  fillets: 5,  mrbX: 2.5, mrbR: 5.0,  headAllowance: 13.0, B1: 37.5, B2: 20.0, H1: 23.6, H2: 14.0, R1: 2.2, R2: 1.1, F1: 6.3,  NTp: 51.6 },
  { size: 63,  fillets: 6,  mrbX: 3.0, mrbR: 6.0,  headAllowance: 14.0, B1: 42.5, B2: 22.4, H1: 26.5, H2: 16.0, R1: 2.5, R2: 1.3, F1: 7.1,  NTp: 57.2 },
  { size: 71,  fillets: 7,  mrbX: 3.5, mrbR: 7.0,  headAllowance: 15.2, B1: 47.5, B2: 25.0, H1: 30.0, H2: 18.0, R1: 2.8, R2: 1.4, F1: 8.0,  NTp: 74.7 },
  { size: 80,  fillets: 8,  mrbX: 4.0, mrbR: 8.0,  headAllowance: 16.5, B1: 53.0, B2: 28.0, H1: 33.5, H2: 20.0, R1: 3.1, R2: 1.6, F1: 9.0,  NTp: 0.0 },
  { size: 90,  fillets: 9,  mrbX: 4.5, mrbR: 9.0,  headAllowance: 18.0, B1: 60.0, B2: 31.5, H1: 37.5, H2: 22.4, R1: 3.5, R2: 1.8, F1: 10.0, NTp: 77.3 },
  { size: 100, fillets: 10, mrbX: 5.0, mrbR: 10.0, headAllowance: 19.5, B1: 67.0, B2: 35.5, H1: 42.5, H2: 25.0, R1: 4.0, R2: 2.0, F1: 11.2, NTp: 105.7 },
];

const BY_SIZE = new Map<number, Profile20R60Spec>(
  PROFILES_20R60.map((item) => [item.size, item])
);

export function getProfile20R60(size: number): Profile20R60Spec {
  const found = BY_SIZE.get(size);
  if (!found) {
    throw new Error(`Tamanho 20R60 não encontrado no catálogo: ${size}`);
  }
  return found;
}
