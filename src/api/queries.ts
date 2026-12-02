import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  Category,
  Cents,
  Goal,
  GoalInput,
  MonthKey,
  Transaction,
  TransactionFilters,
  TransactionInput,
  TransactionList,
  MonthSummary,
} from '../domain/types'
import { json, request } from './client'

/* ---------- Chaves ---------- */

export const keys = {
  categories: ['categories'] as const,
  transactions: ['transactions'] as const,
  transactionList: (filters: TransactionFilters) => ['transactions', filters] as const,
  summary: (month: MonthKey) => ['summary', month] as const,
  summaries: ['summary'] as const,
  goals: ['goals'] as const,
}

/* ---------- Leituras ---------- */

export const categoriesQuery = queryOptions({
  queryKey: keys.categories,
  queryFn: () => request<Category[]>('/categories'),
  staleTime: Infinity,
})

export function useCategories() {
  return useQuery(categoriesQuery)
}

/** Mapa id → categoria, para listas e gráficos. */
export function useCategoryMap() {
  const query = useCategories()
  const map = new Map((query.data ?? []).map((c) => [c.id, c]))
  return { ...query, map }
}

export function useTransactions(filters: TransactionFilters) {
  return useQuery({
    queryKey: keys.transactionList(filters),
    queryFn: () =>
      request<TransactionList>('/transactions', {
        query: {
          month: filters.month,
          kind: filters.kind,
          categoryId: filters.categoryId,
          q: filters.q,
          sort: filters.sort,
        },
      }),
    // Mantém a lista anterior na tela enquanto o filtro novo carrega (sem "piscar" vazio).
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1]?.month === filters.month ? previous : undefined,
  })
}

export function useSummary(month: MonthKey) {
  return useQuery({
    queryKey: keys.summary(month),
    queryFn: () => request<MonthSummary>('/summary', { query: { month } }),
    // Ao trocar de mês, o mês anterior fica na tela (esmaecido) até o novo chegar.
    placeholderData: keepPreviousData,
  })
}

export function useGoals() {
  return useQuery({ queryKey: keys.goals, queryFn: () => request<Goal[]>('/goals') })
}

/* ---------- Escritas ---------- */

export function useSaveTransaction() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: TransactionInput }) =>
      id
        ? request<Transaction>(`/transactions/${id}`, { method: 'PUT', body: json(input) })
        : request<Transaction>('/transactions', { method: 'POST', body: json(input) }),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: keys.transactions }),
        client.invalidateQueries({ queryKey: keys.summaries }),
      ]),
  })
}

/**
 * Exclusão otimista: o lançamento some da lista na hora; se o servidor falhar,
 * a lista volta ao estado anterior.
 */
export function useDeleteTransaction() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (transaction: Transaction) =>
      request<void>(`/transactions/${transaction.id}`, { method: 'DELETE' }),
    onMutate: async (transaction) => {
      await client.cancelQueries({ queryKey: keys.transactions })
      const snapshot = client.getQueriesData<TransactionList>({ queryKey: keys.transactions })
      client.setQueriesData<TransactionList>({ queryKey: keys.transactions }, (list) => {
        if (!list?.items.some((t) => t.id === transaction.id)) return list
        const items = list.items.filter((t) => t.id !== transaction.id)
        const delta = (kind: Transaction['kind']) => (transaction.kind === kind ? transaction.amount : 0)
        return {
          items,
          totals: {
            income: list.totals.income - delta('income'),
            expense: list.totals.expense - delta('expense'),
            count: items.length,
          },
        }
      })
      return { snapshot }
    },
    onError: (_error, _transaction, context) => {
      for (const [key, data] of context?.snapshot ?? []) client.setQueryData(key, data)
    },
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: keys.transactions }),
        client.invalidateQueries({ queryKey: keys.summaries }),
      ]),
  })
}

export function useCreateGoal() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: GoalInput) => request<Goal>('/goals', { method: 'POST', body: json(input) }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.goals }),
  })
}

export function useContribute() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ goalId, amount }: { goalId: string; amount: Cents }) =>
      request<Goal>(`/goals/${goalId}/contributions`, { method: 'POST', body: json({ amount }) }),
    // A resposta já traz a meta atualizada: grava direto no cache, sem nova ida ao servidor.
    onSuccess: (goal) =>
      client.setQueryData<Goal[]>(keys.goals, (goals) => goals?.map((g) => (g.id === goal.id ? goal : g))),
  })
}

export function useDeleteGoal() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (goalId: string) => request<void>(`/goals/${goalId}`, { method: 'DELETE' }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.goals }),
  })
}

export function useResetData() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => request<void>('/reset', { method: 'POST' }),
    onSuccess: () => client.invalidateQueries(),
  })
}
