# AGENTS.md — Turbimax-v4
## Registro de modificações
##
REGRA PERMANENTE: toda modificação concluída no projeto deve ganhar aqui uma linha — `- AAAA-MM-DD — o quê — commit/branch — validação`, com uma linha em branco entre registros. Entradas mais novas no topo. Manter cada entrada em uma linha; a seção "Estado em" abaixo pode ser removida quando ficar redundante ao registro.

- 2027-01-01 — Sugestões quantitativas automáticas em **Tensão na Raiz** e **Diagrama de Campbell** (`computeBladeRootStressSuggestion` em `src/lib/turbine/mechanics.ts`, `computeCampbellSuggestion` em `src/lib/turbine/campbell.ts`, faixas discretas em `Dashboard.tsx` e `CampbellChart.tsx` quando **Atenção**/**Crítico** e testes unitários em `turbine.test.ts`) — main local — `npm test` (92 aprovados, 1 ignorado, 0 falhas), `npm run calibrate` OK e `npx tsc --noEmit` (0 erros)

- 2027-01-01 — Sugestões quantitativas automáticas em **Empuxo Axial Líquido** e **Torção do Eixo** (`computeAxialThrustSuggestion` e `computeShaftTorsionSuggestion` em `src/lib/turbine/mechanics.ts`, faixas discretas em `MechanicalSummaryBar.tsx` quando **Atenção**/**Crítico** e 3 testes unitários em `turbine.test.ts`) — main local — `npm test` (90 aprovados, 1 ignorado, 0 falhas), `npm run calibrate` OK e `npx tsc --noEmit` (0 erros)

- 2027-01-01 — Campos editáveis de vão entre mancais e diâmetros dos mancais anterior/posterior (`bearing_span_mm`, `front_journal_diameter_mm`, `rear_journal_diameter_mm`, `shaft_equivalent_diameter_mm` em `turbine.ts`, `solve/route.ts` para `Nc1`/sugestão, `exportRotordynamics.ts` removendo de `bearingInputsNeeded`, bloco recolhível **Mancais / Vão** no `Dashboard.tsx` com persistência SQLite e testes em `turbine.test.ts`/`export.test.ts`) — main local — `npm test` (87 aprovados, 1 ignorado, 0 falhas), `npm run calibrate` OK e `npx tsc --noEmit` (0 erros)

- 2027-01-01 — Seletor de estratégia de perfil (`ProfileStrategy = "existing" | "new_parametric" | "auto"`) no Pré-Projeto (`preliminaryDesign.ts` com `profile_sources`/`generated_profiles`/`stageProfileMeta`, rota `POST /api/v1/turbine/preliminary`, seletor **Origem dos Perfis**, badges `Catálogo`/`Novo` e atalhos **Baixar DXF R12** / **Salvar no Catálogo** no `Dashboard.tsx`, e testes em `turbine.test.ts`) — main local — `npm test` (85 aprovados, 1 ignorado, 0 falhas), `npm run calibrate` OK e `npx tsc --noEmit` (0 erros)

- 2027-01-01 — Gerador paramétrico de perfis novos (`src/lib/turbine/parametricProfile.ts` com `optimizeCascadeParameters`, `generateParametricAirfoilPoints`, `generateParametricProfile` e `exportParametricProfileToDxf` em DXF R12 com layers `PROFILE`/`CAMBER`/`REF`, rota `POST /api/v1/turbine/parametric-profile`, modal `ParametricProfilePanel.tsx` integrado ao `Dashboard.tsx` com preview SVG, download DXF e salvamento em `dt_airfoils`, e testes em `turbine.test.ts`) — main local — `npm test` (82 aprovados, 1 ignorado, 0 falhas), `npm run calibrate` OK e `npx tsc --noEmit` (0 erros)

    - 2027-01-01 — Ranqueamento automático de perfis por rendimento ($\eta_{oi}$) e seleção do melhor pé no Pré-Projeto (`src/lib/turbine/profileOptimizer.ts` com `rankRotorProfileAndRootForStage` e `rankStatorProfileForStage`, integração em `preliminaryDesign.ts` e `/api/v1/turbine/preliminary/route.ts`, nota discreta `selectionReasons` no `Dashboard.tsx` e testes em `turbine.test.ts`) — main local — `npm test` (79 aprovados, 1 ignorado, 0 falhas), `npm run calibrate` OK e `npx tsc --noEmit` (0 erros)

    - 2027-01-01 — Distribuição automática de bocais por válvula AP (`distributeNozzlesByFractions` pelo método de maior resto, `n_nozzles` em `suggestedValves.hp` e `injector_segments` sincronizados em `preliminaryDesign.ts`, propagação para coluna **Boc.** no `ValveSizingPanel.tsx` e `Dashboard.tsx`, teste para 1–4 válvulas em `turbine.test.ts`) — main local — `npm test` (76 aprovados, 1 ignorado, 0 falhas), `npm run calibrate` OK e `npx tsc --noEmit` (0 erros)

    - 2027-01-01 — Sugestões quantitativas automáticas no cartão **Dinâmica do Rotor & Inércia** (`computeRotorDynamicsSuggestion` em `src/lib/turbine/rotorDynamics.ts`, faixa discreta em `Dashboard.tsx` quando **Atenção**/**Crítico** e teste unitário em `turbine.test.ts` com 6000 rpm / 6722 rpm) — main local — `npm test` (75 aprovados, 1 ignorado, 0 falhas) e `npx tsc --noEmit` (0 erros)

    - 2027-01-01 — Atualização da seção 2 de Andamento.md e checkpoint do pacote CAE, Revamp, persistência e sincronizações — main — npm test (74 aprovados, 1 ignorado, 0 falhas), calibração OK e TypeScript sem erros

    - 2027-01-01 — Revamp com congelamento e restauração de válvulas AP/BP, alertas de vazão e perda de carga, fluência Larson–Miller e fadiga Goodman por estágio — main local — npm test (74 aprovados, 1 ignorado, 0 falhas), renderização React com e sem válvulas, npm run calibrate OK e npx tsc --noEmit sem erros

    - 2027-01-01 — Pacote CAE ZIP na Planilha com quatro pares JSON/CSV do mesmo cálculo, manifesto, README e DXF por estágio disponível — main local — npm test (71 aprovados, 1 ignorado, 0 falhas), ZIP reaberto com e sem DXF, npm run calibrate OK e npx tsc --noEmit sem erros

    - 2027-01-01 — Frente 1 CFD revisada com preservação de pressão e temperatura ausentes na saída do rotor em JSON e CSV — main local — npm test (70 aprovados, 1 ignorado, 0 falhas) e npx tsc --noEmit sem erros

    - 2027-01-01 — Sincronização do catálogo com editor, planilha, croquis, materiais, Campbell, solver e pré-projeto, com aviso de exclusão e migração SQLite — main local — npm test (69 aprovados, 1 ignorado, 0 falhas), npm run calibrate OK, npx tsc --noEmit sem erros, CRUD de combinação em SQLite isolado e renderização React

    - 2027-01-01 — Sincronização reativa do Inspector com válvulas AP/BP, regulação, Stodola, Campbell e quatro exportadores CAE, preservando ajustes personalizados — main local — npm test (68 aprovados, 1 ignorado, 0 falhas), calibração OK, npx tsc --noEmit sem erros e testes de rotas e renderização React

    - 2027-01-01 — Persistência completa de projetos no SQLite (`valveSizingState`, `nozzleGoverningState`, segmentos/estator/Z₁/Z₂/altura fixa, recálculo automático ao abrir) e proteção de **Modelo 1** e **Modelo 2** contra sobrescrita/exclusão (`403` em `PATCH`/`DELETE`, badge `Base`, salvar como cópia) com `projectPersistence.ts` e `projectPersistence.test.ts` — main local — `npm test` (65 aprovados, 1 ignorado, 0 falhas), `npm run calibrate` OK e `npx tsc --noEmit` (0 erros)

    - 2027-01-01 — Sincronização manual das válvulas AP com segmentos, Z₁ e parcialidade de E1, recálculo e exportações — main local — API 4 para 2 (12 / 12), CFD 15 graus, NPF 2400 Hz, npm test (62 aprovados, 1 ignorado, 0 falhas), calibração OK e npx tsc --noEmit sem erros

    - 2027-01-01 — Atualização da seção 2 de Andamento.md e checkpoint dos alertas de vazão AP — main — npm test (59 aprovados, 1 ignorado, 0 falhas), calibração OK e TypeScript sem erros

    - 2027-01-01 — Alertas de vazão AP com redistribuição e haste para o déficit — main local — React 132,02 / 186,30 t/h (-29,1%), npm test (59 aprovados, 1 ignorado, 0 falhas) e npx tsc --noEmit sem erros

    - 2027-01-01 — Atualização da seção 2 de Andamento.md e checkpoint das quatro frentes, Mollier e menu inicial — main — npm test (57 aprovados, 1 ignorado, 0 falhas), calibração OK e TypeScript sem erros

    - 2027-01-01 — Frente 4 Vibração Forçada em JSON/CSV com Campbell, 1EO a 6EO, NPF, segmentos, SAFE e Goodman — main local — npm test (57 aprovados, 1 ignorado, 0 falhas), cruzamento 6EO, API com TB25 e npx tsc --noEmit sem erros

    - 2027-01-01 — Frente 3 Rotordinâmica em JSON/CSV com discos, inércias, folgas e triagem para API 612 — main local — npm test (54 aprovados, 1 ignorado, 0 falhas), API com 3 estágios e npx tsc --noEmit sem erros

    - 2027-01-01 — Texto inicial da aba de análise atualizado para Abrir no menu lateral — main local — rótulos conferidos no menu e na janela de projetos e git diff --check OK

    - 2027-01-01 — Frente 2 FEA por estágio com cargas, materiais, geometria, vida e alertas em JSON/CSV na Planilha — main local — npm test (51 aprovados, 1 ignorado, 0 falhas), API com TB25 e npx tsc --noEmit sem erros

    - 2027-01-01 — Legenda fixa do diagrama de Mollier com quatro cores e sem controles de visibilidade — main local — npx tsc --noEmit sem erros e conferência do JSX

    - 2027-01-01 — Diagrama de Mollier responsivo com eixos maiores e margem de entropia adaptativa — main local — npx tsc --noEmit, SVG React 480 x 360 e git diff --check OK

    - 2027-01-01 — Frente 1 CFD por estágio com dados do solver, periodicidade e exportação JSON/CSV na Planilha — main local — npm test (49 aprovados, 1 ignorado, 0 falhas), API com 2 estágios, npm run calibrate OK e npx tsc --noEmit sem erros

    - 2027-01-01 — Atualização do Andamento.md e checkpoint de interface, palhetamento, Z₁/Z₂ e válvulas AP — main — npm test (46 aprovados, 1 ignorado, 0 falhas), calibração OK e TypeScript sem erros

    - 2027-01-01 — Sincronização das válvulas AP personalizadas com curvas e ponto inspecionado, recálculo e aviso de segmentos incompatíveis — main local — componentes e rotas locais com 4→2→3→4 válvulas (2 × 66,01 t/h), npm test (46 aprovados, 1 ignorado, 0 falhas) e npx tsc --noEmit sem erros

    - 2027-01-01 — Estimativa de Z₂ por Dm e corda e de Z₁ por segmentos ou perfil de estator no pré-projeto, com admissão parcial apenas em E1 — main local — npm test (46 aprovados, 1 ignorado, 0 falhas), npm run calibrate OK e npx tsc --noEmit sem erros

    - 2027-01-01 — Planilha dividida em Termodinâmica 1D e Sequência do Canal com linhas fixa e rotativa por estágio — main local — npx tsc --noEmit sem erros, npm test (44 aprovados, 1 ignorado), renderização React (16 e 9 colunas, 3 estágios), largura visual pendente

    - 2027-01-01 — Sete colunas de estator e rotor na Planilha de Estágios com geometria do cálculo — main local — npx tsc --noEmit sem erros, npm test (44 aprovados, 1 ignorado, 0 falhas), 23 colunas e duas seções verificadas

    - 2027-01-01 — Alinhamento horizontal de β₁sk e Larg. raiz (mm) no GeometryEditor — main local — npx tsc --noEmit sem erros

    - 2027-01-01 — Campo β₁sk antes da largura axial da raiz em GeometryEditor e marcador de cascata por parâmetros preenchidos — main local — npx tsc --noEmit sem erros e 8 cenários do marcador verificados

    - 2027-01-01 — Consolidação de estator, arquitetura inicial, injetores, suporte opcional a PostgreSQL com SQLite padrão e documentação — main — git diff --cached --check OK

    - 2027-01-01 — Registro do adiamento da migração para PostgreSQL na seção 3 de Andamento.md — main local — revisão documental

    - 2027-01-01 — Atualização da seção 2 de Andamento.md com papel do estator, arquitetura inicial e 42 testes aprovados — main local — revisão documental

    - 2027-01-01 — Item 3 sem dados oficiais fornecidos para integração, mantidos PC1/PC4 em it.skip, cascatas dos presets e curvas típicas dos materiais — main local — npm test (42 aprovados, 1 ignorado, 0 falhas), npm run calibrate (14/14 LP + 3/3 presets OK) e npx tsc --noEmit (0 erros)

    - 2027-01-01 — Papel do estator (stator_role) por arquitetura e admissão parcial, rótulos na cascata e arquitetura inicial pela reação média no pré-projeto (Modelo 2 em ação, 8 estágios automáticos ou 7 fixos) — main local — npm test (42 aprovados, 1 ignorado, 0 falhas), npm run calibrate (14/14 LP + 3/3 presets OK) e npx tsc --noEmit (0 erros)

    - 2027-01-01 — Atualização do Andamento.md e publicação do pré-projeto com estator, α₁ e revisão de estágios do Modelo 2 — 715a6e1 (origin/main) — git diff --cached --check OK e git push origin main confirmado (eae43bf..715a6e1)

    - 2026-12-31 — Revisão de Z com velocidades Curtis e média da rampa, Dm de referência, avisos e parâmetros opcionais no pré-projeto do Modelo 2 (reação 12 → 8 estágios, ação 5 → 8, carcaça fixa 7) — main local — npm test (40 aprovados, 1 ignorado, 0 falhas), npm run calibrate (14/14 LP + 3/3 presets OK) e npx tsc --noEmit (0 erros)

    - 2026-12-31 — Seleção automática de estator/diafragma (stator e reversor), estimativa de α₁ por estágio e preenchimento do seletor de cascata — main local — npm test (39 aprovados, 1 ignorado, 0 falhas), npm run calibrate (14/14 LP + 3/3 presets OK), npx tsc --noEmit (0 erros) e API com SQLite temporário (6/6)

    - 2026-12-31 — Seleção automática de perfil, pé (`profile_ref`, `root_axial_width_mm`) e ângulo construtivo $\beta_{1\text{sk}}$ (`cascade` com `chord_axial_mm` e `inlet_blade_angle_deg`) por estágio em `src/lib/turbine/preliminaryDesign.ts` (`selectPreliminaryProfileForStage`, `estimatePreliminaryBeta1Deg`, `assignedProfileStages`), aplicado diretamente no `Dashboard.tsx`/`GeometryEditor.tsx` e coberto em `turbine.test.ts` — main local — `npm test` (36 passed, 1 skipped, 0 failed), `npm run calibrate` (14/14 LP + 3/3 presets OK) e `npx tsc --noEmit` (0 erros)

    - 2026-12-31 — Adicionado cálculo de `pipeNozzle` (`Bocal Admissão BP`) no grupo BP (`suggestedValves.lp`) em `src/lib/turbine/preliminaryDesign.ts` (sincronizado automaticamente pelo `ValveSizingPanel.tsx` via `Dashboard.tsx`) e cobertura no teste de `generatePreliminaryDesign` em `turbine.test.ts` — main local — `npm test` (36 passed, 1 skipped, 0 failed) e `npx tsc --noEmit` (0 erros)

    - 2026-12-31 — Limitadas e escalonadas as válvulas de HP para `1 | 2 | 3 | 4` em `src/lib/turbine/preliminaryDesign.ts` (`HP_VALVE_FRACTIONS`: `[1.0]`, `[0.60, 0.40]`, `[0.42, 0.43, 0.15]`, `[0.35, 0.35, 0.15, 0.15]` + clamp `1..4`) e adicionadas opções `1` e `2` ao seletor **Qtd. AP** no modal de Pré-Projeto em `Dashboard.tsx` — main local — `npm test` (36 passed, 1 skipped, 0 failed) e `npx tsc --noEmit` (0 erros)

    - 2026-12-31 — Removido o seletor duplicado **Material da Palheta** do modal **Gerar Pré-Projeto Automático** em `src/components/turbimax/Dashboard.tsx` (passando a usar apenas a seleção já existente em **Dados do Projeto**) — main local — revisão direta

    - 2026-12-31 — Padronizados os textos `Seção N (X est.)` e `+ Estágio` para `11px` (`text-[11px]`) em `src/components/turbimax/GeometryEditor.tsx` — main local — revisão direta

    - 2026-12-31 — Movida a seleção `Ø médio` / `Ø colar` em `src/components/turbimax/GeometryEditor.tsx` para depois de **Geometria do Canal**, em `11px` com checkboxes mutuamente exclusivos — main local — `npx tsc --noEmit` (0 erros)

    - 2026-12-31 — Sincronização automática de `suggestedValves` (AP/BP) e cones sequenciais (`l_cone1_mm`, `alpha_cone1_deg`, `l_cone2_mm`, `alpha_cone2_deg`, `d1_mm`, `d2_mm`, `stroke_mm`, `pipeNozzle`) do Pré-Projeto Automático para o `ValveSizingPanel.tsx` via `Dashboard.tsx` (incluindo `weightedDpRel` AP) — main local — `npx tsc --noEmit` (0 erros)

    - 2026-12-31 — Exportação de Folha de Dados + BOM em Excel (`src/lib/exportExcel.ts` com `exceljs`, 4 abas: `Resumo`, `Estagios_1D`, `Mecanica`, `BOM_Preliminar`) e Relatório Executivo em PDF (`src/lib/exportPdf.ts` com `jspdf` + `jspdf-autotable`, 5 blocos + aviso de material `typical` + assinaturas), botões **Exportar Excel (.xlsx)** e **Exportar PDF** no `Dashboard.tsx` e testes em `src/lib/export.test.ts` — `b1c7367` (`origin/main`) — `npm test` (36 passed, 1 skipped, 0 failed), `npm run calibrate` (14/14 LP + 3/3 presets OK) e `npx tsc --noEmit` (0 erros)

    - 2026-12-31 — Exportação DXF R12 da cascata montada em `src/lib/turbine/exportCad.ts` (`transformPoint2D`, `CascadeDxfBladeSpec`, `AssembledCascadeDxfOptions`, `exportAssembledCascadeToDxf` com layers `STATOR`/`ROTOR`/`REF`, passo `t`, *stagger*, `mirrorY` e folga axial $\delta$), botão **Exportar Cascata DXF** no `Dashboard.tsx` e teste unitário em `turbine.test.ts` — `b1c7367` (`origin/main`) — `npm test` (34 passed, 1 skipped, 0 failed), `npm run calibrate` (14/14 LP + 3/3 presets OK) e `npx tsc --noEmit` (0 erros)

    - 2026-12-31 — Checkpoint Git das Fases 1–7 e calibração TM 35000A (`LP-1..LP-14`), com `/node_modules` descomentado no `.gitignore` e `data/SteamSizedb.db` ignorado — `a223007` (`origin/main`) — `git push origin main` OK (`956a3e1..a223007`)

    - 2026-12-31 — Ajuste fino da curva de baixa carga em `src/lib/turbine/nozzleGoverning.ts` (`downstreamLoadEfficiencyFactor` parametrizável com `downstream_low_load_knee`, `downstream_low_load_min_factor`, `downstream_low_load_exponent` e `reg_min_factor`) e recalibração de `TM35000A_NOZZLE_CFG` em `calibration.test.ts` e `scripts/calibration-report.ts` (`LP-1..LP-10`/`LP-12` em ±1,3% e ±3,0 °C, `LP-7` +2,9%/0,0 °C, `LP-13`/`LP-14` reduzidos para +119/+108 kW e -12,3/-11,3 °C) — main local — `npm test` (33 passed, 1 skipped, 0 failed), `npm run calibrate` (14/14 LP + 3/3 presets OK) e `npx tsc --noEmit` (0 erros)

    - 2026-12-31 — Validação de campo TM 35000A (`LP-1` a `LP-14`) ativada em `src/lib/turbine/calibration.test.ts` (consistência entálpica TPC, aderência `NozzleGoverningSolver`, monotonicidade de `T_escape` e margem de alarme/trip em `LP-14`, mantendo `it.skip` para `PC1`/`PC4` da CTE25-34F) e tabela de resíduos em `scripts/calibration-report.ts` (14/14 OK; resíduos máximos em baixa carga: `LP-13` +212 kW / -21,8 °C, `LP-14` +201 kW / -21,0 °C) — main local — `npm test` (32 passed, 1 skipped, 0 failed), `npm run calibrate` (14/14 LP + 3/3 presets OK) e `npx tsc --noEmit` (0 erros)

    - 2026-12-31 — Fase 7 (Complemento Mecânico, Dinâmica e Fabricação): override de altura fixa `h` (`fixed_blade_heights_m`, `heightMode`) em `stage1d.ts`/`solver.ts`/`GeometryEditor.tsx`, bandagem `ShroudSpec`/`evaluateShroudStress` e inércia `computeRotorInertia` ($GD^2 = 4J$) em `mechanics.ts`, módulo `src/lib/turbine/rotorDynamics.ts` (folgas térmicas frio/quente e 1ª crítica lateral/torcional), exportação CAD `src/lib/turbine/exportCad.ts` (CSV/DXF R12) em `CatalogManagerModal.tsx`, BOM preliminar `src/lib/exportProject.ts` + card **Dinâmica do Rotor & Inércia** e impressão em `Dashboard.tsx`, e testes em `turbine.test.ts` — main local — `npm test` (29 passed, 1 skipped, 0 failed), `npm run calibrate` (3/3 presets OK) e `npx tsc --noEmit` (0 erros)

    - 2026-12-31 — Fase 6 (Calibração, Garantia e Validação Industrial): suíte `src/lib/turbine/calibration.test.ts` (aferição unitária ref. Tabela 3.2 Kostyuk, IAPWS-IF97 R1/R2/R4, presets reais por grandeza e `it.skip` para pontos de campo `LP-1..LP-14`/`PC1`/`PC4`), metadados `dataSource`/`standardRef`/`notes` e helper `buildCertifiedMaterialSpec` em `materials.ts` com badge discreto no `Dashboard.tsx`, e script CLI `scripts/calibration-report.ts` (`npm run calibrate`) — main local — `npm test` (28 passed, 1 skipped, 0 failed), `npm run calibrate` (3/3 presets OK) e `npx tsc --noEmit` (0 erros)

    - 2026-12-31 — Integração do commit `8d1b9b9` de `origin/Pbranco` (Fases 3, 4 e 5A/5B: `creep.ts`, `fatigue.ts`, `exhaustLoss.ts`, `glandSeals.ts`, `Estator - Perfil` e `component_type` em `data/SteamSizedb.db`), preservando interface local sem WEG — main local — `npm test` (24/24 passed) e `npx tsc --noEmit` (0 erros)

    - 2026-12-31 — Fase 5 (Correlações Aerodinâmicas e Cascata): `reynoldsLossFactor`, `computeCascadeReynolds`, `computeCascadeProfileAndSecondaryLoss` (deflexão $\Delta\beta$, $\bar{t}$, $\bar{l}$, Mach) e umidade `enhanced` ($x_m < 0{,}95$) em `losses.ts`, integração em `stage1d.ts`/`solver.ts`/`solve/route.ts`/`turbine.ts`, seletor opcional de **Perfil de Estator / Reversor** em `GeometryEditor.tsx`, card compacto `Perdas em Cascata` (`Re`, `f_Re`, modo de umidade) no `Dashboard.tsx` e testes em `turbine.test.ts` — main local — `npm test` (24/24 passed) e `npx tsc --noEmit` (0 erros)

    - 2026-12-31 — Restauração da barra lateral SteamSize em React e Tailwind com busca, ícones, recolhimento e sete ações originais — main local — TypeScript sem erros, HTTP 200 com sete ações e CSS verificado

    - 2026-12-31 — Instalação de better-sqlite3 13.2.0 e Drizzle, criação e carga inicial de data/SteamSizedb.db — main local — SQLite 3.54.1, HTTP 200 em /, /api/v1/catalog e /api/v1/projects

    - 2026-12-31 — Atualização local até 4c64ef9 de origin/Pbranco, preservando interface sem WEG e título SteamSize — main — npm test (21/21)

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

    - 2026-12-29 — Substituição da interface WEG por React e Tailwind no Turbimax, lockfile com registro público e escopo TypeScript da aplicação ativa — workspace local — 18/18 testes, TypeScript sem erros, página e API HTTP 200, CSS verificado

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

    - 2026-12-22 — Integração de `bladeStress` (`StageBladeStress`) em `src/types/turbine.ts`, no Route Handler `src/app/api/v1/turbine/solve/route.ts` via `evaluateBladeRootStressFromCatalog` e exibição do card **Tensão na Raiz** no `Dashboard.tsx` — workspace local — `npm test` (12/12 passed) e `npx tsc --noEmit` (0 erros)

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
