# Andamento.md — SteamSize (Turbimax-v4)

Documento de acompanhamento de modificações, andamento atual e pendências do projeto **SteamSize / Turbimax-v4** (modelagem termodinâmica e cálculo 1D/mecânico de estágios de turbinas a vapor em arquitetura unificada **Next.js 16 + Node.js + React 19**).

---

## 1. Modificações e Estrutura Implementada

Toda a aplicação foi unificada em um único projeto Next.js (sem separação entre frontend e backend):

- **Núcleo Termodinâmico, Aerodinâmico e Mecânico em TypeScript (`src/lib/turbine/`)**:
  - `iapwsIf97.ts` e `steamProps.ts`: equações oficiais **IAPWS-IF97** (Regiões 1, 2 e 4), inversões `(P, h)`, `(P, s)`, `(h, s)` e curva de saturação (`x = 1,00` e `x = 0,88`) em cache.
  - `losses.ts`, `cycleBalance.ts`, `stage1d.ts`, `solver.ts`, `curtisStage.ts`, `offdesignStage.ts`, `nozzleGoverning.ts`, `valveSizing.ts`, `powerTrain.ts`: solvers 0D/1D, multiestágio, Roda Curtis, off-design, regulação V1–V4 e válvulas (1–3 cones).
  - **Pré-Projeto Automático (Fase 1 + Válvulas/Perfis Automáticos)**:
    - `preliminaryDesign.ts`: `generatePreliminaryDesign` com arquiteturas `action`/`reaction`/`curtis_action`, limites de tensão centrífuga ($\sigma_{\text{cf}} = k\rho\omega^2 r_m l_2$), preservação de `diameter_mode`, válvulas HP escalonadas (`1..4` via `HP_VALVE_FRACTIONS`), `pipeNozzle` em AP e BP, seleção automática de perfil/pé (`selectPreliminaryProfileForStage`, `root_axial_width_mm`) e ângulo construtivo $\beta_{1\text{sk}}$ (`estimatePreliminaryBeta1Deg`, `chord_axial_mm`, `inlet_blade_angle_deg`) sincronizados diretamente com `GeometryEditor.tsx` e `ValveSizingPanel.tsx`.
  - **Acoplamento Aerodinâmico Real (Fase 2)**:
    - `stage1d.ts` e `turbine.ts`: parâmetros opcionais de cascata (`StageCascadeIn`, `computeCascadeDerivedParams` com $\sin\alpha_1 \approx O_1/t_1$).
    - `losses.ts` e `solver.ts`: decomposição de perdas (`cascade_loss_breakdown` com bordo de fuga $\zeta_{\text{кр}}$, onda, incidência e secundária $\bar{l}, \bar{t}$).
    - `radialEquilibrium.ts`: equilíbrio radial em 3 planos (raiz, médio e ponta) por vórtice livre para estágios com $l_2 / D_m > 0{,}25$.
  - **Mecânica Avançada, Materiais, Fluência e Fadiga (Fase 3)**:
    - `materials.ts`: catálogo de materiais (`X20CrMo13`, `X22CrMoV12-1`, `GENERIC_STEEL` e aços de rotor `28CrMoNiV4-9`, `30CrMoNiV5-11`, `21CrMoV5-7`, `26NiCrMoV14-5`), interpolação térmica, curvas LMP, semáforo de fator de segurança (`ok | warning | fail`), metadados de origem (`dataSource`/`standardRef`/`notes`) e helper `buildCertifiedMaterialSpec`.
    - `sectionProperties.ts`: integração geométrica pelo Teorema de Green (`I_min`, `I_max`, `W_min`, `W_max` com discretização de arcos) e tensão combinada na raiz (`computeCombinedRootStressMPa`).
    - `creep.ts`: parâmetro de Larson-Miller (`P_LM`), estimativa de tempo até ruptura (`t_r`) e governança automática entre escoamento e fluência.
    - `fatigue.ts`: critério de Goodman modificado para fadiga de alto ciclo (HCF).
    - `mechanics.ts`: `resolveStageCatalog`, `evaluateBladeRootStressFromCatalog`, `computeStageAeroForces` ($R_u$, $R_a$), `computeNetAxialThrust` (incluindo `drumSteps`), `computeShaftTorsion`, `evaluateHG20RootDetails`, `evaluateTBRootDetails`, `ShroudSpec`/`evaluateShroudStress` e `computeRotorInertia` ($GD^2 = 4J$).
    - `campbell.ts`: análise modal 1F engaste–livre, enrijecimento centrífugo de Southwell, harmônicos `1EO–6EO` e `NPF`.
  - **Perdas de Fronteira, Vazamentos e Acoplamento de Válvulas (Fase 4)**:
    - `exhaustLoss.ts`: curva/difusor de perda de escape em função de $c_{2z}$ (kJ/kg e kW) integrada a `solve/route.ts`.
    - `glandSeals.ts`: selagens de eixo (*gland steam*) com contabilização de fugas externas e reinjeções por estágio.
    - `nozzleGoverning.ts` / `valveSizing.ts`: acoplamento real do `weighted_dp_rel` das válvulas AP ao cálculo de regulação por grupos de bocais.
  - **Correlações Aerodinâmicas e Cascata (Fase 5)**:
    - `losses.ts`: `reynoldsLossFactor`, `computeCascadeReynolds`, `computeCascadeProfileAndSecondaryLoss` (deflexão $\Delta\beta$, passo relativo $\bar{t}$, altura relativa $\bar{l}$, Mach e $Re$) e umidade `enhanced` ($x_m < 0{,}95$, região de Wilson) mantendo retrocompatibilidade com `baumann`.
    - `stage1d.ts`, `solver.ts`, `solve/route.ts` e `turbine.ts`: integração completa das novas correlações e exposição de `Re`, `f_Re` e modo de umidade.
  - **Calibração, Garantia e Validação Industrial (Fase 6 + TM 35000A)**:
    - `calibration.test.ts`: aferição unitária ref. Tabela 3.2 (Kostyuk et al.), regressão IAPWS-IF97 (R1/R2/R4), presets reais por grandeza e validação ativa dos **14 pontos TPC (`LP-1` a `LP-14`) da TM 35000A** (consistência entálpica, aderência `NozzleGoverningSolver`, monotonicidade de `T_escape` e margem de alarme/trip em `LP-14`), mantendo `it.skip` explícito para `PC1`/`PC4` da CTE25-34F.
    - `nozzleGoverning.ts`: `downstreamLoadEfficiencyFactor` parametrizável (`downstream_low_load_knee`, `downstream_low_load_min_factor`, `downstream_low_load_exponent` e `reg_min_factor`) e recalibração de `TM35000A_NOZZLE_CFG` (`LP-1..LP-10`/`LP-12` em ±1,3% e ±3,0 °C, `LP-7` +2,9%/0,0 °C, `LP-13`/`LP-14` em +119/+108 kW e -12,3/-11,3 °C).
    - `scripts/calibration-report.ts`: relatório CLI via `npm run calibrate` (**14/14 LP + 3/3 presets OK**).
  - **Complemento Mecânico, Dinâmica e Fabricação (Fase 7 + CAD de Cascata)**:
    - `stage1d.ts` / `solver.ts`: override opcional de altura fixa `h` (`fixed_blade_heights_m`, `heightMode`).
    - `rotorDynamics.ts`: folgas térmicas (frio vs. quente) e 1ª velocidade crítica lateral/torcional do rotor.
    - `exportCad.ts`: exportação CSV/DXF R12 de perfis individuais e da **cascata montada** (`exportAssembledCascadeToDxf`, `transformPoint2D`, layers `STATOR`/`ROTOR`/`REF`, passo `t`, *stagger*, `mirrorY` e folga axial $\delta$).
    - `src/lib/exportProject.ts`: BOM preliminar e suporte à impressão limpa.
    - `src/lib/exportExcel.ts` e `src/lib/exportPdf.ts`: exportação da Folha de Dados + BOM em Excel (`exceljs`, 4 abas: `Resumo`, `Estagios_1D`, `Mecanica`, `BOM_Preliminar`) e Relatório Executivo em PDF (`jspdf` + `jspdf-autotable`, 5 blocos, aviso de material `typical` e campo de assinaturas).
  - **Catálogos de Perfis e Fixações**:
    - `fixations.ts` (`FIXATIONS_TB`, 22 tamanhos `16..140`), `fixationsHG.ts` (`HG-16`, `HG-20`), `fixationsTB25.ts`, `fixationsTB32.ts`, `fixationsTB40.ts`, `fixationsST20_2.ts`, `profiles20R60.ts`, `profiles20A115.ts`, `profiles25A115.ts`, `profiles32A115.ts`, `profiles36A115.ts` e `profiles50A127.ts`.
- **Route Handlers da API Next.js (`src/app/api/`)**:
  - Rotas ativas: `/api/health`, `/api/v1/presets`, `/api/v1/presets/[filename]`, `/api/v1/steam/saturation-dome`, `/api/v1/turbine/solve`, `/api/v1/turbine/preliminary`, `/api/v1/curtis/solve`, `/api/v1/offdesign/stodola`, `/api/v1/offdesign/stages`, `/api/v1/offdesign/nozzle-governing`, `/api/v1/valves/size`, `/api/v1/catalog` (com `component_type`) e `/api/v1/projects`.
- **Interface CAE (`src/components/turbimax/` e `src/components/steamsize/`)**:
  - Interface restaurada em **React + Tailwind** (sem dependência de `@weg-react-ui`), com barra lateral **SteamSize** (busca, ícones, recolhimento e 7 ações originais).
  - `Dashboard.tsx`: Inspector lateral, KPIs, planilha de estágios (`Ref.`, `Dc`, `Dm`, `Hd`), tabela **Equilíbrio Radial**, card **Perdas em Cascata**, card **Tensão na Raiz** (com badge `dataSource`), card **Dinâmica do Rotor & Inércia**, impressão limpa e modais **Gerar Pré-Projeto** / **Abrir Projeto**.
  - `GeometryEditor.tsx`: numeração global (`E1..En`), `Ø médio | Ø colar`, seletor `<optgroup>`, bloco **Cascata (opcional)** com seletor de **Perfil de Estator / Reversor**, `Larg. axial raiz (mm)` e override de altura fixa `h`.
  - `CatalogManagerModal.tsx` e `FieldHelp.tsx`: cadastro separado **Rotor - Perfil** e **Estator - Perfil** (`component_type` no SQLite), ajuda visual `?` e exportação CSV/DXF R12.
  - `MollierChart.tsx`, `OffDesignChart.tsx`, `NozzleGoverningChart.tsx`, `ValveSizingPanel.tsx`, `MechanicalSummaryBar.tsx`, `CampbellChart.tsx`, `RevampComparator.tsx`, `AirfoilCrossSection.tsx` e croquis paramétricos (`TB25`, `TB32`, `TB40`, `HG-16`, `HG-20`, `ST20,2`).

---

## 2. Andamento Atual

- [x] Recriação full-stack unificada Next.js 16 + Node.js + React 19 e interface React + Tailwind sem dependência WEG.
- [x] Banco local SQLite (`data/SteamSizedb.db`) com `better-sqlite3` 13.2.0 + Drizzle ORM (`dt_airfoils` com `component_type`, `dt_blade_roots`, `dt_blade_combos`, `dt_materials`, `projects`).
- [x] Catálogos `TB`, `20R60`, `20A115`, `25A115`, `32A115`, `36A115`, `50A127`, `HG-16`, `HG-20`, `ST20,2` e `Estator - Perfil`.
- [x] **Fase 1 — Pré-Projeto Automático**: `preliminaryDesign.ts`, endpoint e modal.
- [x] **Fase 2 — Acoplamento Aerodinâmico Real**: `StageCascadeIn`, decomposição de perdas e `radialEquilibrium.ts`.
- [x] **Fase 3 — Integridade Mecânica Avançada**: `creep.ts`, `fatigue.ts`, curvas LMP e `drumSteps`.
- [x] **Fase 4 — Perdas de Fronteira, Vazamentos e Válvulas**: `exhaustLoss.ts`, `glandSeals.ts` e `weighted_dp_rel`.
- [x] **Fase 5 — Correlações Aerodinâmicas e Cascata**: `reynoldsLossFactor`, `computeCascadeProfileAndSecondaryLoss`, umidade `enhanced` e card **Perdas em Cascata**.
- [x] **Fase 6 — Calibração, Garantia e Validação Industrial**: `calibration.test.ts`, metadados em `materials.ts` (`buildCertifiedMaterialSpec`), badge no `Dashboard.tsx` e `npm run calibrate`.
- [x] **Validação de Campo TM 35000A (`LP-1` a `LP-14`) + Ajuste Fino de Baixa Carga**: `downstreamLoadEfficiencyFactor` em `nozzleGoverning.ts` e recalibração de `TM35000A_NOZZLE_CFG` (`LP-1..LP-10`/`LP-12` em ±1,3% e ±3,0 °C, `LP-7` +2,9%/0,0 °C, `LP-13`/`LP-14` em +119/+108 kW e -12,3/-11,3 °C).
- [x] **Fase 7 — Complemento Mecânico, Dinâmica e Fabricação**: altura fixa `h`, `ShroudSpec`, `computeRotorInertia` ($GD^2 = 4J$), `rotorDynamics.ts`, `exportCad.ts` (CSV/DXF R12), BOM preliminar e impressão.
- [x] **Exportação DXF R12 da Cascata Montada**: `exportAssembledCascadeToDxf` em `exportCad.ts` e botão **Exportar Cascata DXF** no `Dashboard.tsx`.
- [x] **Exportação de Folha de Dados em Excel e Relatório Executivo em PDF**: `exportExcel.ts` (`exceljs`), `exportPdf.ts` (`jspdf` + `jspdf-autotable`), botões no `Dashboard.tsx` e testes em `src/lib/export.test.ts`.
- [x] **Pré-Projeto Automático — Válvulas, Bocal BP, Perfis e $\beta_{1\text{sk}}$**: HP `1..4`, `pipeNozzle` BP, sincronização de cones no `ValveSizingPanel.tsx`, seleção automática de perfil/pé/ângulo em `preliminaryDesign.ts` e refinamentos de layout em `GeometryEditor.tsx`.
- [x] **Pré-Projeto Automático — Estator/Diafragma e $\alpha_1$**: seleção automática de estator/reversor, estimativa de $\alpha_1$ por estágio e preenchimento do seletor de cascata (`npm test` **39 passed, 1 skipped**, `npm run calibrate` **14/14 LP + 3/3 presets OK**, `npx tsc --noEmit` **0 erros**, API SQLite temp **6/6**).
- [x] **Pré-Projeto Automático — Número de estágios do Modelo 2**. A estimativa passou de 12 para 8 estágios em reação e de 5 para 8 em ação. Com `fixedStagesPerSection: [7]`, o cálculo reproduz os 7 estágios da carcaça real.
- [x] **Papel do estator (`stator_role`) e arquitetura inicial no Pré-Projeto**: diferenciação por arquitetura e admissão parcial (`injector_segment` / `diaphragm` / `reverser_ring`), rótulos na cascata do `GeometryEditor.tsx` e inicialização automática de `architecture` pela reação média no modal (Modelo 2 em ação: 8 estágios automáticos ou 7 fixos).
- [x] **Interface e Pré-Projeto (`GeometryEditor`, `Planilha de Estágios` e `Z₁`/`Z₂`)**: `β₁sk (°)` alinhado na horizontal com `Larg. raiz:`, planilha dividida em **Termodinâmica 1D** (16 colunas) + **Sequência do Canal / Palhetamento** (9 colunas, linha fixa e rotativa por estágio) e estimativa automática de `Z₂` (por `Dm` e corda) e `Z₁` (por `injector_segments` ou perfil de estator, com admissão parcial apenas em `E1`).
- [x] **Sincronização de Válvulas AP (`ValveSizingPanel` ↔ `NozzleGoverningChart`)**: edição, adição ou remoção de válvulas personalizadas (testado `4→2→3→4`, `2 × 66,01 t/h`) reflete diretamente nas curvas e no ponto inspecionado, com recálculo e aviso de segmentos incompatíveis.
- [x] **Frente 1 — CFD 2D/3D**: exportação JSON/CSV por estágio com dados do solver e periodicidade na Planilha.
- [x] **Frente 2 — FEA 3D**: exportação JSON/CSV por estágio com cargas, materiais, geometria, vida e alertas na Planilha.
- [x] **Frente 3 — Rotordinâmica (API 612)**: exportação JSON/CSV com discos, inércias, folgas e triagem.
- [x] **Frente 4 — Vibração Forçada**: exportação JSON/CSV com Campbell, `1EO–6EO`, `NPF`, segmentos, SAFE e Goodman.
- [x] **UI (`MollierChart` e menu inicial)**: Diagrama de Mollier responsivo com legenda fixa de quatro cores e texto inicial atualizado para **Abrir** no menu lateral.
- [x] **Alertas de Vazão AP (`ValveSizingPanel` / `NozzleGoverningChart`)**: detecção de déficit/excesso em relação à vazão nominal (testado `132,02 / 186,30 t/h`, `-29,1%`), com botões para **Redimensionar restantes** ou **Adicionar haste**.
- [x] **Sincronização Válvulas AP ↔ `E1`**: atualização manual de `injector_segments`, `Z₁` e parcialidade de `E1`, propagando para solver 1D, Planilha, CFD e Vibração Forçada.
- [x] **Persistência Completa no SQLite + Proteção de Modelos Base**: `projectPersistence.ts` salvando/restaurando `valveSizingState`, `nozzleGoverningState`, segmentos, estator, `Z₁`/`Z₂` e altura fixa; **Modelo 1** e **Modelo 2** protegidos (`403` em `PATCH`/`DELETE`, badge `Base` e salvamento como cópia).
- [x] **Sincronização Reativa do Inspector**: propagação para válvulas AP/BP, regulação, Stodola, Campbell e os 4 exportadores CAE preservando edições personalizadas.
- [x] **Sincronização do Catálogo em Tempo Real**: reflexo imediato de cadastros/edições em editor, planilha, croquis, materiais, Campbell, solver e pré-projeto sem recarregar a página.
- [x] **Revisão Frente 1 CFD**: preservação de pressão e temperatura ausentes na saída do rotor em JSON e CSV.
- [x] **Pacote CAE Completo (`.zip`)**: bundle unificado na Planilha com os 4 pares JSON/CSV do mesmo cálculo, `manifest.json`, `README.txt` e DXF por estágio disponível.
- [x] **`RevampComparator` ↔ Válvulas e Vida**: congelamento/restauração de válvulas AP/BP, alertas de vazão e perda de carga, fluência Larson–Miller e fadiga Goodman por estágio.
- [x] **Sugestões em Dinâmica do Rotor**: `computeRotorDynamicsSuggestion` em `rotorDynamics.ts` com faixa discreta no `Dashboard.tsx` quando **Atenção**/**Crítico**.
- [x] **Bocais por Válvula AP no Pré-Projeto**: `distributeNozzlesByFractions` (maior resto) preenchendo `n_nozzles` (**Boc.**) e `injector_segments` de `E1`.
- [x] **Otimizador de Perfis e Gerador Paramétrico**: `profileOptimizer.ts` ($\eta_{oi}$ + melhor pé), `parametricProfile.ts` (preview SVG, DXF R12 e salvamento em `dt_airfoils`) e seletor de estratégia (`existing` | `new_parametric` | `auto`) no Pré-Projeto.
- [x] **Mancais e Vão Editáveis**: `bearing_span_mm`, `front_journal_diameter_mm`, `rear_journal_diameter_mm` e `shaft_equivalent_diameter_mm` no `Dashboard.tsx`, `solve/route.ts`, SQLite e `exportRotordynamics.ts`.
- [x] **Sugestões em Empuxo Axial Líquido e Torção do Eixo**: `computeAxialThrustSuggestion` e `computeShaftTorsionSuggestion` em `mechanics.ts`, com faixas discretas em `MechanicalSummaryBar.tsx` quando **Atenção**/**Crítico**.
- [x] **Sugestões em Tensão na Raiz e Diagrama de Campbell**: `computeBladeRootStressSuggestion` em `mechanics.ts` e `computeCampbellSuggestion` em `campbell.ts`, com faixas discretas em `Dashboard.tsx` e `CampbellChart.tsx` quando **Atenção**/**Crítico**.
- [x] Suíte de testes atualizada (`npm test` — **92 passed, 1 skipped, 0 failed**), `npm run calibrate` (**OK**) e `npx tsc --noEmit` (**0 erros**).

---

## 3. Pendências e Próximos Passos

### Imediato (Git)
- [x] Commitar e enviar a exportação DXF da cascata montada e os exports Excel/PDF (`main` local → `origin/main`).

### Dados Externos (Contínuo)
- [ ] Preencher e destravar o `it.skip` dos pontos `PC1`/`PC4` da **CTE25-34F** em `calibration.test.ts` quando a folha de dados for fornecida.
- [ ] Completar `StageCascadeIn` (`b`, `Z`, `O`, `Δ_kr`, `β_1sk`) nos presets reais conforme os desenhos de fabricação forem extraídos.
- [ ] Substituir as curvas típicas de `materials.ts` via `buildCertifiedMaterialSpec` quando os certificados/normas estiverem disponíveis.

### Evoluções Opcionais de Produto / Infraestrutura
- [ ] Migração de `data/SteamSizedb.db` (SQLite) para PostgreSQL (`pgSchema("dt_")`) — *adiado; projeto segue no SQLite por enquanto*.
