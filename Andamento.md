# Andamento.md — Turbimax-v4

Documento de acompanhamento de modificações, andamento atual e pendências do projeto **Turbimax-v4** (modelagem termodinâmica e cálculo 1D de estágios de turbinas a vapor em arquitetura unificada **Next.js 16 + Node.js + React 19**).

---

## 1. Modificações e Estrutura Implementada

Toda a aplicação foi unificada em um único projeto Next.js (sem separação entre frontend e backend):

- **Núcleo Termodinâmico e Mecânico em TypeScript (`src/lib/turbine/`)**:
  - `iapwsIf97.ts` e `steamProps.ts`: implementação pura em TypeScript das equações oficiais **IAPWS-IF97** (Regiões 1, 2 e 4 — líquido comprimido, vapor superaquecido e saturação/zona bifásica), inversões `(P, h)`, `(P, s)`, `(h, s)` e curva de saturação (`x = 1,00` e `x = 0,88`) em cache.
  - `losses.ts`: `StageLosses` (coeficiente de velocidade em cascata, vazamento de ponta ativo e reação em tambor, vazamento em diafragma Eq. 3.33, admissão parcial, atrito de disco e regra de Baumann).
  - `cycleBalance.ts`: `CycleBalance` (balanço 0D por seções com extrações ordenadas e `reheat_factor`).
  - `stage1d.ts`: `Stage1DSolver` (triângulos de velocidades, trabalho de Euler, perdas internas e alertas de engenharia).
  - `mechanics.ts`: `StageMechanics` (empuxo axial Eq. 2.39, tensão centrífuga na raiz Eq. 5.6, pistões de equilíbrio e degraus do tambor).
  - `powerTrain.ts`: `PowerTrainEvaluator` (cadeia de potência interna, acoplamento, redutor, bornes e limite do eixo).
  - `solver.ts`: `MultiStageSolver`, `TurbineSolver` e `StodolaOffDesign`.
  - `curtisStage.ts`: `CurtisStageSolver` (Roda Curtis de 2 coroas de velocidade, Eqs. 2.60–2.67).
  - `offdesignStage.ts`: `StageOffDesignSolver` (propagação reversa de pressões Eq. 6.14 e reação na raiz Eq. 6.1).
  - `valveSizing.ts`: `ValveSizing` (dimensionamento e verificação hidráulica de válvulas sede simples/dupla com 1–3 cones sequenciais e bocais de tubulação).
  - `nozzleGoverning.ts`: `NozzleGoverningSolver` (regulação sequencial por grupos de bocais V1–V4, Eqs. 2.98 e 6.29).
- **Route Handlers da API Next.js (`src/app/api/`)**:
  - `GET /api/health`
  - `GET /api/v1/presets` e `GET /api/v1/presets/[filename]`
  - `GET /api/v1/steam/saturation-dome`
  - `POST /api/v1/turbine/solve`
  - `POST /api/v1/curtis/solve`
  - `POST /api/v1/offdesign/stodola`
  - `POST /api/v1/offdesign/stages`
  - `POST /api/v1/offdesign/nozzle-governing`
  - `POST /api/v1/valves/size`
- **Presets (`presets/`)**:
  - `modelo_1.tmx.json` e `modelo_2.tmx.json` migrados do projeto original.
- **Interface CAE (`src/components/turbimax/`, `src/types/turbine.ts`, `src/services/turbineApi.ts`, `src/utils/exportProject.ts`)**:
  - `Dashboard.tsx` conectado em `src/app/(content)/page.tsx` com toolbar CAE, seletor de presets, Congelar Base, Abrir/Salvar JSON, Excel (CSV) e PDF.
  - `NumericField.tsx`, `GeometryEditor.tsx`, `CurtisPanel.tsx`, `RevampComparator.tsx` e ícones SVG em `Icons.tsx`.
  - Gráficos SVG interativos sem dependências externas em `src/components/turbimax/charts/`: `MollierChart.tsx`, `MeridionalProfile.tsx`, `VelocityTriangles.tsx` e `OffDesignChart.tsx`.

---

## 2. Andamento Atual

- [x] Mapeamento completo do núcleo Python (`D:\VSCode\Turbimax\apps\api`) e interface (`apps/web` / `frontend`).
- [x] Portabilidade do núcleo termodinâmico (IAPWS-IF97) e solvers 0D/1D/mecânico/off-design/válvulas para TypeScript em `src/lib/turbine/`.
- [x] Criação dos 10 Route Handlers Next.js em `src/app/api/` e cópia dos presets reais (`modelo_1.tmx.json`, `modelo_2.tmx.json`).
- [x] Migração da interface CAE (Dashboard, Inspector, Planilha de Estágios, Off-Design, Repotenciamento, Roda Curtis e gráficos SVG interativos).
- [x] Remoção de dependência de rede em `src/app/layout.tsx` (`next/font/google`) e validação completa do build de produção (`npm run build` — 0 erros).
- [x] Criação e integração dos painéis `NozzleGoverningChart.tsx` (V1–V4) e `ValveSizingPanel.tsx` na aba **Off-Design (Stodola)**.
- [x] Criação da suíte de testes automatizados (`src/lib/turbine/turbine.test.ts` + script `npm test`) — **9/9 testes passando** (IAPWS-IF97, `modelo_1.tmx.json`, `modelo_2.tmx.json`, Roda Curtis, Nozzle Governing e Valve Sizing).

---

## 3. Pendências

- [ ] Remover rotas de exemplo herdadas do template (`products`, `todos`, `simple-form`) caso não sejam mais necessárias.
