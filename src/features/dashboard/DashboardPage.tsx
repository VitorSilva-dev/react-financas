import { Link } from 'react-router'
import { useCategories, useGoals, useSummary, useTransactions } from '../../api/queries'
import { Icon } from '../../components/Icon'
import { Meter } from '../../components/Meter'
import { EmptyState, ErrorState, LoadingLabel, Skeleton } from '../../components/StateViews'
import { currentMonth, monthLabel, monthName, todayISO } from '../../domain/dates'
import { projectGoal } from '../../domain/goals'
import { formatBRL } from '../../domain/money'
import type { MonthSummary } from '../../domain/types'
import { useMonth } from '../../hooks/useMonth'
import { goalAdvice, progressText } from '../goals/goalText'
import { useTransactionEditor } from '../transactions/editorContext'
import { TransactionList } from '../transactions/TransactionList'
import { CashflowChart } from './CashflowChart'
import styles from './DashboardPage.module.css'
import { MonthRuler } from './MonthRuler'

export function DashboardPage() {
  const [month, setMonth] = useMonth()
  const summary = useSummary(month)
  const categories = useCategories()
  const editor = useTransactionEditor()

  return (
    <div className={styles.page}>
      <section
        className={styles.hero}
        aria-label="Resumo do mês"
        aria-busy={summary.isPlaceholderData || undefined}
        data-stale={summary.isPlaceholderData || undefined}
      >
        {summary.isPending || categories.isPending ? (
          <HeroSkeleton />
        ) : summary.isError ? (
          <ErrorState title="Não deu para carregar o resumo do mês" error={summary.error} onRetry={() => summary.refetch()} />
        ) : categories.isError ? (
          <ErrorState title="Não deu para carregar as categorias" error={categories.error} onRetry={() => categories.refetch()} />
        ) : summary.data.income === 0 && summary.data.expense === 0 ? (
          <EmptyState
            title={`Nada lançado em ${monthLabel(month)}`}
            action={
              <button type="button" className="btn btn-primary" onClick={editor.openNew}>
                <Icon name="plus" size={18} />
                Novo lançamento
              </button>
            }
          >
            Registre o salário e os primeiros gastos para ver para onde vai o dinheiro.
          </EmptyState>
        ) : (
          <>
            <Headline summary={summary.data} />
            <MonthRuler summary={summary.data} categories={categories.data} />
          </>
        )}
      </section>

      <div className={styles.columns}>
        <section
          className={styles.panel}
          aria-labelledby="fluxo-titulo"
          data-stale={summary.isPlaceholderData || undefined}
        >
          <h2 id="fluxo-titulo" className={styles.panelTitle}>
            Entradas e saídas nos últimos 6 meses
          </h2>
          {summary.isPending ? (
            <Skeleton height="220px" />
          ) : summary.isError ? (
            <ErrorState compact error={summary.error} onRetry={() => summary.refetch()} />
          ) : (
            <CashflowChart series={summary.data.series} selected={month} onSelect={setMonth} />
          )}
        </section>

        <GoalsPeek />
      </div>

      <RecentTransactions />
    </div>
  )
}

/** A frase do topo: quanto entrou, quanto saiu e quanto sobrou, com os números em destaque. */
function Headline({ summary }: { summary: MonthSummary }) {
  const isCurrent = summary.month === currentMonth()
  const name = monthName(summary.month)
  const positive = summary.balance >= 0
  return (
    <div className={styles.headline}>
      <p className={styles.sentence}>
        {isCurrent ? `Até agora, em ${name}, entraram ` : `Em ${name} entraram `}
        <Figure value={summary.income} kind="income" /> e saíram <Figure value={summary.expense} kind="expense" />.
      </p>
      <p className={styles.result} data-positive={positive || undefined}>
        {positive ? 'Sobraram ' : 'Faltaram '}
        <Figure value={Math.abs(summary.balance)} kind={positive ? 'income' : 'expense'} />
        {positive ? '.' : ': os gastos passaram da renda.'}
      </p>
    </div>
  )
}

function Figure({ value, kind }: { value: number; kind: 'income' | 'expense' }) {
  return (
    <strong className={styles.figure} data-kind={kind}>
      {formatBRL(value)}
    </strong>
  )
}

function HeroSkeleton() {
  return (
    <div className={styles.headline}>
      <LoadingLabel>Carregando resumo do mês…</LoadingLabel>
      <Skeleton height="2.75rem" width="min(36rem, 100%)" />
      <Skeleton height="2.75rem" width="min(22rem, 80%)" />
      <Skeleton height="28px" />
    </div>
  )
}

function GoalsPeek() {
  const goals = useGoals()
  const today = todayISO()
  const open = goals.data?.filter((g) => g.saved < g.target) ?? []

  return (
    <section className={styles.panel} aria-labelledby="metas-titulo">
      <div className={styles.panelHead}>
        <h2 id="metas-titulo" className={styles.panelTitle}>
          Metas em andamento
        </h2>
        <Link to="/metas" className={styles.more}>
          Ver metas
        </Link>
      </div>
      {goals.isPending ? (
        <div className={styles.goalList}>
          {[0, 1].map((i) => (
            <Skeleton key={i} height="3.5rem" />
          ))}
        </div>
      ) : goals.isError ? (
        <ErrorState compact error={goals.error} onRetry={() => goals.refetch()} />
      ) : open.length === 0 ? (
        <p className={styles.muted}>Nenhuma meta em andamento.</p>
      ) : (
        <ul className={styles.goalList}>
          {open.slice(0, 3).map((goal) => {
            const p = projectGoal(goal, today)
            return (
              <li key={goal.id} className={styles.goalItem}>
                <div className={styles.goalHead}>
                  <span className={styles.goalName}>{goal.name}</span>
                  <span className={`${styles.goalPct} tabular`}>{Math.round(p.progress * 100)}%</span>
                </div>
                <Meter value={p.progress} label={`Progresso de ${goal.name}`} valueText={progressText(goal)} />
                <p className={styles.goalAdvice}>{goalAdvice(goal, p)}</p>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function RecentTransactions() {
  const [month] = useMonth()
  const list = useTransactions({ month, sort: 'recentes' })
  const search = month === currentMonth() ? '' : `?mes=${month}`

  return (
    <section className={styles.recent} aria-labelledby="recentes-titulo">
      <div className={styles.panelHead}>
        <h2 id="recentes-titulo" className={styles.panelTitle}>
          Últimos lançamentos
        </h2>
        <Link to={`/lancamentos${search}`} className={styles.more}>
          Ver todos
        </Link>
      </div>
      {list.isPending ? (
        <div className={styles.goalList}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height="3rem" />
          ))}
        </div>
      ) : list.isError ? (
        <ErrorState compact error={list.error} onRetry={() => list.refetch()} />
      ) : list.data.items.length === 0 ? (
        <p className={styles.muted}>Nenhum lançamento neste mês.</p>
      ) : (
        <TransactionList items={list.data.items.slice(0, 5)} label="Últimos lançamentos" />
      )}
    </section>
  )
}
