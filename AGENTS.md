# AGENTS.md — Turbimax-v4
## Registro de modificações
##
REGRA PERMANENTE: toda modificação concluída no projeto deve ganhar aqui uma linha — `- AAAA-MM-DD — o quê — commit/branch — validação`, com uma linha em branco entre registros. Entradas mais novas no topo. Manter cada entrada em uma linha; a seção "Estado em" abaixo pode ser removida quando ficar redundante ao registro.

- 2026-12-30 — Adição da aba **Perfis Salvos (`N`)** no modal **Estator / Reversor - Perfil** (`CatalogManagerModal.tsx`) com tabela de perfis `reversor`, preview SVG (`AirfoilCrossSection`), edição via `PATCH /api/v1/catalog/airfoil/[id]` (suporte a `axialChordMm`/`trailingEdgeMm`) e exclusão com confirmação inline via `DELETE`, além de cores padronizadas no banner de feedback — workspace local — `npm test` (24/24 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Discretização e renderização de todos os arcos (`R1..Rn`) no contorno de perfis: criação de `expandContourWithArcs` em `src/lib/turbine/sectionProperties.ts` (usado na integração por Teorema de Green) e atualização de `AirfoilCrossSection.tsx` (contorno curvo fiel ao CAD, `viewBox` expandido e legenda inferior dinâmica com primeiro/último ponto e `closingArcId` real) — workspace local — `npm test` (24/24 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Ajuste do modal **Estator / Reversor - Perfil** (`CatalogManagerModal.tsx`) mantendo apenas dados intrínsecos do desenho (`Corda axial b` e `Bordo de fuga Δ_kr`, com `FieldHelp`) e removendo Garganta/Ângulos do cadastro do perfil isolado; adição do seletor **Estator (catálogo)** no bloco **Cascata (opcional)** do `GeometryEditor.tsx` para preencher `b` e `Δ_kr` automaticamente — workspace local — `npm test` (24/24 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Separação **Rotor - Perfil** e **Reversor - Perfil**: adição de `component_type` (`"rotor" | "reversor"`, default `"rotor"`) e campos de cascata (`axial_chord_mm`, `throat_mm`, `trailing_edge_mm`, `inlet_angle_deg`, `outlet_angle_deg`) em `dt_airfoils` (`src/db/schema.ts`, SQLite migrado com 17 perfis preservados como `rotor`), suporte a `?componentType` e campos de reversor em `/api/v1/catalog`, renomeação de **Perfil / Pé** → **Rotor - Perfil** + adição de **Reversor - Perfil** na `Sidebar.tsx`, e modo `"rotor" | "reversor"` em `Dashboard.tsx` e `CatalogManagerModal.tsx` — workspace local — `npm test` (24/24 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Fases 5A e 5B (Dados Reais nos Presets + Correlações Aerodinâmicas Completas): adição de `gland_seals` e `e_partial_first_stage: 0.8588` em `presets/modelo_2.tmx.json`, `gland_seals` e `blade_count_nozzle: 33` (E1) em `presets/modelo_1.tmx.json`; criação de `reynoldsLossFactor`, `computeCascadeProfileAndSecondaryLoss` (deflexão $\Delta\beta$, $\bar{t}$, $\bar{l}$, $Re$) e modo `"enhanced"` em `StageLosses.wetness_loss` (`losses.ts`/`solver.ts`), e testes em `turbine.test.ts` — workspace local — `npm test` (24/24 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Fase 4 (Perdas de Fronteira, Vazamentos e Acoplamento de Válvulas): criação de `src/lib/turbine/exhaustLoss.ts` (curva/difusor de perda de escape por $c_{2z}$) e `src/lib/turbine/glandSeals.ts` (selagens de eixo / gland steam), acoplamento real `weighted_dp_rel` de `ValveSizingPanel.tsx` → `Dashboard.tsx` → `NozzleGoverningChart.tsx` → `/api/v1/offdesign/nozzle-governing`, integração de `exhaust_loss` e `gland_seals` em `solve/route.ts` e `Dashboard.tsx`, e testes em `turbine.test.ts` — workspace local — `npm test` (23/23 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Fase 3 (Integridade Mecânica Avançada): criação de `src/lib/turbine/creep.ts` (Larson-Miller + governança automática escoamento/fluência), `src/lib/turbine/fatigue.ts` (Goodman HCF), curvas LMP em `materials.ts`, suporte a `drumSteps` em `computeNetAxialThrust` (`mechanics.ts`), integração em `solve/route.ts` (`design_life_hours`, `bearing_max_thrust_kn`, `governingMode`, `creep`, `fatigue`), seletor **Vida de projeto (fluência)** e badges/indicadores no `Dashboard.tsx`, e testes em `turbine.test.ts` — workspace local — `npm test` (22/22 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Preservação automática de `Ø colar` / `Ø médio` no **Pré-Projeto Automático**: `diameterMode` e `sectionDiameterModes` com $D_c$ constante por seção em `src/lib/turbine/preliminaryDesign.ts`, leitura direta do `diameter_mode` de `req.sections_geometry` no `Dashboard.tsx` (sem seletor duplicado no modal) e teste em `turbine.test.ts` — workspace local — `npm test` (21/21 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Limpeza de dados residuais da aba **Off-Design (Stodola)** em **Novo Projeto**: `sessionKey` (`projectResetCounter`) e `hasSolverData` em `Dashboard.tsx`, remoção de defaults hardcoded da TM 35000A e estados vazios limpos em `OffDesignChart.tsx`, `NozzleGoverningChart.tsx` e `ValveSizingPanel.tsx` — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Fase 2 (Acoplamento Aerodinâmico Real): parâmetros opcionais de cascata (`StageCascadeIn`, `computeCascadeDerivedParams` com $\sin\alpha_1 \approx O_1/t_1$) em `stage1d.ts`/`turbine.ts`, decomposição de perdas (`cascade_loss_breakdown` com bordo de fuga $\zeta_{\text{кр}}$, onda, incidência e secundária $\bar{l}, \bar{t}$) em `losses.ts`/`solver.ts`, módulo de equilíbrio radial em 3 planos `src/lib/turbine/radialEquilibrium.ts` (vórtice livre), integração em `solve/route.ts`, bloco expansível **Cascata (opcional)** em `GeometryEditor.tsx`, tabela **Equilíbrio Radial** em `Dashboard.tsx` e testes em `turbine.test.ts` — workspace local — `npm test` (21/21 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Refinamentos de UI/UX: `OffDesignChart.tsx` no padrão WEG Line/Area com debounce 150 ms, `getScreenCTM().inverse()` e tooltip no cursor; padronização de badges pill Light/Dark (`Aberta`/`Estrangulando`/`Fechada`/`OK`/`Atenção`/`Crítico`) em `NozzleGoverningChart.tsx`, `MechanicalSummaryBar.tsx`, `CampbellChart.tsx` e `Dashboard.tsx`; ajuda `?` (`FieldHelp`) em todos os 9 campos do modal **Gerar Pré-Projeto Automático** — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Fase 1 (Pré-Projeto Automático): criação de `src/lib/turbine/preliminaryDesign.ts` (`generatePreliminaryDesign` com arquiteturas `action`/`reaction`/`curtis_action`, verificação de tensão centrífuga $\sigma_{\text{cf}} = k\rho\omega^2 r_m l_2$ e sugestão automática de válvulas AP/BP), endpoint `POST /api/v1/turbine/preliminary`, modal **Gerar Pré-Projeto** + resumo no `Dashboard.tsx`, ajuste de contraste Dark em `VelocityTriangles.tsx`/`MeridionalProfile.tsx` e testes em `turbine.test.ts` — workspace local — `npm test` (19/19 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Ajustes de UX: modal **Abrir Projeto** em formato de tabela com clique para selecionar, duplo clique/botão para abrir e confirmação inline para excluir (`Dashboard.tsx`), altura mínima sem rolagem no `CatalogManagerModal.tsx`, refinamento do campo **Designação** e `self-start` no `MollierChart.tsx` — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Adição da prop `align` (`left`/`right`) e das mini ilustrações SVG `RootTopWidthMiniSvg`, `RootNecksMiniSvg`, `RootHeightMiniSvg` e `RootFlankAngleMiniSvg` em `FieldHelp.tsx`, integradas aos 8 campos da aba **Pé (Fixação)** em `CatalogManagerModal.tsx` — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Criação de `src/components/steamsize/FieldHelp.tsx` (botão `?` 16×16 com popover e mini ilustrações SVG `AirfoilPointsMiniSvg` e `ClosingArcMiniSvg`) integrado aos campos da aba **Perfil (Aerofólio)** em `CatalogManagerModal.tsx` — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Persistência completa de projetos em `data/SteamSizedb.db` via `/api/v1/projects` (`GET`/`POST`) e `/api/v1/projects/[id]` (`GET`/`PATCH`/`DELETE`), integração de **Novo / Abrir / Salvar** no menu lateral `Sidebar.tsx` e `Dashboard.tsx` (com exclusão e diálogo de novo projeto) e remoção do botão **Salvar JSON** — workspace local — `npm test` (18/18 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Renomeação das tabelas de catálogo em `src/db/schema.ts` para o prefixo `dt_` (`dt_airfoils`, `dt_blade_roots`, `dt_blade_combos`, `dt_materials`, mantendo `projects`) e recriação/seed do `data/SteamSizedb.db` — workspace local — `drizzle-kit push --force`, `db:seed` (17 perfis, 28 pés, 8 combinações, 7 materiais, 3 projetos) e `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Limpeza da toolbar superior em `Dashboard.tsx` (removidos `<select>` de presets, `+ Perfil / Pé` e `Abrir JSON`, exibindo `STEAMSIZE CAE | {projectName}`) e criação do modal **Abrir Projeto / Modelo** acionado pelo item **Abrir** do menu lateral — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Padronização dos temas Light/Dark usando os tokens semânticos oficiais do WEG Design System (`bg-surface`, `bg-surface-2`, `bg-surface-3`, `border-border`, `text-foreground`, `text-neutral`, `text-neutral-muted`, `text-primary`, `bg-primary-solid`) em `CatalogManagerModal.tsx` e 20 componentes de `src/components/turbimax/` — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Criação do menu **SteamSize** na `Sidebar.tsx` com subitens (`Novo`, `Abrir`, `Perfil / Pé`, `Válvula HP`, `Válvula BP`, `Materiais`) integrados via evento `steamsize:menu-action` ao `Dashboard.tsx` — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Criação do croqui paramétrico SVG `src/components/turbimax/charts/ST20_2RootSketch.tsx` (pé garfo/cavalete `ST20,2` com rasgo escalonado, cotas e raios `R1,60`) e integração lado a lado no `Dashboard.tsx` quando `fixationCode === "ST20,2"` — workspace local — `npm test` (18/18 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Atualização visual do `MollierChart.tsx` para o padrão WEG Design System (`Line / Area Custom Color Chart`: gradiente de área WEG `#00579d`, zona de erosão sombreada, grade horizontal tracejada, crosshair vertical, tooltip flutuante e legenda interativa) — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Renomeação da aplicação de `Turbimax` para `SteamSize` em `Topbar.tsx`, `Sidebar.tsx`, `Dashboard.tsx`, `RevampComparator.tsx`, `exportProject.ts` e `package.json` — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Ajuste do botão `?` em `src/components/turbimax/CalculationHelp.tsx` para 16×16 px (`size-4 text-[10px] leading-none`) — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Criação dos catálogos `src/lib/turbine/profiles20A115.ts` (`PROFILE_20A115`, desenho `10006924753`, 16 pontos, 16 arcos, área `107,282 mm²`, peso `0,842 kg/m`) e `src/lib/turbine/fixationsST20_2.ts` (`FIXATION_ST20_2`), integração em `index.ts`, `catalogRegistry.ts`, `mechanics.ts`, `sectionProperties.ts`, `AirfoilCrossSection.tsx` e `src/db/seed.ts` (`20A115 / HG-20` e `20A115 / ST20,2`) — workspace local — `db:seed`, `npm test` (18/18 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-30 — Criação do banco SQLite `data/SteamSizedb.db` com Drizzle ORM + `better-sqlite3` (`drizzle.config.ts`, `src/db/schema.ts`, `src/db/index.ts`, `src/db/seed.ts`), API REST `/api/v1/catalog` (`GET`/`POST`/`PATCH`/`DELETE`), registry dinâmico `catalogRegistry.ts` e modal de cadastro rápido `CatalogManagerModal.tsx` integrado ao `Dashboard.tsx` e `GeometryEditor.tsx` — workspace local — `db:push`, `db:seed` (2x idempotente), `npm test` (18/18 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-29 — Ajuda de cálculo nos cinco indicadores e dois cartões mecânicos com CalculationHelp — workspace local — renderização React e git diff --check OK, tsc com erros fora dos arquivos alterados

- 2026-12-29 — Desativação do cache persistente do Turbopack em desenvolvimento em next.config.mjs — workspace local — sem panic no teste, HTTP 500 por módulos @weg-react-ui ausentes, versão offline HTTP 200 em /

- 2026-12-29 — Restauração offline do Next.js 16.2.1 e de arquivos ausentes das dependências pelo cache npm com Node.js 22.19.0 — workspace local — next --version, next dev --help, carregamento do SWC e HTTP 200 em /api/health do pacote offline

- 2026-12-28 — Adição de `allowedDevOrigins: ["10.67.4.83"]` em `next.config.mjs` para liberar acesso em rede local no `next dev` — workspace local — revisão direta

- 2026-12-23 — Simplificação do rótulo de unidade ao lado do campo de diâmetro para `mm` em `src/components/turbimax/GeometryEditor.tsx` (mantendo tooltip dinâmico `Dc`/`Dm`) — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-23 — Ajuste do rótulo de unidade no campo de diâmetro para `Dc mm` / `Dm mm` em `src/components/turbimax/GeometryEditor.tsx` — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-23 — Adição da coluna `Hd (mm)` (altura útil da palheta `Dm - Dc`) na planilha de estágios em `src/components/turbimax/Dashboard.tsx` — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-23 — Suporte a referência de diâmetro `Ø médio` (`Dm`) e `Ø colar` (`Dc`) por seção: `DiameterRefMode` em `turbine.ts`, `resolveAnnulusFromArea` e convergência `Dm = Dc + h` em `stage1d.ts`/`solver.ts`/`solve/route.ts`, seletor segmentado em `GeometryEditor.tsx`, colunas `Ref.`/`Dc (mm)`/`Dm (mm)` na planilha de estágios do `Dashboard.tsx` e teste em `turbine.test.ts` — workspace local — `npm test` (18/18 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-23 — Criação do catálogo `src/lib/turbine/profiles32A115.ts` (`PROFILE_32A115`, 16 pontos, 16 arcos, área `275,4 mm²`, peso `2,16 kg/m`) e integração em `index.ts`, `mechanics.ts`, `sectionProperties.ts`, `AirfoilCrossSection.tsx` e `turbine.test.ts` — workspace local — `npm test` (17/17 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-23 — Criação do croqui paramétrico SVG `src/components/turbimax/charts/HG20RootSketch.tsx` (lendo cotas de `getFixationHG(20)`) e integração lado a lado com `AirfoilCrossSection` no `Dashboard.tsx` quando `fixationCode === "HG-20"` — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-23 — Placeholder dinâmico `getDefaultRootWidthMm` para o campo `Larg. axial raiz` em `src/components/turbimax/GeometryEditor.tsx` (16/20/25/32/40 conforme fixação selecionada) — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-23 — Criação dos catálogos `src/lib/turbine/profiles50A127.ts` (`PROFILE_50A127`, 20 pontos, fechamento `R18`) e `src/lib/turbine/fixationsTB40.ts` (`FIXATION_TB40_50A127`), verificação `evaluateTB40RootDetails` em `mechanics.ts`, croqui SVG `src/components/turbimax/charts/TB40RootSketch.tsx`, arco de fechamento dinâmico (`closingArcId`) em `sectionProperties.ts`/`AirfoilCrossSection.tsx` e integração completa em `index.ts`, `turbine.ts`, `solve/route.ts`, `GeometryEditor.tsx`, `Dashboard.tsx` (incluindo Campbell) e `turbine.test.ts` — workspace local — `npm test` (16/16 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-23 — Criação dos catálogos `src/lib/turbine/profiles36A115.ts` (`PROFILE_36A115`) e `src/lib/turbine/fixationsTB32.ts` (`FIXATION_TB32_36A115`), verificação `evaluateTB32RootDetails` em `mechanics.ts`, croqui SVG `src/components/turbimax/charts/TB32RootSketch.tsx` e integração completa em `index.ts`, `turbine.ts`, `sectionProperties.ts`, `AirfoilCrossSection.tsx`, `solve/route.ts`, `GeometryEditor.tsx`, `Dashboard.tsx` (incluindo Campbell) e `turbine.test.ts` — workspace local — `npm test` (15/15 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-23 — Adição do pé `HG-16` em `src/lib/turbine/fixationsHG.ts`, suporte a `25A115 / HG-16` em `turbine.ts`/`mechanics.ts`/`solve/route.ts`/`GeometryEditor.tsx`, criação do croqui SVG `src/components/turbimax/charts/HG16RootSketch.tsx` integrado lado a lado no `Dashboard.tsx` e cobertura em `turbine.test.ts` — workspace local — `npm test` (14/14 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-23 — Criação do croqui paramétrico SVG `src/components/turbimax/charts/TB25RootSketch.tsx` (pé em pinheiro 2 dentes a `14°`, cotas `25 h6`, `15`, `8.75`, `27.1`) e exibição lado a lado com `AirfoilCrossSection` no `Dashboard.tsx` — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-23 — Criação do catálogo `src/lib/turbine/fixationsTB25.ts` (`FIXATION_TB25_32A115`), verificação mecânica `evaluateTB25RootDetails` em `mechanics.ts`, ampliação de `StageProfileRef` e opção `32A115 / TB-25` em `GeometryEditor.tsx`, com testes em `turbine.test.ts` — workspace local — `npm test` (14/14 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-23 — Criação do componente SVG `src/components/turbimax/charts/CampbellChart.tsx` (Diagrama de Campbell com curvas `1F_min`/`1F_max`, harmônicos `1EO–6EO`, `NPF`, faixa Nominal–Trip e tabela de margens) e integração ao `Dashboard.tsx` — workspace local — `npm test` (14/14 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-23 — Criação do módulo de análise modal e Diagrama de Campbell (`src/lib/turbine/campbell.ts` com 1º modo engaste–livre, enrijecimento centrífugo de Southwell, harmônicos 1EO–6EO e NPF), exportação em `index.ts` e teste unitário em `turbine.test.ts` — workspace local — `npm test` (14/14 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-23 — Adição dos 4 aços de rotor/eixo forjado (`28CrMoNiV4-9`, `30CrMoNiV5-11`, `21CrMoV5-7`, `26NiCrMoV14-5`) e listas `BLADE_MATERIALS`/`ROTOR_MATERIALS` em `materials.ts`, separação de `shaft_material_id` em `turbine.ts`/`solve/route.ts` e segundo seletor **Material do eixo / rotor** no Inspector do `Dashboard.tsx` — workspace local — `npm test` (13/13 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-23 — Adição do seletor **Material da palheta** (`X20CrMo13` / `X22CrMoV12-1` / `GENERIC_STEEL`) no Inspector do `Dashboard.tsx`, remoção das rotas de exemplo herdadas (`products`, `todos`, `simple-form`) e limpeza do menu em `Sidebar.tsx` — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-23 — Criação de `src/components/turbimax/MechanicalSummaryBar.tsx` (Empuxo Axial Líquido + Torção do Eixo com barra de utilização do mancal e semáforo `n_s`), exposição de `mechanicalSummary` em `FullTurbineResponse` (`src/types/turbine.ts`) e `/api/v1/turbine/solve` (`route.ts`), e renderização abaixo da faixa de KPIs no `Dashboard.tsx` — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-23 — Integração de tensão combinada (`computeCombinedRootStressMPa`), esmagamento/cisalhamento `HG-20` (`evaluateHG20RootDetails`) e semáforo de fator de segurança (`evaluateSafetyFactor`) em `StageBladeStress` (`src/types/turbine.ts`), `/api/v1/turbine/solve` (`route.ts`) e card do `Dashboard.tsx`, além de remoção de linha duplicada no `AGENTS.md` — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-23 — Criação de `src/lib/turbine/materials.ts` (catálogo de materiais + interpolação térmica + semáforo de fator de segurança), `src/lib/turbine/sectionProperties.ts` (propriedades de seção via Teorema de Green + tensão combinada), e adição de `computeStageAeroForces`, `computeNetAxialThrust`, `computeShaftTorsion`, `evaluateHG20RootDetails` e `evaluateTBRootDetails` em `mechanics.ts`, exportação em `index.ts` e testes em `turbine.test.ts` — workspace local — `npm test` (13/13 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-22 — Adição de `root_axial_width_mm` em `SectionGeometryIn`/`GeometryEditor.tsx`/`solve/route.ts`, tabela `BladeStressComparisonTable` em `RevampComparator.tsx` e componente SVG `AirfoilCrossSection.tsx` integrado ao `Dashboard.tsx` — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-22 — Integração de `bladeStress` (`StageBladeStress`) em `src/types/turbine.ts`, no Route Handler `src/app/api/v1/turbine/solve/route.ts` via `evaluateBladeRootStressFromCatalog` e exibição do card **Tensão na Raiz (Catálogo)** no `Dashboard.tsx` — workspace local — `npm test` (12/12 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-22 — Implementação de `evaluateBladeRootStressFromCatalog` e atualização de `resolveStageCatalog` (`AirfoilCatalogSummary`, `BladeRootStressInput`, `BladeRootStressResult`) em `src/lib/turbine/mechanics.ts` para cálculo de força centrífuga e tensões no aerofólio e pescoço `HG-20`, com testes em `src/lib/turbine/turbine.test.ts` — workspace local — `npm test` (12/12 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-22 — Associação do pé `HG-20` aos perfis Série A (`20A115 / HG-20`, `25A115 / HG-20`, `32A115 / HG-20`) em `StageProfileRef` (`src/types/turbine.ts`), `resolveStageCatalog` (`src/lib/turbine/mechanics.ts`), `<optgroup label="Perfis Série A / HG-20">` em `GeometryEditor.tsx` e testes em `turbine.test.ts` — workspace local — `npm test` (11/11 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-22 — Criação dos catálogos `src/lib/turbine/profiles25A115.ts` (`PROFILE_25A115`) e `src/lib/turbine/fixationsHG.ts` (`FIXATIONS_HG`, `getFixationHG`), exportação em `index.ts`, ampliação de `StageProfileRef` e `resolveStageCatalog` (`TB`, `HG`, `20R60`, `25A115`), novos `<optgroup>` em `GeometryEditor.tsx` e testes em `turbine.test.ts` — workspace local — `npm test` (11/11 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-22 — Refatoração do contrato de perfil/fixação por estágio para união discriminada `StageProfileRef` (`{ type: "TB" | "20R60"; size: number }`) em `src/types/turbine.ts`, `src/lib/turbine/mechanics.ts`, `src/components/turbimax/GeometryEditor.tsx` e `src/lib/turbine/turbine.test.ts` — workspace local — `npm test` (11/11 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-22 — Refinamento de `src/components/turbimax/GeometryEditor.tsx` (numeração sequencial global de estágios `E1..En` entre seções e seletor único agrupado `<optgroup>` para `Fixação TB` e `Perfil 20R60` sem textos entre parênteses) — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-22 — Integração dos catálogos TB e 20R60 em `src/types/turbine.ts` (`StageMechanicalRef` e campos opcionais em `SectionGeometryIn`), `src/lib/turbine/mechanics.ts` (`resolveStageCatalog`), `src/components/turbimax/GeometryEditor.tsx` (seletores por estágio) e testes em `src/lib/turbine/turbine.test.ts` — workspace local — `npm test` (11/11 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-22 — Criação do catálogo tipado de perfil 20R60 (`src/lib/turbine/profiles20R60.ts` com 12 tamanhos `16..100` e `getProfile20R60`), exportação em `src/lib/turbine/index.ts` e testes unitários em `src/lib/turbine/turbine.test.ts` — workspace local — `npm test` (11/11 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-22 — Criação do catálogo tipado de fixação TB (`src/lib/turbine/fixations.ts` com 22 tamanhos `16..140` e `getFixationTB`), exportação em `src/lib/turbine/index.ts` e testes unitários em `src/lib/turbine/turbine.test.ts` — workspace local — `npm test` (10/10 passed) e `npx tsc --noEmit` (0 erros)

- 2026-12-22 — Atualização completa do `README.md` com a arquitetura unificada Next.js 16 + Node.js + React 19, árvore de arquivos, endpoints `/api/v1/*` e comandos de execução/testes — workspace local — revisão documental

- 2026-12-22 — Suporte automático a duplo painel de válvulas **AP + BP** em `ValveSizingPanel.tsx` e `Dashboard.tsx` quando há extração regulada, além de ajustes visuais em `MollierChart.tsx` (clipPath, linha isentrópica e legenda inferior), `OffDesignChart.tsx` (sincronização automática com o preset/JSON e coluna `Seç.`) e destaque de alertas — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-22 — Paridade completa em `NozzleGoverningChart.tsx` (perfis Auto/Modelo 1/Modelo 2/Personalizado, gráfico empilhado **Vazão por Válvula (t/h)** + **Ponto Inspecionado** com estado Aberta/Estrangulando/Fechada) e `ValveSizingPanel.tsx` (tabela completa **Geometria e Vazões de Entrada** com 1–3 cones sequenciais e bocal de admissão) — workspace local — `npx tsc --noEmit` (0 erros)

- 2026-12-22 — Remoção de dependência externa `next/font/google` em `src/app/layout.tsx`, criação e integração de `NozzleGoverningChart.tsx` e `ValveSizingPanel.tsx` na aba Off-Design do `Dashboard.tsx`, e criação da suíte de testes automatizados (`src/lib/turbine/turbine.test.ts` + script `npm test`) — workspace local — `npm test` (9/9 passed) e `npm run build` (0 erros)

- 2026-12-22 — Recriação unificada full-stack do projeto Turbimax em Next.js 16 + Node.js + React 19 (núcleo termodinâmico IAPWS-IF97 e solvers 0D/1D/Curtis/Off-Design/Válvulas em `src/lib/turbine/`, 10 Route Handlers em `src/app/api/`, presets `modelo_1.tmx.json` e `modelo_2.tmx.json`, componentes CAE e gráficos SVG interativos em `src/components/turbimax/` integrados à página principal) — workspace local — `npx tsc --noEmit` (0 erros)
