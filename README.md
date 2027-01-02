# Turbimax v4 CAE

Software de cálculo termodinâmico 0D/1D, dimensionamento de canal meridional, análise estrutural, simulação *off-design* e dimensionamento de válvulas para **turbinas a vapor**, em arquitetura **full-stack unificada Next.js 16 + Node.js + React 19 + TypeScript + Tailwind CSS v4** (sem separação entre frontend e backend).

---

## Principais Funcionalidades

### Núcleo Termodinâmico e Mecânico (`src/lib/turbine/`)
- **Propriedades do Vapor IAPWS-IF97 (`iapwsIf97.ts` e `steamProps.ts`)**: implementação pura em TypeScript das Regiões 1 (líquido comprimido), 2 (vapor superaquecido) e 4 (saturação/zona bifásica), com entradas `(P, T)`, `(P, h)`, `(P, s)` e `(h, s)` e curva de saturação (`x = 1,00` e limite de erosão `x = 0,88`) em cache.
- **Balanço de Ciclo 0D (`cycleBalance.ts`)**: expansão por seções com múltiplas extrações intermediárias ordenadas automaticamente e fator de retorno de calor (*reheat factor*).
- **Solver 1D de Estágio e Perdas (`stage1d.ts` e `losses.ts`)**: triângulos de velocidades (estator e rotor), trabalho de Euler, perdas de perfil/secundárias, correção por número de Reynolds (`Re`/`f_Re`), vazamento de ponta (ativo e reação em tambor), vazamento em diafragma (Eq. 3.33), admissão parcial, atrito de disco e regra de Baumann / umidade `enhanced` (região de Wilson), com alertas de engenharia (`l₂/Dm > 0,25`, `l < 12 mm`, `x < 0,88`, `Mach₁ > 1`).
- **Orquestrador Multiestágio e Multi-Seção (`solver.ts`)**: `MultiStageSolver` (fechamento de balanço de energia `< 0,1%`), `TurbineSolver` (turbina completa com extrações e fuga de pistões) e `StodolaOffDesign` (Lei de Stodola-Flügel).
- **Estágio Regulador Roda Curtis (`curtisStage.ts`)**: solver de 2 coroas de velocidade (Eqs. 2.60–2.67) com fechamento energético interno.
- **Cálculo Estrutural, Pistões, Dinâmica e Cadeia de Potência (`mechanics.ts`, `creep.ts`, `fatigue.ts`, `campbell.ts`, `rotorDynamics.ts` e `powerTrain.ts`)**: empuxo axial por estágio (Eq. 2.39), tensão centrífuga/combinada na raiz, fluência Larson–Miller, fadiga Goodman (HCF), bandagem (*shroud*) e espigas, Diagrama de Campbell 1F, folgas térmicas, 1ª crítica lateral/torcional ($N_{c1}$), inércia $GD^2 = 4J$, pistões de equilíbrio (`AK1`/`AK2`), degraus do tambor e cadeia de potência (Interna / Acoplamento / Redutor / Bornes / Garantia).
- **Off-Design Estágio a Estágio (`offdesignStage.ts`)**: propagação reversa de pressões em carga parcial (Eq. 6.14), variação do grau de reação no diâmetro médio (Eq. 6.1) e verificação de reação negativa na raiz por vórtice livre (`radialEquilibrium.ts`).
- **Regulação por Grupos de Bocais e Válvulas (`nozzleGoverning.ts` e `valveSizing.ts`)**: abertura sequencial de válvulas V1–V4 (Eq. 2.98 / Eq. 6.29), curva parametrizável de baixa carga, dimensionamento e verificação hidráulica de válvulas sede simples/dupla com 1–3 cones sequenciais por haste e verificação de bocal de admissão AP/BP.

### Interface CAE (`src/components/turbimax/` e `src/components/steamsize/`)
- **Inspector lateral** com condições de contorno, extrações intermediárias, anel injetor e geometria do canal (`Ø médio` / `Ø colar`, `ρ`, perfis, estator e cascata).
- **Diagrama de Mollier (`h–s`)** interativo em SVG com curva de saturação (`x = 1,00`), limite de erosão (`x = 0,88`), linha isentrópica (`s = const`) e linha de expansão real.
- **Perfil Meridional do Canal** (SVG clicável com cubo, ponta e destaque de alertas) e **Triângulos de Velocidades** por estágio selecionado.
- **Planilha de Estágios** dividida em Termodinâmica 1D e Sequência do Canal, com exportação do **Pacote CAE ZIP** (Frentes 1–4: CFD, FEA, Rotordinâmica, Vibração Forçada + DXF).
- **Aba Off-Design (Stodola-Flügel)**: curva de pressão vs. carga, tabela estágio a estágio sincronizada, gráfico empilhado **Vazão por Válvula (t/h)** + **Ponto Inspecionado** (Aberta/Estrangulando/Fechada) e duplo painel automático de válvulas **AP + BP** quando há extração regulada.
- **Aba Repotenciamento (Revamping)**: congelamento de Caso Base (incluindo válvulas AP/BP), tabela de deltas absolutos/relativos, fluência/fadiga por estágio, semáforo de limites e exportação CSV/PDF.
- **Aba Roda Curtis** dedicada.
- **Persistência completa em SQLite/PostgreSQL** (`/api/v1/projects`, com proteção dos modelos base **Modelo 1** e **Modelo 2**), **Exportar Excel (`.xlsx`)**, **Exportar PDF**, **Exportar Cascata DXF R12** e **Imprimir Folha**.

---

## Estrutura da Aplicação

```text
Turbimax-v4/
├── presets/                                      # Presets reais de turbinas industriais
│   ├── modelo_1.tmx.json                         # Modelo 1 (Extração + Condensação, 22 estágios)
│   ├── modelo_2.tmx.json                         # Modelo 2 (Contrapressão, 7 estágios — Ø médio)
│   └── modelo_3.tmx.json                         # Modelo 3 (Contrapressão, 7 estágios — Ø colar + perfis)
├── scripts/
│   └── calibration-report.ts                     # Relatório CLI de calibração (npm run calibrate)
├── src/
│   ├── app/
│   │   ├── layout.tsx                            # Layout raiz Next.js + tema Light/Dark
│   │   ├── (content)/
│   │   │   ├── layout.tsx                        # Layout com Navbar e Sidebar SteamSize
│   │   │   └── page.tsx                          # Página principal (Dashboard CAE)
│   │   └── api/                                  # Route Handlers Next.js (Node.js runtime)
│   │       ├── health/route.ts                   # GET  /api/health
│   │       └── v1/
│   │           ├── catalog/
│   │           │   ├── route.ts                  # GET/POST /api/v1/catalog (perfis, pés, combinações, materiais)
│   │           │   └── [kind]/[id]/route.ts      # PATCH/DELETE /api/v1/catalog/:kind/:id
│   │           ├── projects/
│   │           │   ├── route.ts                  # GET/POST /api/v1/projects (persistência SQLite/PG)
│   │           │   └── [id]/route.ts             # GET/PATCH/DELETE /api/v1/projects/:id (proteção Base)
│   │           ├── presets/
│   │           │   ├── route.ts                  # GET  /api/v1/presets
│   │           │   └── [filename]/route.ts       # GET  /api/v1/presets/:filename
│   │           ├── steam/
│   │           │   └── saturation-dome/route.ts  # GET  /api/v1/steam/saturation-dome
│   │           ├── turbine/
│   │           │   ├── solve/route.ts            # POST /api/v1/turbine/solve
│   │           │   └── preliminary/route.ts      # POST /api/v1/turbine/preliminary
│   │           ├── curtis/
│   │           │   └── solve/route.ts            # POST /api/v1/curtis/solve
│   │           ├── offdesign/
│   │           │   ├── stodola/route.ts          # POST /api/v1/offdesign/stodola
│   │           │   ├── stages/route.ts           # POST /api/v1/offdesign/stages
│   │           │   └── nozzle-governing/route.ts # POST /api/v1/offdesign/nozzle-governing
│   │           └── valves/
│   │               └── size/route.ts             # POST /api/v1/valves/size
│   ├── db/                                       # Drizzle ORM (SQLite padrão / PostgreSQL opcional)
│   │   ├── schema.ts                             # Tabelas dt_airfoils, dt_blade_roots, dt_blade_combos, dt_materials, projects
│   │   ├── index.ts                              # Conexão e inicialização do banco
│   │   └── seed.ts                               # Carga inicial do catálogo e projetos base
│   ├── lib/
│   │   ├── exportExcel.ts                        # Folha de Dados + BOM em Excel (.xlsx, 4 abas)
│   │   ├── exportPdf.ts                          # Relatório Executivo em PDF (A4, 5 blocos + assinaturas)
│   │   ├── exportCaeBundle.ts                    # Pacote CAE ZIP (CFD, FEA, Rotordinâmica, Vibração + DXF)
│   │   ├── exportProject.ts                      # BOM preliminar e exportação CSV
│   │   ├── projectPersistence.ts                 # Serialização completa e proteção de Modelo 1 / Modelo 2
│   │   ├── export.test.ts                        # Testes de exportação (Excel, PDF, CAE ZIP, Frentes 1–4, Revamp)
│   │   ├── projectPersistence.test.ts            # Testes de round-trip de persistência e proteção Base
│   │   └── turbine/                              # Núcleo de engenharia em TypeScript puro
│   │       ├── iapwsIf97.ts / steamProps.ts      # IAPWS-IF97 (Regiões 1, 2 e 4) + curva de saturação
│   │       ├── cycleBalance.ts                   # Balanço de ciclo 0D com extrações
│   │       ├── losses.ts                         # Perdas internas, Reynolds, cascata e umidade enhanced
│   │       ├── stage1d.ts / solver.ts            # Solver 1D, MultiStageSolver, TurbineSolver e Stodola
│   │       ├── preliminaryDesign.ts              # Pré-projeto automático (estágios, perfis, válvulas AP/BP e Boc.)
│   │       ├── radialEquilibrium.ts              # Equilíbrio radial em 3 planos (vórtice livre)
│   │       ├── curtisStage.ts / injector.ts      # Roda Curtis (2 coroas) e anel/segmentos de injetores
│   │       ├── offdesignStage.ts                 # Off-design estágio a estágio (Eqs. 6.1/6.14)
│   │       ├── nozzleGoverning.ts / valveSizing.ts # Regulação V1–V4, curva de baixa carga e válvulas (1–3 cones)
│   │       ├── syncHpAdmission.ts / cycleSync.ts # Sincronização reativa de válvulas AP, E1 e Inspector
│   │       ├── exhaustLoss.ts / glandSeals.ts    # Perda de escape (difusor) e selagens de eixo (gland steam)
│   │       ├── mechanics.ts / sectionProperties.ts # Empuxo, torção, bandagem (shroud), GD² e Teorema de Green
│   │       ├── materials.ts / creep.ts / fatigue.ts # Materiais (dataSource), Larson-Miller e Goodman HCF
│   │       ├── campbell.ts / rotorDynamics.ts    # Campbell 1F, folgas térmicas, Nc1 e sugestões quantitativas
│   │       ├── powerTrain.ts / revampSummary.ts  # Cadeia de potência e resumo de repotenciamento
│   │       ├── catalogRegistry.ts / catalogSync.ts # Catálogo de perfis (20R60, Série A) e pés (TB, HG, ST20,2)
│   │       ├── exportCad.ts                      # Exportação CSV e DXF R12 (perfil individual e cascata montada)
│   │       ├── exportCfd.ts / exportFea.ts       # Frentes 1 (CFD) e 2 (FEA) em JSON/CSV
│   │       ├── exportRotordynamics.ts / exportForcedVibration.ts # Frentes 3 (Rotordinâmica) e 4 (Vibração Forçada)
│   │       ├── turbine.test.ts / calibration.test.ts # Suíte de testes unitários e validação TM 35000A (LP-1..LP-14)
│   │       └── index.ts                          # Exportação pública do núcleo
│   ├── components/
│   │   ├── application/navbar/                   # Topbar, Navbar e Sidebar SteamSize (React + Tailwind)
│   │   ├── steamsize/                            # CatalogManagerModal, MaterialEditor e FieldHelp (SVGs)
│   │   └── turbimax/                             # Bancada CAE e gráficos SVG interativos
│   │       ├── Dashboard.tsx                     # Bancada principal (Inspector, KPIs, 5 abas e exportações)
│   │       ├── GeometryEditor.tsx                # Editor de extrações, canal (Dm/Dc), perfis, estator e cascata
│   │       ├── InjectorEditor.tsx                # Editor de segmentos e anel injetor (E1)
│   │       ├── ValveSizingPanel.tsx / HpFlowNotice.tsx # Dimensionamento de válvulas AP/BP e alertas de vazão
│   │       ├── CurtisPanel.tsx                   # Painel da Roda Curtis
│   │       ├── RevampComparator.tsx / RevampIntegrity.tsx # Comparador Nominal vs. Repotenciamento (fluência/fadiga)
│   │       ├── MechanicalSummaryBar.tsx          # Barra de integridade mecânica (empuxo e torção)
│   │       ├── NumericField.tsx / CalculationHelp.tsx / Icons.tsx
│   │       └── charts/                           # Mollier, Meridional, Triângulos, Off-Design, NozzleGoverning, Campbell, Airfoil e croquis de pés (HG/TB/ST20,2)
│   ├── services/
│   │   └── turbineApi.ts                         # Cliente fetch para /api/v1/*
│   ├── types/
│   │   └── turbine.ts                            # Contratos TypeScript compartilhados
│   └── utils/
│       └── exportProject.ts                      # Helpers de exportação CSV/JSON da planilha
├── AGENTS.md                                     # Registro permanente de modificações
├── Andamento.md                                  # Acompanhamento de andamento e pendências
├── drizzle.config.ts
├── next.config.mjs
├── package.json
└── tsconfig.json
```

---

## Como Executar Localmente

### Pré-requisitos
- Node.js 22+ e `npm`

```powershell
# Instalar dependências
npm install

# Executar em modo desenvolvimento (http://localhost:3000)
npm run dev

# Executar suíte de testes automatizados (76 testes)
npm test

# Executar relatório de calibração (presets + TM 35000A LP-1..LP-14)
npm run calibrate

# Validar tipagem TypeScript
npx tsc --noEmit

# Gerar build de produção
npm run build
npm run start
```

## Banco de dados

Sem `DATABASE_URL`, o SteamSize usa SQLite em `data/SteamSizedb.db` ou no caminho definido por `DATABASE_PATH`. Para PostgreSQL, defina `DATABASE_URL` no ambiente do servidor e no terminal dos comandos npm. Consulte `.env.example`. As cinco tabelas, incluindo `projects`, ficam no schema `dt_`. Use uma base dedicada e credenciais com permissão para criar esse schema.

1. Execute `npm run db:push` no destino vazio.
2. Para trazer uma base SQLite existente, suspenda gravações durante a transferência e execute `npm run db:migrate:pg` **antes** do seed. O importador abre a origem em modo de leitura, preserva os IDs, ajusta as sequências e aborta a transação se alguma tabela de destino já tiver registros. Datas sem fuso são interpretadas como UTC.
3. Execute `npm run db:seed` para incluir dados padrão ausentes. Confira catálogo e projetos antes de trocar a aplicação para a nova URL.

Retirar a URL volta a usar o arquivo SQLite. Os bancos são independentes e as gravações posteriores à importação não são sincronizadas.

## Anel injetor

Em **Dados do Projeto → Anel injetor**, informe os setores na ordem das válvulas ou use os nomes exatos do perfil de governança. A análise por válvula exige cobertura de todas as válvulas. Cada setor com vazão positiva contribui com o arco de seus bocais menos a largura de divisória atribuída a ele. Conte cada parede uma só vez. Para passos omitidos, o arco nominal definido pela parcialidade de referência, descontados os passos conhecidos, é dividido pelos bocais restantes antes de subtrair as paredes.

A admissão usa o diâmetro médio do primeiro estágio. A estimativa de borda considera meio passo por extremidade de setor ativo e energia específica u²/2 na fração afetada. Na governança, a ventilação usa altura nominal estimada por continuidade com velocidade axial de 95 m/s. Essas aproximações não foram calibradas em campo. Sem setores, o cálculo original permanece ativo.

A verificação opcional usa a temperatura de entrada, força axial ΔP·π·Dm·h e tensão de membrana cilíndrica ΔP·Dm/(2t). O semáforo compara essa tensão à curva do material selecionado. A estimativa não cobre flexão, apoios, concentrações de tensão ou fluência e não qualifica o anel para fabricação.
