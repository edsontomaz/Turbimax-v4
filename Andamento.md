# Andamento.md — Turbimax-v4

Documento de acompanhamento de modificações, andamento atual e pendências do projeto **Turbimax-v4** (modelagem termodinâmica e cálculo 1D/mecânico de estágios de turbinas a vapor em arquitetura unificada **Next.js 16 + Node.js + React 19**).

---

## 1. Modificações e Estrutura Implementada

Toda a aplicação foi unificada em um único projeto Next.js (sem separação entre frontend e backend):

- **Núcleo Termodinâmico e Mecânico em TypeScript (`src/lib/turbine/`)**:
  - `iapwsIf97.ts` e `steamProps.ts`: equações oficiais **IAPWS-IF97** (Regiões 1, 2 e 4), inversões `(P, h)`, `(P, s)`, `(h, s)` e curva de saturação (`x = 1,00` e `x = 0,88`) em cache.
  - `losses.ts`, `cycleBalance.ts`, `stage1d.ts`, `solver.ts`, `curtisStage.ts`, `offdesignStage.ts`, `nozzleGoverning.ts`, `valveSizing.ts`, `powerTrain.ts`: solvers 0D/1D, multiestágio, Roda Curtis, off-design, regulação V1–V4 e válvulas (1–3 cones).
  - **Catálogos de Perfis e Fixações**:
    - `fixations.ts`: catálogo tipado `FIXATIONS_TB` (22 tamanhos `16..140`) e `getFixationTB`.
    - `fixationsHG.ts`: catálogo tipado `FIXATIONS_HG` (`HG-20`) e `getFixationHG`.
    - `profiles20R60.ts`: catálogo tipado `PROFILES_20R60` (12 tamanhos `16..100`) e `getProfile20R60`.
    - `profiles25A115.ts`: perfil `25A115/78°R` com 16 pontos (`A–Q`) e 16 arcos (`R1–R16`).
  - **Mecânica Avançada e Materiais**:
    - `materials.ts`: catálogo de materiais (`X20CrMo13`, `X22CrMoV12-1`, `GENERIC_STEEL`), interpolação por temperatura e semáforo de fator de segurança (`ok | warning | fail`).
    - `sectionProperties.ts`: integração geométrica pelo Teorema de Green (`I_min`, `I_max`, `W_min`, `W_max` com arco `R16` discretizado) e tensão combinada na raiz (`computeCombinedRootStressMPa`).
    - `mechanics.ts`: `resolveStageCatalog`, `evaluateBladeRootStressFromCatalog`, `computeStageAeroForces` ($R_u$, $R_a$), `computeNetAxialThrust`, `computeShaftTorsion`, `evaluateHG20RootDetails` e `evaluateTBRootDetails`.
- **Route Handlers da API Next.js (`src/app/api/`)**:
  - 10 rotas ativas (`/api/health`, `/api/v1/presets`, `/api/v1/presets/[filename]`, `/api/v1/steam/saturation-dome`, `/api/v1/turbine/solve` com `bladeStress`, `/api/v1/curtis/solve`, `/api/v1/offdesign/stodola`, `/api/v1/offdesign/stages`, `/api/v1/offdesign/nozzle-governing`, `/api/v1/valves/size`).
- **Interface CAE (`src/components/turbimax/`)**:
  - `Dashboard.tsx`: bancada CAE com Inspector lateral, KPIs alinhados, 5 abas, card **Tensão na Raiz (Catálogo)** e gráfico **Seção do Perfil (SVG)** com fechamento pelo arco `R16`.
  - `GeometryEditor.tsx`: numeração sequencial global (`E1..En`), seletor único `<optgroup>` na mesma linha (`Fixação TB`, `Perfil 20R60`, `Perfis Série A / HG-20`) e campo `Larg. axial raiz (mm)` condicional para `HG-20`.
  - `MollierChart.tsx`: `<clipPath>`, linha isentrópica (`s = const`) e legenda inferior completa.
  - `OffDesignChart.tsx`, `NozzleGoverningChart.tsx` (Vazão por Válvula `t/h` + Ponto Inspecionado) e `ValveSizingPanel.tsx` (duplo painel automático **AP + BP** quando há extração regulada).
  - `RevampComparator.tsx`: comparativo Nominal vs. Repotenciamento incluindo `BladeStressComparisonTable` (`σ raiz` e `σ HG-20`).
  - `AirfoilCrossSection.tsx`: seção fechada do aerofólio em SVG (`A–Q` + arco `R16` + guia de tangência opcional).

---

## 2. Andamento Atual

- [x] Recriação full-stack unificada Next.js 16 + Node.js + React 19 (sem separação frontend/backend).
- [x] Núcleo termodinâmico IAPWS-IF97 e solvers 0D/1D/Curtis/Off-Design/Válvulas em `src/lib/turbine/`.
- [x] 10 Route Handlers em `src/app/api/` e presets reais (`modelo_1.tmx.json`, `modelo_2.tmx.json`).
- [x] Paridade visual completa (Mollier com legenda/isentrópica, Off-Design sincronizado, Nozzle Governing V1–V4, Válvulas AP + BP, destaque de alertas).
- [x] Catálogos `TB`, `20R60`, `25A115` e `HG-20` integrados ao `GeometryEditor`, API e `Dashboard` (card de tensão na raiz + seção SVG fechada `R16` + comparativo no `RevampComparator`).
- [x] Módulos de materiais (`materials.ts`), propriedades de seção (`sectionProperties.ts`) e verificações mecânicas avançadas (`mechanics.ts`) integrados ao `/api/v1/turbine/solve`, card **Tensão na Raiz (Catálogo)** e barra `MechanicalSummaryBar.tsx` (Empuxo Axial Líquido + Torção do Eixo) no `Dashboard.tsx`.
- [x] Seletores separados **Material da palheta** (`BLADE_MATERIALS`) e **Material do eixo / rotor** (`ROTOR_MATERIALS`: `28CrMoNiV4-9`, `30CrMoNiV5-11`, `21CrMoV5-7`, `26NiCrMoV14-5`) no Inspector do `Dashboard.tsx` e rotas de exemplo herdadas (`products`, `todos`, `simple-form`) removidas junto com seus links na `Sidebar.tsx`.
- [x] Suíte de testes automatizados (`npm test` — **13/13 passed**) e validação de tipos (`npx tsc --noEmit` — **0 erros**).
- [x] Repositório publicado no GitHub (`https://github.com/edsontomaz/Turbimax-v4.git`, branch `main`).

---

## 3. Pendências

- [ ] Criar `profiles20A115.ts` e `profiles32A115.ts` (assim que os códigos/tabelas de pontos forem fornecidos) e plugá-los em `index.ts`, `mechanics.ts`, `sectionProperties.ts` e `AirfoilCrossSection.tsx`.
- [ ] Fazer commit e push da última limpeza (`Dashboard.tsx`, `Sidebar.tsx`, remoção das rotas de exemplo) para `origin/main`.
