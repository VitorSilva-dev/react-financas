import { useEffect, useEffectEvent, useId, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useCategories, useTransactions } from '../../api/queries'
import { Icon } from '../../components/Icon'
import { EmptyState, ErrorState, LoadingLabel, Skeleton } from '../../components/StateViews'
import { monthLabel } from '../../domain/dates'
import { formatBRL } from '../../domain/money'
import type { Kind, SortOrder, TransactionFilters } from '../../domain/types'
import { useMonth } from '../../hooks/useMonth'
import { useTransactionEditor } from './editorContext'
import { TransactionList } from './TransactionList'
import styles from './TransactionsPage.module.css'

const KIND_PARAM: Record<string, Kind> = { entradas: 'income', saidas: 'expense' }
const SORTS: { value: SortOrder; label: string }[] = [
  { value: 'recentes', label: 'Mais recentes' },
  { value: 'antigos', label: 'Mais antigos' },
  { value: 'maiores', label: 'Maiores valores' },
  { value: 'menores', label: 'Menores valores' },
]

/** Filtros da lista lidos da URL: `?tipo=saidas&categoria=mercado&busca=feira&ordem=maiores`. */
function useFilters() {
  const [params, setParams] = useSearchParams()
  const [month] = useMonth()
  const sort = params.get('ordem') as SortOrder | null
  const filters: TransactionFilters = {
    month,
    kind: KIND_PARAM[params.get('tipo') ?? ''],
    categoryId: params.get('categoria') ?? undefined,
    q: params.get('busca') ?? undefined,
    sort: SORTS.some((s) => s.value === sort) ? (sort as SortOrder) : 'recentes',
  }

  /** Atualiza vários parâmetros numa só navegação (chamadas seguidas não se somariam). */
  const update = (changes: Record<string, string | undefined>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        return next
      },
      { replace: true },
    )

  const clear = () =>
    setParams(
      (prev) => {
        const next = new URLSearchParams()
        const mes = prev.get('mes')
        if (mes) next.set('mes', mes)
        return next
      },
      { replace: true },
    )

  const active = Boolean(filters.kind || filters.categoryId || filters.q)
  return { filters, params, update, clear, active }
}

export function TransactionsPage() {
  const { filters, params, update, clear, active } = useFilters()
  const editor = useTransactionEditor()
  const categories = useCategories()
  const list = useTransactions(filters)
  const searchId = useId()

  // Busca com espera curta: a URL (e a requisição) só muda quando a pessoa para de digitar.
  const [search, setSearch] = useState(filters.q ?? '')
  // Se a busca mudar por fora (ex.: "Limpar filtros", voltar no navegador), o campo acompanha.
  const [syncedQ, setSyncedQ] = useState(filters.q)
  if (syncedQ !== filters.q) {
    setSyncedQ(filters.q)
    setSearch(filters.q ?? '')
  }
  const commitSearch = useEffectEvent((value: string) => update({ busca: value || undefined }))
  useEffect(() => {
    const trimmed = search.trim()
    if (trimmed === (filters.q ?? '')) return
    const timer = window.setTimeout(() => commitSearch(trimmed), 300)
    return () => window.clearTimeout(timer)
  }, [search, filters.q])

  const categoryOptions = (categories.data ?? []).filter((c) => !filters.kind || c.kind === filters.kind)

  return (
    <div className={styles.page}>
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- <search> ainda não envolve um <form> com o mesmo papel em todos os leitores de tela */}
      <form className={styles.filters} role="search" aria-label="Filtrar lançamentos" onSubmit={(e) => e.preventDefault()}>
        <div className={`field ${styles.search}`}>
          <label htmlFor={searchId}>Buscar</label>
          <div className={styles.searchBox}>
            <Icon name="search" size={18} className={styles.searchIcon} />
            <input
              id={searchId}
              className="input"
              type="search"
              placeholder="Descrição ou observação"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <fieldset className={styles.segmented}>
          <legend>Tipo</legend>
          <div className={styles.segments}>
            {[
              ['', 'Todos'],
              ['saidas', 'Saídas'],
              ['entradas', 'Entradas'],
            ].map(([value, label]) => (
              <label key={value} className={styles.segment}>
                <input
                  type="radio"
                  name="tipo"
                  value={value}
                  checked={(params.get('tipo') ?? '') === value}
                  onChange={() => {
                    // A categoria escolhida pode não existir no novo tipo.
                    const kind = KIND_PARAM[value ?? '']
                    const cat = categories.data?.find((c) => c.id === filters.categoryId)
                    const keepCategory = !kind || !cat || cat.kind === kind
                    update({ tipo: value || undefined, categoria: keepCategory ? filters.categoryId : undefined })
                  }}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="field">
          <label htmlFor="filtro-categoria">Categoria</label>
          <select
            id="filtro-categoria"
            className="input"
            value={filters.categoryId ?? ''}
            onChange={(e) => update({ categoria: e.target.value || undefined })}
          >
            <option value="">Todas</option>
            {categoryOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="filtro-ordem">Ordenar por</label>
          <select
            id="filtro-ordem"
            className="input"
            value={filters.sort}
            onChange={(e) => update({ ordem: e.target.value === 'recentes' ? undefined : e.target.value })}
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </form>

      {list.isPending ? (
        <div className={styles.loading}>
          <LoadingLabel>Carregando lançamentos…</LoadingLabel>
          <Skeleton height="1.25rem" width="16rem" />
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} height="3rem" />
          ))}
        </div>
      ) : list.isError ? (
        <ErrorState title="Não deu para carregar os lançamentos" error={list.error} onRetry={() => list.refetch()} />
      ) : list.data.items.length === 0 ? (
        active ? (
          <EmptyState
            title="Nenhum lançamento com esses filtros"
            action={
              <button type="button" className="btn btn-quiet" onClick={clear}>
                Limpar filtros
              </button>
            }
          >
            Tente outra palavra ou outra categoria.
          </EmptyState>
        ) : (
          <EmptyState
            title={`Nada lançado em ${monthLabel(filters.month)}`}
            action={
              <button type="button" className="btn btn-primary" onClick={editor.openNew}>
                <Icon name="plus" size={18} />
                Novo lançamento
              </button>
            }
          >
            Registre o primeiro gasto ou entrada do mês.
          </EmptyState>
        )
      ) : (
        <>
          <div className={styles.totals} aria-live="polite" data-stale={list.isPlaceholderData || undefined}>
            <p>
              <strong className="tabular">{list.data.totals.count}</strong>{' '}
              {list.data.totals.count === 1 ? 'lançamento' : 'lançamentos'}
              {active && (
                <>
                  {' '}
                  com filtro.{' '}
                  <button type="button" className="btn-link" onClick={clear}>
                    Limpar filtros
                  </button>
                </>
              )}
            </p>
            <dl className={styles.totalsList}>
              <div>
                <dt>Entradas</dt>
                <dd className="tabular" data-kind="income">
                  {formatBRL(list.data.totals.income)}
                </dd>
              </div>
              <div>
                <dt>Saídas</dt>
                <dd className="tabular" data-kind="expense">
                  {formatBRL(list.data.totals.expense)}
                </dd>
              </div>
            </dl>
          </div>
          <div data-stale={list.isPlaceholderData || undefined} className={styles.results}>
            <TransactionList items={list.data.items} groupByDay={filters.sort === 'recentes' || filters.sort === 'antigos'} label="Lançamentos do mês" />
          </div>
        </>
      )}
    </div>
  )
}
