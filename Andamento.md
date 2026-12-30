# Andamento.md — SteamSize (Turbimax-v4)

Documento de acompanhamento de modificações, andamento atual e pendências do projeto **SteamSize / Turbimax-v4** (modelagem termodinâmica e cálculo 1D/mecânico de estágios de turbinas a vapor em arquitetura unificada **Next.js 16 + Node.js + React 19**).

---

## 1. Modificações e Estrutura Implementada

Toda a aplicação foi unificada em um único projeto Next.js (sem separação entre frontend e backend):

- **Núcleo Termodinâmico, Aerodinâmico e Mecânico em TypeScript (`src/lib/turbine/`)**:
  - `iapwsIf97.ts` e `steamProps.ts`: equações oficiais **IAPWS-IF97** (Regiões 1, 2 e 4), inversões `(P, h)`, `(P, s)`, `(h, s)` e curva de saturação (`x = 1,00` e `x = 0,88`) em cache.
  - `losses.ts`, `cycleBalance.ts`, `stage1d.ts`, `solver.ts`, `curtisStage.ts`, `offdesignStage.ts`, `nozzleGoverning.ts`, `valveSizing.ts`, `powerTrain.ts`: solvers 0D/1D, multiestágio, Roda Curtis, off-design, regulação V1–V4 e válvulas (1–3 cones).
  - **Pré-Projeto Automático (Fase 1)**:
    - `preliminaryDesign.ts`: `generatePreliminaryDesign` com arquiteturas `action`/`reaction`/`curtis_action`, limites de tensão centrífuga ($\sigma_{\text{cf}} = k\rho\omega^2 r_m l_2$), sugestão automática de válvulas AP/BP e preservação de `diameter_mode` (`diameterMode` e `sectionDiameterModes` com $D_c$ constante por seção).
  - **Acoplamento Aerodinâmico Real (Fase 2)**:
    - `stage1d.ts` e `turbine.ts`: parâmetros opcionais de cascata (`StageCascadeIn`, `computeCascadeDerivedParams` com $\sin\alpha_1 \approx O_1/t_1$).
    - `losses.ts` e `solver.ts`: decomposição de perdas (`cascade_loss_breakdown` com bordo de fuga $\zeta_{\text{кр}}$, onda, incidência e secundária $\bar{l}, \bar{t}$).
    - `radialEquilibrium.ts`: equilíbrio radial em 3 planos (raiz, médio e ponta) por vórtice livre para estágios com $l_2 / D_m > 0{,}25$.
  - **Catálogos de Perfis e Fixações**:
    - `fixations.ts`: catálogo tipado `FIXATIONS_TB` (22 tamanhos `16..140`) e `getFixationTB`.
    - `fixationsHG.ts`: catálogo tipado `FIXATIONS_HG` (`HG-16` e `HG-20`) e `getFixationHG`.
    - `fixationsTB25.ts`, `fixationsTB32.ts` e `fixationsTB40.ts`: catálogos detalhados dos pés em pinheiro de 2 dentes `TB25` (`25 h6`), `TB32` (`32 h6`) e `TB40` (`40 h6`) + verificações `evaluateTB25RootDetails`/`evaluateTB32RootDetails`/`evaluateTB40RootDetails` em `mechanics.ts` e opções `32A115 / TB-25`, `36A115 / TB-32` e `50A127 / TB-40` em `GeometryEditor.tsx`.
    - `profiles20R60.ts`: catálogo tipado `PROFILES_20R60` (12 tamanhos `16..100`) e `getProfile20R60`.
    - `profiles20A115.ts`, `profiles25A115.ts`, `profiles32A115.ts`, `profiles36A115.ts` e `profiles50A127.ts`: perfis `20A115/78° - AH`, `25A115/78°R`, `32A115`, `36A115/82° A.H.` (fechamento `R16`) e `50A127` (20 pontos, fechamento `R18`).
    - `fixationsST20_2.ts`: pé garfo/cavalete `ST20,2` (`20,2 × 31,5 mm`, rasgo escalonado) migrado ao SQLite com combinação `20A115 / ST20,2`.
  - **Mecânica Avançada, Materiais, Fluência e Fadiga (Fase 3)**:
    - `materials.ts`: catálogo de materiais (`X20CrMo13`, `X22CrMoV12-1`, `GENERIC_STEEL` e aços de rotor `28CrMoNiV4-9`, `30CrMoNiV5-11`, `21CrMoV5-7`, `26NiCrMoV14-5`), interpolação térmica, curvas LMP e semáforo de fator de segurança (`ok | warning | fail`).
    - `sectionProperties.ts`: integração geométrica pelo Teorema de Green (`I_min`, `I_max`, `W_min`, `W_max` com arco `R16`/`R18` discretizado) e tensão combinada na raiz (`computeCombinedRootStressMPa`).
    - `creep.ts`: parâmetro de Larson-Miller (`P_LM`), estimativa de tempo até ruptura (`t_r`) e governança automática entre escoamento e fluência.
    - `fatigue.ts`: critério de Goodman modificado para fadiga de alto ciclo (HCF).
    - `mechanics.ts`: `resolveStageCatalog`, `evaluateBladeRootStressFromCatalog`, `computeStageAeroForces` ($R_u$, $R_a$), `computeNetAxialThrust` (incluindo `drumSteps`), `computeShaftTorsion`, `evaluateHG20RootDetails` e `evaluateTBRootDetails`.
    - `campbell.ts`: análise modal 1F engaste–livre, enrijecimento centrífugo de Southwell, harmônicos `1EO–6EO` e `NPF`.
- **Route Handlers da API Next.js (`src/app/api/`)**:
  - Rotas ativas: `/api/health`, `/api/v1/presets`, `/api/v1/presets/[filename]`, `/api/v1/steam/saturation-dome`, `/api/v1/turbine/solve` (com `bladeStress`, `radialEquilibrium`, `governingMode`, `creep`, `fatigue`, `design_life_hours`, `bearing_max_thrust_kn`), `/api/v1/turbine/preliminary`, `/api/v1/curtis/solve`, `/api/v1/offdesign/stodola`, `/api/v1/offdesign/stages`, `/api/v1/offdesign/nozzle-governing`, `/api/v1/valves/size`, `/api/v1/catalog` e `/api/v1/projects`.
- **Interface CAE (`src/components/turbimax/` e `src/components/steamsize/`)**:
  - `Dashboard.tsx`: bancada CAE com Inspector lateral (incluindo seletor **Vida de projeto (fluência)**), KPIs alinhados, 5 abas (planilha de estágios com `Ref.`, `Dc`, `Dm`, `Hd`), tabela **Equilíbrio Radial**, card **Tensão na Raiz (Catálogo)** com badge de modo governante (`Escoamento` / `Fluência`), `t_r` e margem Goodman (`n_f`), modal **Gerar Pré-Projeto** (lendo `diameter_mode` da tela + `FieldHelp` nos 9 campos), modal **Abrir Projeto** em tabela com confirmação inline de exclusão e reset limpo da sessão via `sessionKey`/`hasSolverData`.
  - `GeometryEditor.tsx`: numeração sequencial global (`E1..En`), seletor segmentado `Ø médio | Ø colar` por seção (`DiameterRefMode`), seletor único `<optgroup>` na mesma linha (`Fixação TB`, `Perfil 20R60`, `Perfis Série A / HG` e `Perfis Série A / TB`), bloco expansível **Cascata (opcional)** e campo `Larg. axial raiz (mm)` condicional com placeholder dinâmico (`16`/`20`/`25`/`32`/`40`).
  - `CatalogManagerModal.tsx` e `FieldHelp.tsx`: cadastro rápido `+ Perfil / Pé` com ajuda visual `?` e 6 mini ilustrações SVG (`align` `left`/`right`).
  - `MollierChart.tsx`: padrão WEG Line/Area (`<clipPath>`, gradiente `#00579d`, zona de erosão, crosshair e legenda interativa).
  - `OffDesignChart.tsx`, `NozzleGoverningChart.tsx` e `ValveSizingPanel.tsx`: `OffDesignChart` no padrão WEG Line/Area com debounce 150 ms e tooltip no cursor; remoção de defaults hardcoded da TM 35000A e estados vazios limpos em **Novo Projeto**; duplo painel automático **AP + BP** quando há extração regulada.
  - `MechanicalSummaryBar.tsx`, `CampbellChart.tsx` e badges pill padronizados Light/Dark (`Aberta`/`Estrangulando`/`Fechada`/`OK`/`Atenção`/`Crítico`).
  - `RevampComparator.tsx`: comparativo Nominal vs. Repotenciamento incluindo `BladeStressComparisonTable` (`σ raiz` e `σ HG-20`).
  - `AirfoilCrossSection.tsx`, `TB25RootSketch.tsx`, `TB32RootSketch.tsx`, `TB40RootSketch.tsx`, `HG16RootSketch.tsx`, `HG20RootSketch.tsx` e `ST20_2RootSketch.tsx`: seção fechada do aerofólio em SVG (arco dinâmico `R16`/`R18`) e croquis paramétricos simétricos exibidos lado a lado no `Dashboard.tsx`.

---

## 2. Andamento Atual

- [x] Recriação full-stack unificada Next.js 16 + Node.js + React 19 (sem separação frontend/backend).
- [x] Núcleo termodinâmico IAPWS-IF97 e solvers 0D/1D/Curtis/Off-Design/Válvulas em `src/lib/turbine/`.
- [x] Route Handlers em `src/app/api/` e presets reais (`modelo_1.tmx.json`, `modelo_2.tmx.json`).
- [x] Paridade visual e padronização Light/Dark com tokens oficiais do WEG Design System.
- [x] Catálogos `TB`, `20R60`, `20A115`, `25A115`, `32A115`, `36A115`, `50A127`, `HG-16`, `HG-20` e `ST20,2` integrados ao `GeometryEditor`, API e `Dashboard`.
- [x] Materiais (`materials.ts`), propriedades de seção (`sectionProperties.ts`), barra `MechanicalSummaryBar.tsx` e Diagrama de Campbell (`campbell.ts` + `CampbellChart.tsx`).
- [x] Banco local SQLite (`data/SteamSizedb.db`) com Drizzle ORM + `better-sqlite3` (`dt_airfoils`, `dt_blade_roots`, `dt_blade_combos`, `dt_materials` e `projects`), APIs REST `/api/v1/catalog` e `/api/v1/projects` e modal `+ Perfil / Pé` com `FieldHelp.tsx`.
- [x] **Fase 1 — Pré-Projeto Automático**: `preliminaryDesign.ts` (`action`, `reaction`, `curtis_action`, tensão centrífuga, sugestão automática de válvulas AP/BP), `POST /api/v1/turbine/preliminary`, modal **Gerar Pré-Projeto** e preservação automática de `Ø colar` / `Ø médio`.
- [x] **Fase 2 — Acoplamento Aerodinâmico Real**: `StageCascadeIn`, decomposição de perdas em `losses.ts`/`solver.ts`, equilíbrio radial em 3 planos (`radialEquilibrium.ts`), bloco **Cascata (opcional)** em `GeometryEditor.tsx` e tabela **Equilíbrio Radial** em `Dashboard.tsx`.
- [x] **Fase 3 — Integridade Mecânica Avançada**: `creep.ts` (Larson-Miller + governança escoamento/fluência), `fatigue.ts` (Goodman HCF), curvas LMP em `materials.ts`, suporte a `drumSteps` em `computeNetAxialThrust`, seletor **Vida de projeto (fluência)** e badges no `Dashboard.tsx`.
- [x] Limpeza de dados residuais da aba **Off-Design (Stodola)** em **Novo Projeto** (`sessionKey`, `hasSolverData` e estados vazios limpos em `OffDesignChart`, `NozzleGoverningChart` e `ValveSizingPanel`).
- [x] Suíte de testes automatizados (`npm test` — **22/22 passed**) e validação de tipos (`npx tsc --noEmit` — **0 erros**).
- [x] Repositório publicado no GitHub (`https://github.com/edsontomaz/Turbimax-v4.git`, branch `main`).

---

## 3. Pendências e Roadmap

### Imediato (Git & Higiene)
- [ ] Conferir se `data/SteamSizedb.db` está no `.gitignore` e fazer commit/push das alterações locais (Fases 1, 2, 3 e ajustes de UX) para `origin/main`.

### Próximas Fases (Meta: >90% de Aderência)
- [ ] **Fase 4 — Perdas de Fronteira, Vazamentos e Acoplamento de Válvulas**:
  - [ ] Acoplamento dinâmico definitivo do `weightedDpRel` do `ValveSizingPanel` ao `NozzleGoverning` (substituindo `0.03` fixo).
  - [ ] Queda de temperatura em carga parcial na câmara da roda reguladora (Eq. 6.29) em `nozzleGoverning.ts`.
  - [ ] Curva de perda de escape (*exhaust loss curve*) em função de $c_{2z}$ no último estágio.
  - [ ] Selagens de eixo (*gland steam*) e retorno de fugas no balanço de massa.
- [ ] **Fase 5A — Dados Reais de Cascata**:
  - [ ] Preencher `StageCascadeIn` (`b`, `Z`, `O`, `Δ_kr`, `β_1sk`) nos presets `modelo_1.tmx.json` e `modelo_2.tmx.json`.
- [ ] **Fase 5B — Correlações Aerodinâmicas Completas (`losses.ts`)**:
  - [ ] Correção por número de Reynolds ($Re = c \cdot b / \nu$).
  - [ ] Correlação completa de perdas (Kacker & Okapuu ou Craig & Cox).
  - [ ] Correção de umidade além da regra linear de Baumann para estágios finais ($x < 0{,}95$).
- [ ] **Fase 6 — Calibração e Garantia**:
  - [ ] Substituir curvas típicas de `materials.ts` por curvas certificadas/normativas.
  - [ ] Validar potência, pressões intermediárias e temperaturas contra pontos de campo (ex.: `LP-1..LP-14` da TM 35000A e `PC1/PC4` da CTE25-34F) e travar a Tabela 3.2 (Kostyuk et al.) em `turbine.test.ts`.
- [ ] **Fase 7 — Complemento Mecânico, Dinâmica e Fabricação**:
  - [ ] Override opcional de altura fixa `h` (mm) no `GeometryEditor.tsx` (modo projeto vs. verificação/repotenciamento).
  - [ ] Massa real da bandagem (*shroud*) e cisalhamento em rebites/espigas.
  - [ ] Folgas térmicas (frio vs. quente) e velocidades críticas laterais/torcionais do rotor.
  - [ ] Importador/exportador DXF/CSV, massa/CG/$GD^2$, folha de dados (PDF/Excel) e BOM preliminar.
- [ ] **Trilha de Infraestrutura (opcional)**:
  - [ ] Migração de `data/SteamSizedb.db` (SQLite) para PostgreSQL (`pgSchema("dt_")`).
