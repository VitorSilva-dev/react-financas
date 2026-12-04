# Caderneta · Personal finance in React

🇧🇷 [Leia em português](README.md)

**Personal finance** app built with **React 19 + TypeScript**. It shows where the month's income went, records
income and expenses and tracks savings goals. It runs entirely in the browser: a **mocked REST API built with MSW**
(Mock Service Worker) answers the calls, so the demo works on GitHub Pages with no back-end.

*"Caderneta" is Portuguese for a small notebook, the kind people use to jot down expenses.*

**🔗 Demo:** https://vitorsilva-dev.github.io/react-financas/?lang=en

## Features

- **Monthly dashboard**
  - Summary sentence: how much came in, how much went out and how much is left (or missing)
  - **Month bar**: income split across spending categories, with the leftover hatched. Each part links to that
    category's transactions. When spending goes over income, a mark shows where the income ran out
  - **Income × expenses over the last 6 months** chart in SVG, with tooltip, keyboard navigation and click to
    change month
  - Goals in progress and latest transactions
- **Transactions**
  - List grouped by day, with each day's balance
  - **Search** (accent-insensitive, waits for the user to stop typing), filter by type and category, and sorting.
    Everything lives in the URL (`?mes=2026-11&tipo=saidas&categoria=mercado&busca=feira`), so it can be bookmarked
    and the back button works
  - Create and edit in a dialog with **validation** (React Hook Form + Zod). Amounts are typed in the format of the
    chosen language (`1,234.56` in English, `1.234,56` in Portuguese), and categories change with the type
    (income or expense)
  - **Transactions in US dollars**: pick Real or Dollar in the form. In dollars, today's exchange rate is filled
    in (AwesomeAPI) and can be changed; the app shows the amount in reais, stores it in reais and keeps the
    original amount and rate (`R$1,420.00 · rate R$ 5.68` in the list)
  - **Optimistic delete** with **Undo** in the notification. If the server fails, the item comes back to the list
- **Goals**
  - Progress, how much is left and **how much to save per month** until the deadline
  - Deposits with history, completed goals and overdue goals
  - Creation with validation and deletion with confirmation
- **Selected month in the URL**, shared between the dashboard and the transactions
- **Light/dark theme** (follows the system and remembers the choice, no flash on load)
- **English and Portuguese**, switchable from the sidebar (or the top bar on phones)
- **Responsive down to 375px**: sidebar on desktop, bottom navigation bar on phones and dialogs as bottom sheets
- **Loading, error and empty states** in every block (skeletons, "Try again" and a prompt to add the first item)
- **Accessibility**: visible focus, "Skip to content" link, focus moves to the title on page change, labels and
  errors tied to fields (`aria-describedby`), notifications in an `aria-live` region, native dialogs (`<dialog>`)
  and an alternative table for every chart
- Data saved in the browser (`localStorage`) and a button to **restore the sample data**

## Technologies

`React 19` · `TypeScript (strict)` · `Vite` · `React Router` · `TanStack Query` ·
`React Hook Form` · `Zod` · `MSW` · `CSS Modules` · `Vitest` · `Testing Library` · `oxlint` · `GitHub Actions`

## Languages

No i18n library: `src/i18n/pt.ts` and `src/i18n/en.ts` are typed dictionaries (TypeScript checks that English has
every Portuguese key), and `src/i18n/index.tsx` picks the language from `?lang=pt|en`, the saved choice or the
browser. Switching language reloads the page, so components just read `t()` when rendering.

- Amounts are stored in Brazilian reais (BRL). In Portuguese they show in reais; in English they show **converted
  to US dollars** at today's rate, with a note at the top saying which rate is used. Transactions entered in
  dollars show their exact original amount
- The rate comes from AwesomeAPI (USD-BRL) when the app opens. Offline, it uses the last rate saved in the browser
  and, without one, a reference rate (`src/domain/exchange.ts`)
- The amount parser understands each language's separators
- Dates, month names, categories, Zod validation messages and the mocked API's messages follow the language
- Sentences with highlighted values are templates (`So far in {month}, {income} came in…`), because word order
  differs between languages
- The sample data is translated too, and each language keeps its own saved data

## Structure

```
src/
├── main.tsx              # starts MSW, the QueryClient and the router
├── app/                  # shell (sidebar, header), routes, error and 404 screens
├── api/                  # fetch client (ApiError) and TanStack Query hooks
├── domain/               # rules without React: money, dates, Zod schemas, goal projection (+ tests)
├── features/
│   ├── dashboard/        # dashboard, month bar, 6-month chart
│   ├── transactions/     # list, filters, form, editor (create/edit/delete/undo)
│   └── goals/            # goals, deposits, new goal
├── components/           # Dialog, Toast, MonthPicker, Meter, loading/error/empty states
├── hooks/                # useMonth (month in the URL), useTheme, useElementWidth
├── i18n/                 # pt/en dictionaries, language detection and sentence templates (+ tests)
├── mocks/                # mocked API: REST handlers, localStorage database, sample data
├── styles/               # tokens (colors, typography, spacing) and global styles
└── test/                 # MSW server for Node and a helper that renders the whole app
```

## Run locally

Requires Node 22 or newer (the workflow uses Node 24).

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest (55 tests)
npm run lint       # oxlint
npm run build      # typecheck + build into dist/
npm run preview    # serves the build at http://localhost:4173/react-financas/
```

Parameters to see the screen states (they stay active for the browser session):

- `?latencia=2000`: the API answers in 2 s (to see the skeletons)
- `?falha=1`: reads answer 503 (to see the errors and "Try again"). Use `?falha=0` to go back

## Technical decisions

- **MSW instead of a static JSON file.** The app talks to a real REST API (`GET/POST/PUT/DELETE /api/...`,
  status 201/204/404/422) and does not know it is mocked. The **same handlers** answer in the browser (Service
  Worker) and in the tests (Node). To switch to a real back-end, just do not start the worker. MSW stays on in the
  production build too, because it is what makes the demo work on Pages.
- **Validation on both sides.** The form validates with Zod before sending, and the mocked API validates again and
  returns `422` with errors per field. The form shows those errors on the right field, as it would with a real back-end.
- **Money in whole cents.** All amounts are `number` in cents, so there are no floating-point errors (`0.1 + 0.2`),
  and converting typed text (`"1,234.56"`) happens in a single, tested place.
- **TanStack Query for server state.** It handles caching, loading, errors and retries. Writes invalidate only the
  affected keys. Deleting is **optimistic**: the item disappears immediately and comes back if the server refuses.
  When changing month, the previous month stays on screen, dimmed, until the new one arrives (no flicker).
- **The URL holds the state worth sharing.** Month and filters live in `searchParams`, not `useState`. Reloading,
  bookmarking and the back button work without extra code.
- **Rules outside the components.** `domain/` does not import React: formatting, amount parsing, dates and goal
  projection are pure functions with unit tests.
- **Tests from the user's point of view.** Screen tests render the whole app (real routes, Query, MSW) and use
  accessible roles and labels (`getByRole`, `getByLabelText`). If a button loses its accessible name, the test fails.
- **Charts without a library.** The month bar and the 6-month chart are hand-made HTML/SVG, drawn at the
  container's real width. Each category has a **fixed color** from a palette ordered to be distinguishable by
  color-blind people. The color follows the category (not the ranking), and every chart has an alternative table.
- **CSS Modules + tokens in CSS variables** instead of Tailwind: light/dark theme is just switching `data-theme`
  on `<html>`, with no runtime cost. Container queries hide the percentage in narrow parts of the month bar, and
  native `<dialog>` gives focus trapping and Esc without a library.
- **oxlint instead of ESLint.** It is the linter the current Vite template ships (compatible with TypeScript 7),
  with the accessibility (`jsx-a11y`), hooks and React Compiler rules turned on.
- **SPA on GitHub Pages.** Vite's `base` is the repository name (`/react-financas/`), the router uses the same
  `basename` and the workflow copies `index.html` to `404.html`, so opening `/react-financas/lancamentos` directly works.

## Publish on GitHub Pages

1. Create the `react-financas` repository and push the files to the `main` branch.
2. In **Settings → Pages → Build and deployment**, choose **Source: GitHub Actions**.
3. The `.github/workflows/deploy.yml` workflow runs lint, tests and build and publishes `dist/`. It passes
   `BASE_PATH=/<repository-name>/`, so it works even if the repository has another name.

To publish on a custom domain (at the root), build with `BASE_PATH=/ npm run build`.

## Next steps

- Budget per category with an alert when spending goes over the limit
- Recurring transactions and bank statement import (CSV/OFX)
- End-to-end tests with Playwright
- Split the JS bundle by route (`lazy`) to reduce the initial load

## How it was built

Developed with the support of Claude (Anthropic's AI assistant), reviewed and approved by me.
