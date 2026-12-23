# AGENTS.md — Turbimax-v4
## Registro de modificações
##
REGRA PERMANENTE: toda modificação concluída no projeto deve ganhar aqui uma linha — `- AAAA-MM-DD — o quê — commit/branch — validação`, com uma linha em branco entre registros. Entradas mais novas no topo. Manter cada entrada em uma linha; a seção "Estado em" abaixo pode ser removida quando ficar redundante ao registro.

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
