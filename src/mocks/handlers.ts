import { delay, http, HttpResponse } from 'msw'
import { API_ROOT } from '../api/config'
import { monthOf, monthRange, todayISO } from '../domain/dates'
import { usdToBrl } from '../domain/exchange'
import {
  contributionPayloadSchema,
  fieldErrorsOf,
  goalPayloadSchema,
  transactionPayloadSchema,
} from '../domain/schemas'
import type { Kind, MonthSummary, SortOrder, Transaction, TransactionList } from '../domain/types'
import { getDb, nextId, persist, resetDb } from './db'
import { t as texts } from '../i18n'

/* ---------- Simulação de rede ---------- */

const SIM_KEY = 'caderneta:simulacao'

interface Simulation {
  /** Latência fixa em ms; sem valor, usa 250–700 ms aleatórios. */
  latency?: number
  /** Faz as leituras (GET) responderem 503 para ver os estados de erro. */
  fail?: boolean
}

function simulation(): Simulation {
  if (import.meta.env.MODE === 'test') return { latency: 0 }
  try {
    return JSON.parse(sessionStorage.getItem(SIM_KEY) ?? '{}') as Simulation
  } catch {
    return {}
  }
}

/** Lê `?latencia=1500` e `?falha=1` da URL ao abrir o app e guarda na sessão. */
export function captureSimulationParams(search: string): void {
  const params = new URLSearchParams(search)
  const sim: Simulation = {}
  const latency = Number(params.get('latencia'))
  if (params.has('latencia') && Number.isFinite(latency)) sim.latency = Math.max(0, latency)
  if (params.get('falha') === '1') sim.fail = true
  if (params.has('latencia') || params.has('falha')) sessionStorage.setItem(SIM_KEY, JSON.stringify(sim))
}

async function network(method: 'read' | 'write') {
  const sim = simulation()
  await delay(sim.latency ?? 250 + Math.round(Math.random() * 450))
  if (sim.fail && method === 'read') {
    return HttpResponse.json({ message: texts().api.simulatedFailure }, { status: 503 })
  }
  return null
}

const error = (status: number, message: string, fieldErrors?: Record<string, string>) =>
  HttpResponse.json({ message, fieldErrors }, { status })

/* ---------- Regras ---------- */

const SORTERS: Record<SortOrder, (a: Transaction, b: Transaction) => number> = {
  recentes: (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id),
  antigos: (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
  maiores: (a, b) => b.amount - a.amount,
  menores: (a, b) => a.amount - b.amount,
}

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

function totalsOf(items: Transaction[]): TransactionList['totals'] {
  let income = 0
  let expense = 0
  for (const t of items) {
    if (t.kind === 'income') income += t.amount
    else expense += t.amount
  }
  return { income, expense, count: items.length }
}

/** Garante que a categoria existe e é do mesmo tipo (entrada/saída) do lançamento. */
function categoryError(categoryId: string, kind: Kind): string | null {
  const category = getDb().categories.find((c) => c.id === categoryId)
  if (!category) return texts().api.categoryNotFound
  if (category.kind !== kind) return texts().api.categoryMismatch
  return null
}

/**
 * Lançamento em dólar: o servidor é quem converte para reais (centavos de US$ × cotação),
 * para o valor guardado nunca divergir do valor original informado.
 */
function withBrlAmount<T extends { amount: number; original?: { amount: number; rate: number } }>(data: T): T {
  return data.original ? { ...data, amount: usdToBrl(data.original.amount, data.original.rate) } : data
}

/* ---------- Endpoints ---------- */

export const handlers = [
  http.get(`${API_ROOT}/categories`, async () => {
    const fail = await network('read')
    if (fail) return fail
    return HttpResponse.json(getDb().categories)
  }),

  http.get(`${API_ROOT}/transactions`, async ({ request }) => {
    const fail = await network('read')
    if (fail) return fail
    const url = new URL(request.url)
    const month = url.searchParams.get('month')
    const kind = url.searchParams.get('kind')
    const categoryId = url.searchParams.get('categoryId')
    const q = normalize(url.searchParams.get('q') ?? '').trim()
    const sort = (url.searchParams.get('sort') ?? 'recentes') as SortOrder

    let items = getDb().transactions.filter((t) => !month || monthOf(t.date) === month)
    if (kind === 'income' || kind === 'expense') items = items.filter((t) => t.kind === kind)
    if (categoryId) items = items.filter((t) => t.categoryId === categoryId)
    if (q) items = items.filter((t) => normalize(`${t.description} ${t.notes ?? ''}`).includes(q))
    items = [...items].sort(SORTERS[sort] ?? SORTERS.recentes)

    return HttpResponse.json<TransactionList>({ items, totals: totalsOf(items) })
  }),

  http.post(`${API_ROOT}/transactions`, async ({ request }) => {
    await network('write')
    const parsed = transactionPayloadSchema.safeParse(await request.json())
    if (!parsed.success) return error(422, texts().api.reviewFields, fieldErrorsOf(parsed.error))
    const catError = categoryError(parsed.data.categoryId, parsed.data.kind)
    if (catError) return error(422, catError, { categoryId: catError })
    const created: Transaction = { id: nextId('t'), ...withBrlAmount(parsed.data) }
    getDb().transactions.push(created)
    persist()
    return HttpResponse.json(created, { status: 201 })
  }),

  http.put(`${API_ROOT}/transactions/:id`, async ({ request, params }) => {
    await network('write')
    const db = getDb()
    const index = db.transactions.findIndex((t) => t.id === params.id)
    if (index === -1) return error(404, texts().api.transactionGone)
    const parsed = transactionPayloadSchema.safeParse(await request.json())
    if (!parsed.success) return error(422, texts().api.reviewFields, fieldErrorsOf(parsed.error))
    const catError = categoryError(parsed.data.categoryId, parsed.data.kind)
    if (catError) return error(422, catError, { categoryId: catError })
    const updated: Transaction = { id: String(params.id), ...withBrlAmount(parsed.data) }
    db.transactions[index] = updated
    persist()
    return HttpResponse.json(updated)
  }),

  http.delete(`${API_ROOT}/transactions/:id`, async ({ params }) => {
    await network('write')
    const db = getDb()
    const before = db.transactions.length
    db.transactions = db.transactions.filter((t) => t.id !== params.id)
    if (db.transactions.length === before) return error(404, texts().api.transactionGone)
    persist()
    return new HttpResponse(null, { status: 204 })
  }),

  http.get(`${API_ROOT}/summary`, async ({ request }) => {
    const fail = await network('read')
    if (fail) return fail
    const month = new URL(request.url).searchParams.get('month') ?? todayISO().slice(0, 7)
    const { transactions } = getDb()

    const inMonth = transactions.filter((t) => monthOf(t.date) === month)
    const { income, expense } = totalsOf(inMonth)
    const byCategoryMap = new Map<string, number>()
    for (const t of inMonth) {
      if (t.kind === 'expense') byCategoryMap.set(t.categoryId, (byCategoryMap.get(t.categoryId) ?? 0) + t.amount)
    }
    const series = monthRange(month, 6).map((m) => {
      const totals = totalsOf(transactions.filter((t) => monthOf(t.date) === m))
      return { month: m, income: totals.income, expense: totals.expense }
    })

    return HttpResponse.json<MonthSummary>({
      month,
      income,
      expense,
      balance: income - expense,
      byCategory: [...byCategoryMap].map(([categoryId, total]) => ({ categoryId, total })),
      series,
    })
  }),

  http.get(`${API_ROOT}/goals`, async () => {
    const fail = await network('read')
    if (fail) return fail
    return HttpResponse.json(getDb().goals)
  }),

  http.post(`${API_ROOT}/goals`, async ({ request }) => {
    await network('write')
    const parsed = goalPayloadSchema.safeParse(await request.json())
    if (!parsed.success) return error(422, texts().api.reviewFields, fieldErrorsOf(parsed.error))
    const goal = { id: nextId('g'), saved: 0, createdAt: todayISO(), contributions: [], ...parsed.data }
    getDb().goals.push(goal)
    persist()
    return HttpResponse.json(goal, { status: 201 })
  }),

  http.post(`${API_ROOT}/goals/:id/contributions`, async ({ request, params }) => {
    await network('write')
    const goal = getDb().goals.find((g) => g.id === params.id)
    if (!goal) return error(404, texts().api.goalGone)
    const parsed = contributionPayloadSchema.safeParse(await request.json())
    if (!parsed.success) return error(422, texts().api.reviewAmount, fieldErrorsOf(parsed.error))
    goal.contributions.unshift({ id: nextId('c'), date: todayISO(), amount: parsed.data.amount })
    goal.saved += parsed.data.amount
    persist()
    return HttpResponse.json(goal)
  }),

  http.delete(`${API_ROOT}/goals/:id`, async ({ params }) => {
    await network('write')
    const db = getDb()
    const before = db.goals.length
    db.goals = db.goals.filter((g) => g.id !== params.id)
    if (db.goals.length === before) return error(404, texts().api.goalGone)
    persist()
    return new HttpResponse(null, { status: 204 })
  }),

  http.post(`${API_ROOT}/reset`, async () => {
    await network('write')
    resetDb()
    return new HttpResponse(null, { status: 204 })
  }),
]
