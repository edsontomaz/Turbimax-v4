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
    - `fixationsHG.ts`: catálogo tipado `FIXATIONS_HG` (`HG-16` e `HG-20`) e `getFixationHG`.
    - `fixationsTB25.ts`, `fixationsTB32.ts` e `fixationsTB40.ts`: catálogos detalhados dos pés em pinheiro de 2 dentes `TB25` (`25 h6`), `TB32` (`32 h6`) e `TB40` (`40 h6`) + verificações `evaluateTB25RootDetails`/`evaluateTB32RootDetails`/`evaluateTB40RootDetails` em `mechanics.ts` e opções `32A115 / TB-25`, `36A115 / TB-32` e `50A127 / TB-40` em `GeometryEditor.tsx`.
    - `profiles20R60.ts`: catálogo tipado `PROFILES_20R60` (12 tamanhos `16..100`) e `getProfile20R60`.
    - `profiles20A115.ts`, `profiles25A115.ts`, `profiles32A115.ts`, `profiles36A115.ts` e `profiles50A127.ts`: perfis `20A115/78° - AH`, `25A115/78°R`, `32A115`, `36A115/82° A.H.` (fechamento `R16`) e `50A127` (20 pontos, fechamento `R18`).
    - `fixationsST20_2.ts`: pé garfo/cavalete `ST20,2` (`20,2 × 31,5 mm`, rasgo escalonado) migrado ao SQLite com combinação `20A115 / ST20,2`.
  - **Mecânica Avançada e Materiais**:
    - `materials.ts`: catálogo de materiais (`X20CrMo13`, `X22CrMoV12-1`, `GENERIC_STEEL`), interpolação por temperatura e semáforo de fator de segurança (`ok | warning | fail`).
    - `sectionProperties.ts`: integração geométrica pelo Teorema de Green (`I_min`, `I_max`, `W_min`, `W_max` com arco `R16` discretizado) e tensão combinada na raiz (`computeCombinedRootStressMPa`).
    - `mechanics.ts`: `resolveStageCatalog`, `evaluateBladeRootStressFromCatalog`, `computeStageAeroForces` ($R_u$, $R_a$), `computeNetAxialThrust`, `computeShaftTorsion`, `evaluateHG20RootDetails` e `evaluateTBRootDetails`.
- **Route Handlers da API Next.js (`src/app/api/`)**:
  - 10 rotas ativas (`/api/health`, `/api/v1/presets`, `/api/v1/presets/[filename]`, `/api/v1/steam/saturation-dome`, `/api/v1/turbine/solve` com `bladeStress`, `/api/v1/curtis/solve`, `/api/v1/offdesign/stodola`, `/api/v1/offdesign/stages`, `/api/v1/offdesign/nozzle-governing`, `/api/v1/valves/size`).
- **Interface CAE (`src/components/turbimax/`)**:
  - `Dashboard.tsx`: bancada CAE com Inspector lateral, KPIs alinhados, 5 abas (planilha de estágios com `Ref.`, `Dc`, `Dm`, `Hd`), card **Tensão na Raiz (Catálogo)** e gráfico **Seção do Perfil (SVG)** com fechamento dinâmico (`R16`/`R18`).
  - `GeometryEditor.tsx`: numeração sequencial global (`E1..En`), seletor segmentado `Ø médio | Ø colar` por seção (`DiameterRefMode`), seletor único `<optgroup>` na mesma linha (`Fixação TB`, `Perfil 20R60`, `Perfis Série A / HG` e `Perfis Série A / TB`) e campo `Larg. axial raiz (mm)` condicional com placeholder dinâmico (`16`/`20`/`25`/`32`/`40`).
  - `MollierChart.tsx`: `<clipPath>`, linha isentrópica (`s = const`) e legenda inferior completa.
  - `OffDesignChart.tsx`, `NozzleGoverningChart.tsx` (Vazão por Válvula `t/h` + Ponto Inspecionado) e `ValveSizingPanel.tsx` (duplo painel automático **AP + BP** quando há extração regulada).
  - `RevampComparator.tsx`: comparativo Nominal vs. Repotenciamento incluindo `BladeStressComparisonTable` (`σ raiz` e `σ HG-20`).
  - `AirfoilCrossSection.tsx`, `TB25RootSketch.tsx`, `TB32RootSketch.tsx`, `TB40RootSketch.tsx`, `HG16RootSketch.tsx`, `HG20RootSketch.tsx` e `ST20_2RootSketch.tsx`: seção fechada do aerofólio em SVG (arco dinâmico `R16`/`R18`) e croquis paramétricos simétricos dos pés `TB25`, `TB32`, `TB40`, `HG-16`, `HG-20` e `ST20,2` exibidos lado a lado no `Dashboard.tsx`.

---

## 2. Andamento Atual

- [x] Recriação full-stack unificada Next.js 16 + Node.js + React 19 (sem separação frontend/backend).
- [x] Núcleo termodinâmico IAPWS-IF97 e solvers 0D/1D/Curtis/Off-Design/Válvulas em `src/lib/turbine/`.
- [x] 10 Route Handlers em `src/app/api/` e presets reais (`modelo_1.tmx.json`, `modelo_2.tmx.json`).
- [x] Paridade visual completa (Mollier com legenda/isentrópica, Off-Design sincronizado, Nozzle Governing V1–V4, Válvulas AP + BP, destaque de alertas).
- [x] Catálogos `TB`, `20R60`, `25A115` e `HG-20` integrados ao `GeometryEditor`, API e `Dashboard` (card de tensão na raiz + seção SVG fechada `R16` + comparativo no `RevampComparator`).
- [x] Módulos de materiais (`materials.ts`), propriedades de seção (`sectionProperties.ts`) e verificações mecânicas avançadas (`mechanics.ts`) integrados ao `/api/v1/turbine/solve`, card **Tensão na Raiz (Catálogo)** e barra `MechanicalSummaryBar.tsx` (Empuxo Axial Líquido + Torção do Eixo) no `Dashboard.tsx`.
- [x] Seletores separados **Material da palheta** (`BLADE_MATERIALS`) e **Material do eixo / rotor** (`ROTOR_MATERIALS`: `28CrMoNiV4-9`, `30CrMoNiV5-11`, `21CrMoV5-7`, `26NiCrMoV14-5`) no Inspector do `Dashboard.tsx` e rotas de exemplo herdadas (`products`, `todos`, `simple-form`) removidas junto com seus links na `Sidebar.tsx`.
- [x] Módulo de análise modal básica e Diagrama de Campbell (`src/lib/turbine/campbell.ts`) + componente SVG `src/components/turbimax/charts/CampbellChart.tsx` integrado ao `Dashboard.tsx` logo abaixo de `AirfoilCrossSection`.
- [x] Banco local SQLite (`data/SteamSizedb.db`) com Drizzle ORM + `better-sqlite3` (tabelas `dt_airfoils`, `dt_blade_roots`, `dt_blade_combos`, `dt_materials` e `projects`), APIs REST `/api/v1/catalog` e `/api/v1/projects` (modal **Abrir** em tabela com seleção, duplo clique e confirmação de exclusão; **Salvar** e **Novo** no menu lateral), `catalogRegistry.ts` e modal `+ Perfil / Pé` (`CatalogManagerModal.tsx` + `FieldHelp.tsx` com 6 mini SVGs) no padrão WEG Design System Light/Dark.
- [x] **Pré-Projeto Automático (Fase 1)**: `preliminaryDesign.ts` (arquiteturas `action`, `reaction`, `curtis_action`, limites de tensão centrífuga $\sigma_{\text{cf}} = k\rho\omega^2 r_m l_2$ e sugestão automática de válvulas AP/BP), endpoint `POST /api/v1/turbine/preliminary` e modal **Gerar Pré-Projeto** no `Dashboard.tsx`.
- [x] Suíte de testes automatizados (`npm test` — **19/19 passed**) e validação de tipos (`npx tsc --noEmit` — **0 erros**).
- [x] Repositório publicado no GitHub (`https://github.com/edsontomaz/Turbimax-v4.git`, branch `main`).

---

## 3. Pendências

- [x] Criar `profiles20A115.ts` e plugá-lo em `index.ts`, `catalogRegistry.ts`, `mechanics.ts`, `sectionProperties.ts`, `AirfoilCrossSection.tsx` e `src/db/seed.ts`.
- [ ] Fazer commit e push da última limpeza (`Dashboard.tsx`, `Sidebar.tsx`, remoção das rotas de exemplo) para `origin/main`.
