# Caderneta · Finanças pessoais em React

🇺🇸 [Read in English](README.en.md)

App de **finanças pessoais** feito em **React 19 + TypeScript**. Ele mostra para onde foi a renda do mês,
registra entradas e saídas e acompanha metas de economia. Roda 100% no navegador: uma **API REST simulada
com MSW** (Mock Service Worker) responde às chamadas, então a demo funciona no GitHub Pages sem backend.

**🔗 Demo:** https://vitorsilva-dev.github.io/react-financas/ (em inglês: [`?lang=en`](https://vitorsilva-dev.github.io/react-financas/?lang=en))
<!-- Adicione aqui um print ou GIF do app: ![Caderneta](docs/screenshot.png) -->

## Funcionalidades

- **Painel do mês**
  - Frase-resumo: quanto entrou, quanto saiu e quanto sobrou (ou faltou)
  - **Régua do mês**: a renda dividida entre as categorias de gasto, com a sobra hachurada. Cada parte é
    um link para os lançamentos daquela categoria. Quando os gastos passam da renda, uma marca mostra
    onde a renda acabou
  - Gráfico de **entradas × saídas dos últimos 6 meses** em SVG, com tooltip, navegação por teclado e
    clique para trocar de mês
  - Metas em andamento e últimos lançamentos
- **Lançamentos**
  - Lista agrupada por dia, com o saldo de cada dia
  - **Busca** (ignora acentos, espera a pessoa parar de digitar), filtro por tipo e categoria e
    ordenação. Tudo fica na URL (`?mes=2026-11&tipo=saidas&categoria=mercado&busca=feira`), então dá
    para favoritar e voltar no navegador
  - Cadastro e edição num diálogo com **validação** (React Hook Form + Zod). Valores no formato do
    idioma escolhido (`1.234,56` em português, `1,234.56` em inglês) e categorias que mudam conforme o tipo (entrada ou saída)
  - **Lançamentos em dólar**: escolha Real ou Dólar no formulário. Em dólar, a cotação do dia vem
    preenchida (AwesomeAPI) e pode ser ajustada; o app mostra quanto dá em reais, guarda em reais e
    mantém o valor original e a cotação (`US$ 250,00 · cotação R$ 5,68` na lista)
  - **Exclusão otimista** com **Desfazer** no aviso. Se o servidor falhar, o item volta para a lista
- **Metas**
  - Progresso, quanto falta e **quanto guardar por mês** até o prazo
  - Depósitos com histórico, meta concluída e meta com prazo vencido
  - Criação com validação e exclusão com confirmação
- **Mês selecionado na URL**, compartilhado entre o painel e os lançamentos
- **Tema claro/escuro** (segue o sistema e lembra a escolha, sem piscar ao carregar)
- **Português e inglês**, com troca na barra lateral (ou na barra do topo, no celular)
- **Responsivo até 375px**: barra lateral no desktop, barra de navegação embaixo no celular e
  diálogos em forma de folha inferior
- **Estados de carregamento, erro e vazio** em cada bloco (skeletons, "Tentar de novo" e convite para lançar)
- **Acessibilidade**: foco visível, link "Pular para o conteúdo", foco no título ao trocar de página,
  rótulos e erros ligados aos campos (`aria-describedby`), avisos em região `aria-live`, diálogos
  nativos (`<dialog>`) e tabela alternativa para cada gráfico
- Dados salvos no navegador (`localStorage`) e botão para **restaurar os dados de exemplo**

## Tecnologias

`React 19` · `TypeScript (strict)` · `Vite` · `React Router` · `TanStack Query` ·
`React Hook Form` · `Zod` · `MSW` · `CSS Modules` · `Vitest` · `Testing Library` · `oxlint` · `GitHub Actions`

## Idiomas

Sem biblioteca de i18n: `src/i18n/pt.ts` e `src/i18n/en.ts` são dicionários tipados (o TypeScript confere se o inglês
tem todas as chaves do português), e `src/i18n/index.tsx` escolhe o idioma por `?lang=pt|en`, pela escolha salva ou
pelo navegador. Trocar o idioma recarrega a página, então os componentes só leem `t()` ao renderizar.

- Os valores são guardados em reais (BRL). Em português aparecem em reais; em inglês aparecem **convertidos
  para dólar** pela cotação do dia, com um aviso da cotação usada no topo. Lançamentos feitos em dólar mostram o
  valor original exato
- A cotação vem da AwesomeAPI (USD-BRL) ao abrir o app. Sem conexão, usa a última salva no navegador e, na
  falta dela, uma cotação de referência (`src/domain/exchange.ts`)
- A leitura do valor digitado entende os separadores de cada idioma
- Datas, nomes de meses, categorias, mensagens de validação do Zod e da API simulada seguem o idioma
- Frases com valores em destaque são modelos (`Até agora, em {mês}, entraram {income}…`), porque a ordem das
  palavras muda entre os idiomas
- Os dados de exemplo também são traduzidos, e cada idioma guarda os seus dados

## Estrutura

```
src/
├── main.tsx              # liga o MSW, o QueryClient e o roteador
├── app/                  # casca (barra lateral, cabeçalho), rotas, telas de erro e 404
├── api/                  # cliente fetch (ApiError) e hooks do TanStack Query
├── domain/               # regras sem React: dinheiro, datas, schemas Zod, projeção de metas (+ testes)
├── features/
│   ├── dashboard/        # painel, régua do mês, gráfico de 6 meses
│   ├── transactions/     # lista, filtros, formulário, editor (criar/editar/excluir/desfazer)
│   └── goals/            # metas, depósitos, nova meta
├── components/           # Dialog, Toast, MonthPicker, Meter, estados de carregamento/erro/vazio
├── hooks/                # useMonth (mês na URL), useTheme, useElementWidth
├── i18n/                 # dicionários pt/en, detecção do idioma e modelos de frase (+ testes)
├── mocks/                # API simulada: handlers REST, banco no localStorage, dados de exemplo
├── styles/               # tokens (cores, tipografia, espaçamento) e estilos globais
└── test/                 # servidor MSW para Node e utilitário que renderiza o app inteiro
```

## Rodar localmente

Requer Node 22 ou mais novo (o workflow usa Node 24).

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest (55 testes)
npm run lint       # oxlint
npm run build      # typecheck + build em dist/
npm run preview    # serve o build em http://localhost:4173/react-financas/
```

Parâmetros para ver os estados da tela (ficam valendo na sessão do navegador):

- `?latencia=2000`: a API responde em 2 s (para ver os skeletons)
- `?falha=1`: as leituras respondem 503 (para ver os erros e o "Tentar de novo"). Use `?falha=0` para voltar

## Decisões técnicas

- **MSW em vez de um JSON estático.** O app fala com uma API REST de verdade (`GET/POST/PUT/DELETE /api/...`,
  status 201/204/404/422) e não sabe que ela é simulada. Os **mesmos handlers** respondem no navegador
  (Service Worker) e nos testes (Node). Para trocar por um backend real, basta não iniciar o worker.
  O MSW fica ligado também no build de produção, porque é ele que faz a demo funcionar no Pages.
- **Validação dos dois lados.** O formulário valida com Zod antes de enviar, e a API simulada valida de novo
  e devolve `422` com erros por campo. O formulário mostra esses erros no campo certo, como faria com um
  backend real.
- **Dinheiro em centavos inteiros.** Todos os valores são `number` em centavos. Assim não há erro de ponto
  flutuante (`0,1 + 0,2`), e a conversão do texto digitado (`"1.234,56"` ou `"1,234.56"`) fica num lugar só, coberto por testes.
- **TanStack Query para estado do servidor.** Ele cuida de cache, carregamento, erro e nova tentativa.
  As escritas invalidam só as chaves afetadas. A exclusão é **otimista**: o item some na hora e volta se o
  servidor recusar. Ao trocar de mês, o mês anterior fica na tela esmaecido até o novo chegar (sem piscar).
- **A URL guarda o estado que vale compartilhar.** O mês e os filtros ficam em `searchParams`, não em
  `useState`. Recarregar, favoritar e o botão voltar funcionam sem código extra.
- **Regras fora dos componentes.** `domain/` não importa React: formatação, parse de valores, datas e
  projeção de metas são funções puras com testes unitários.
- **Testes do ponto de vista de quem usa.** Os testes de tela renderizam o app inteiro (rotas reais, Query,
  MSW) e usam papéis e rótulos acessíveis (`getByRole`, `getByLabelText`). Se um botão perde o nome
  acessível, o teste falha.
- **Gráficos sem biblioteca.** A régua e o gráfico de 6 meses são HTML/SVG feitos à mão, desenhados na largura
  real do contêiner. Cada categoria tem uma **cor fixa** de uma paleta ordenada para ser distinguível por
  pessoas com daltonismo. A cor acompanha a categoria (não o ranking), e cada gráfico tem uma tabela alternativa.
- **CSS Modules + tokens em variáveis CSS** em vez de Tailwind: o tema claro/escuro é só trocar
  `data-theme` no `<html>`, sem custo de execução. Usei `container queries` para esconder o percentual
  nas partes estreitas da régua e `<dialog>` nativo para ter foco preso e Esc sem biblioteca.
- **oxlint em vez de ESLint.** É o linter que o template atual do Vite traz (compatível com TypeScript 7).
  Ativei as regras de acessibilidade (`jsx-a11y`), as regras de hooks e as do React Compiler.
- **SPA no GitHub Pages.** O `base` do Vite é o nome do repositório (`/react-financas/`), o roteador usa o
  mesmo `basename` e o workflow copia `index.html` para `404.html`. Assim, abrir `/react-financas/lancamentos`
  direto também funciona.

## Publicar no GitHub Pages

1. Crie o repositório `react-financas` e envie os arquivos para a branch `main`.
2. Em **Settings → Pages → Build and deployment**, escolha **Source: GitHub Actions**.
3. O workflow `.github/workflows/deploy.yml` roda lint, testes e build e publica `dist/`.
   Ele passa `BASE_PATH=/<nome-do-repositório>/`, então funciona mesmo se o repositório tiver outro nome.

Para publicar num domínio próprio (na raiz), gere o build com `BASE_PATH=/ npm run build`.

## Próximos passos

- Orçamento por categoria com alerta quando o gasto passar do limite
- Lançamentos recorrentes e importação de extrato (CSV/OFX)
- Testes de ponta a ponta com Playwright
- Separar o pacote JS por rota (`lazy`) para reduzir o carregamento inicial

## Como foi feito

Desenvolvido com apoio do Claude (assistente de IA da Anthropic), com revisão e aprovação minhas.
