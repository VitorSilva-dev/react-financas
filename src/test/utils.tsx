import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { vi } from 'vitest'
import { routes } from '../app/routes'
import { ToastProvider } from '../components/Toast'
import { CATEGORIES } from '../domain/categories'
import type { Goal, Transaction } from '../domain/types'
import { setDb } from '../mocks/db'

/** "Hoje" nos testes: 15/12/2026. Só o Date é simulado; os timers continuam reais. */
export function freezeToday(iso = '2026-12-15T12:00:00') {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(iso))
}

export const fixtureTransactions: Transaction[] = [
  { id: 't-1', description: 'Salário', amount: 800_000, kind: 'income', categoryId: 'salario', date: '2026-12-05' },
  { id: 't-2', description: 'Aluguel', amount: 250_000, kind: 'expense', categoryId: 'moradia', date: '2026-12-10' },
  { id: 't-3', description: 'Feira de sábado', amount: 32_050, kind: 'expense', categoryId: 'mercado', date: '2026-12-12' },
  { id: 't-4', description: 'Cinema', amount: 6_000, kind: 'expense', categoryId: 'lazer', date: '2026-12-14', notes: 'Estreia' },
  { id: 't-5', description: 'Supermercado', amount: 10_000, kind: 'expense', categoryId: 'mercado', date: '2026-11-20' },
]

export const fixtureGoals: Goal[] = [
  {
    id: 'g-1',
    name: 'Viagem',
    target: 600_000,
    saved: 150_000,
    deadline: '2027-05-20',
    createdAt: '2026-10-01',
    contributions: [{ id: 'c-1', date: '2026-10-06', amount: 150_000 }],
  },
]

/** Coloca a API simulada num estado conhecido (cópias, para os testes não se afetarem). */
export function seedApi(data: { transactions?: Transaction[]; goals?: Goal[] } = {}) {
  setDb({
    categories: CATEGORIES,
    transactions: structuredClone(data.transactions ?? fixtureTransactions),
    goals: structuredClone(data.goals ?? fixtureGoals),
  })
}

/** Renderiza o app inteiro (rotas reais, TanStack Query, toasts) a partir de uma URL. */
export function renderApp(path = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>,
  )
  return { user, router, client }
}
