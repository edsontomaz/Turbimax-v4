# Turbimax v4 CAE

Software de cálculo termodinâmico 0D/1D, dimensionamento de canal meridional, análise estrutural, simulação *off-design* e dimensionamento de válvulas para **turbinas a vapor**, em arquitetura **full-stack unificada Next.js 16 + Node.js + React 19 + TypeScript + Tailwind CSS v4** (sem separação entre frontend e backend).

---

## Principais Funcionalidades

### Núcleo Termodinâmico e Mecânico (`src/lib/turbine/`)
- **Propriedades do Vapor IAPWS-IF97 (`iapwsIf97.ts` e `steamProps.ts`)**: implementação pura em TypeScript das Regiões 1 (líquido comprimido), 2 (vapor superaquecido) e 4 (saturação/zona bifásica), com entradas `(P, T)`, `(P, h)`, `(P, s)` e `(h, s)` e curva de saturação (`x = 1,00` e limite de erosão `x = 0,88`) em cache.
- **Balanço de Ciclo 0D (`cycleBalance.ts`)**: expansão por seções com múltiplas extrações intermediárias ordenadas automaticamente e fator de retorno de calor (*reheat factor*).
- **Solver 1D de Estágio e Perdas (`stage1d.ts` e `losses.ts`)**: triângulos de velocidades (estator e rotor), trabalho de Euler, perdas de perfil/secundárias, vazamento de ponta (ativo e reação em tambor), vazamento em diafragma (Eq. 3.33), admissão parcial, atrito de disco e regra de Baumann para umidade, com alertas de engenharia (`l₂/Dm > 0,25`, `l < 12 mm`, `x < 0,88`, `Mach₁ > 1`).
- **Orquestrador Multiestágio e Multi-Seção (`solver.ts`)**: `MultiStageSolver` (fechamento de balanço de energia `< 0,1%`), `TurbineSolver` (turbina completa com extrações e fuga de pistões) e `StodolaOffDesign` (Lei de Stodola-Flügel).
- **Estágio Regulador Roda Curtis (`curtisStage.ts`)**: solver de 2 coroas de velocidade (Eqs. 2.60–2.67) com fechamento energético interno.
- **Cálculo Estrutural, Pistões e Cadeia de Potência (`mechanics.ts` e `powerTrain.ts`)**: empuxo axial por estágio (Eq. 2.39), tensão centrífuga na raiz (Eq. 5.6, limite `450 MPa`), pistões de equilíbrio (`AK1`/`AK2`), degraus do tambor e cadeia de potência (Interna / Acoplamento / Redutor / Bornes / Garantia).
- **Off-Design Estágio a Estágio (`offdesignStage.ts`)**: propagação reversa de pressões em carga parcial (Eq. 6.14), variação do grau de reação no diâmetro médio (Eq. 6.1) e verificação de reação negativa na raiz por vórtice livre.
- **Regulação por Grupos de Bocais e Válvulas (`nozzleGoverning.ts` e `valveSizing.ts`)**: abertura sequencial de válvulas V1–V4 (Eq. 2.98 / Eq. 6.29), dimensionamento e verificação hidráulica de válvulas sede simples/dupla com 1–3 cones sequenciais por haste e verificação de bocal de admissão.

### Interface CAE (`src/components/turbimax/`)
- **Inspector lateral** com condições de contorno, extrações intermediárias e geometria do canal (`Dm` em mm e reação `ρ`).
- **Diagrama de Mollier (`h–s`)** interativo em SVG com curva de saturação (`x = 1,00`), limite de erosão (`x = 0,88`), linha isentrópica (`s = const`) e linha de expansão real.
- **Perfil Meridional do Canal** (SVG clicável com cubo, ponta e destaque de alertas) e **Triângulos de Velocidades** por estágio selecionado.
- **Planilha de Estágios** completa com resultados termodinâmicos e estruturais.
- **Aba Off-Design (Stodola-Flügel)**: curva de pressão vs. carga, tabela estágio a estágio sincronizada, gráfico empilhado **Vazão por Válvula (t/h)** + **Ponto Inspecionado** (Aberta/Estrangulando/Fechada) e duplo painel automático de válvulas **AP + BP** quando há extração regulada.
- **Aba Repotenciamento (Revamping)**: congelamento de Caso Base, tabela de deltas absolutos/relativos, semáforo de limites e exportação CSV/PDF.
- **Aba Roda Curtis** dedicada.
- **Presets reais** (`modelo_1.tmx.json` e `modelo_2.tmx.json`), **Abrir/Salvar JSON**, **Exportar Excel (CSV UTF-8)** e **Imprimir/PDF**.

---

## Estrutura da Aplicação

```text
Turbimax-V4/
├── presets/                                      # Presets reais de turbinas industriais
│   ├── modelo_1.tmx.json                         # Modelo 1 (Extração + Condensação, 22 estágios)
│   └── modelo_2.tmx.json                         # Modelo 2 (Contrapressão, 7 estágios)
├── src/
│   ├── app/
│   │   ├── layout.tsx                            # Layout raiz Next.js + tema WEG React UI
│   │   ├── (content)/
│   │   │   ├── layout.tsx                        # Layout com Navbar
│   │   │   └── page.tsx                          # Página principal (TurbimaxDashboard)
│   │   └── api/                                  # Route Handlers Next.js (Node.js runtime)
│   │       ├── health/route.ts                   # GET  /api/health
│   │       └── v1/
│   │           ├── presets/
│   │           │   ├── route.ts                  # GET  /api/v1/presets
│   │           │   └── [filename]/route.ts       # GET  /api/v1/presets/:filename
│   │           ├── steam/
│   │           │   └── saturation-dome/route.ts  # GET  /api/v1/steam/saturation-dome
│   │           ├── turbine/
│   │           │   └── solve/route.ts            # POST /api/v1/turbine/solve
│   │           ├── curtis/
│   │           │   └── solve/route.ts            # POST /api/v1/curtis/solve
│   │           ├── offdesign/
│   │           │   ├── stodola/route.ts          # POST /api/v1/offdesign/stodola
│   │           │   ├── stages/route.ts           # POST /api/v1/offdesign/stages
│   │           │   └── nozzle-governing/route.ts # POST /api/v1/offdesign/nozzle-governing
│   │           └── valves/
│   │               └── size/route.ts             # POST /api/v1/valves/size
│   ├── lib/
│   │   └── turbine/                              # Núcleo de engenharia em TypeScript puro
│   │       ├── iapwsIf97.ts                      # Equações IAPWS-IF97 (Regiões 1, 2 e 4)
│   │       ├── steamProps.ts                     # Wrapper SteamProperties + curva de saturação
│   │       ├── cycleBalance.ts                   # Balanço de ciclo 0D com extrações
│   │       ├── losses.ts                         # Modelos de perdas internas
│   │       ├── stage1d.ts                        # Solver 1D de estágio único
│   │       ├── mechanics.ts                      # Empuxo axial, tensão centrífuga e pistões
│   │       ├── powerTrain.ts                     # Cadeia de potência mecânica e elétrica
│   │       ├── solver.ts                         # MultiStageSolver, TurbineSolver e Stodola
│   │       ├── curtisStage.ts                    # Estágio regulador Roda Curtis (2 coroas)
│   │       ├── offdesignStage.ts                 # Off-design estágio a estágio (Eqs. 6.1/6.14)
│   │       ├── nozzleGoverning.ts                # Regulação por grupos de bocais (Eqs. 2.98/6.29)
│   │       ├── valveSizing.ts                    # Dimensionamento de válvulas (1–3 cones) e bocais
│   │       ├── index.ts                          # Exportação pública do núcleo
│   │       └── turbine.test.ts                   # Suíte de testes automatizados (node:test)
│   ├── components/
│   │   └── turbimax/                             # Interface CAE e gráficos SVG interativos
│   │       ├── Dashboard.tsx                     # Bancada CAE principal (5 abas + Inspector + KPIs)
│   │       ├── NumericField.tsx                  # Campo numérico CAE com unidade embutida
│   │       ├── GeometryEditor.tsx                # Editor de extrações e geometria (Dm / ρ)
│   │       ├── CurtisPanel.tsx                   # Painel da Roda Curtis
│   │       ├── RevampComparator.tsx              # Comparador Nominal vs. Repotenciamento
│   │       ├── ValveSizingPanel.tsx              # Dimensionamento/verificação de válvulas (AP e BP)
│   │       ├── Icons.tsx                         # Ícones SVG inline
│   │       └── charts/
│   │           ├── MollierChart.tsx              # Diagrama de Mollier (h–s) com clipPath e legenda
│   │           ├── MeridionalProfile.tsx         # Perfil meridional clicável do canal
│   │           ├── VelocityTriangles.tsx         # Triângulos de velocidades por estágio
│   │           ├── OffDesignChart.tsx            # Curva Stodola-Flügel + tabela por estágio
│   │           └── NozzleGoverningChart.tsx      # Regulação V1–V4 + Vazão por Válvula + Inspetor
│   ├── services/
│   │   └── turbineApi.ts                         # Cliente fetch para /api/v1/*
│   ├── types/
│   │   └── turbine.ts                            # Contratos TypeScript compartilhados
│   └── utils/
│       └── exportProject.ts                      # JSON, Excel/CSV (UTF-8 BOM) e comparativo
├── AGENTS.md                                     # Registro permanente de modificações
├── Andamento.md                                  # Acompanhamento de andamento e pendências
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

# Executar suíte de testes do núcleo termodinâmico (9 testes)
npm test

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
