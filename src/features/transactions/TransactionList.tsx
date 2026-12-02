import { useCategoryMap } from '../../api/queries'
import { CategoryDot } from '../../components/CategoryDot'
import { Icon } from '../../components/Icon'
import { dayLabel } from '../../domain/dates'
import { formatBRL, formatSigned } from '../../domain/money'
import type { Transaction } from '../../domain/types'
import { useTransactionEditor } from './editorContext'
import styles from './TransactionList.module.css'

interface TransactionListProps {
  items: Transaction[]
  /** Agrupa por dia com o saldo do dia (lista completa). */
  groupByDay?: boolean
  label: string
}

export function TransactionList({ items, groupByDay = false, label }: TransactionListProps) {
  if (!groupByDay) {
    return (
      <ul className={styles.list} aria-label={label}>
        {items.map((t) => (
          <Row key={t.id} transaction={t} showDate />
        ))}
      </ul>
    )
  }

  const groups = new Map<string, Transaction[]>()
  for (const t of items) groups.set(t.date, [...(groups.get(t.date) ?? []), t])

  return (
    <section className={styles.groups} aria-label={label}>
      {[...groups].map(([date, dayItems]) => {
        const net = dayItems.reduce((sum, t) => sum + (t.kind === 'income' ? t.amount : -t.amount), 0)
        const headingId = `dia-${date}`
        return (
          <section key={date} aria-labelledby={headingId} className={styles.group}>
            <header className={styles.dayHeader}>
              <h3 id={headingId} className={styles.day}>
                {dayLabel(date)}
              </h3>
              <span className={`${styles.dayNet} tabular`}>
                <span className="visually-hidden">Saldo do dia: </span>
                {net >= 0 ? '+' : '−'} {formatBRL(Math.abs(net))}
              </span>
            </header>
            <ul className={styles.list}>
              {dayItems.map((t) => (
                <Row key={t.id} transaction={t} />
              ))}
            </ul>
          </section>
        )
      })}
    </section>
  )
}

function Row({ transaction: t, showDate }: { transaction: Transaction; showDate?: boolean }) {
  const { map } = useCategoryMap()
  const editor = useTransactionEditor()
  const category = map.get(t.categoryId)
  const [, , day] = t.date.split('-')

  return (
    <li className={styles.row}>
      <CategoryDot category={category} size={12} />
      <div className={styles.main}>
        <button type="button" className={styles.description} onClick={() => editor.openEdit(t)}>
          {t.description}
          <span className="visually-hidden">, editar</span>
        </button>
        <p className={styles.meta}>
          {category?.name ?? 'Sem categoria'}
          {showDate && <span className={styles.date}>dia {Number(day)}</span>}
          {t.notes && <span className={styles.notes}>{t.notes}</span>}
        </p>
      </div>
      <p className={`${styles.amount} tabular`} data-kind={t.kind}>
        <span className="visually-hidden">{t.kind === 'income' ? 'Entrada de ' : 'Saída de '}</span>
        <span aria-hidden="true">{formatSigned(t.amount, t.kind)}</span>
        <span className="visually-hidden">{formatBRL(t.amount)}</span>
      </p>
      <div className={styles.actions}>
        <button
          type="button"
          className="icon-btn"
          onClick={() => editor.openEdit(t)}
          aria-label={`Editar ${t.description}`}
        >
          <Icon name="pencil" size={18} />
        </button>
        <button type="button" className="icon-btn" onClick={() => editor.remove(t)} aria-label={`Excluir ${t.description}`}>
          <Icon name="trash" size={18} />
        </button>
      </div>
    </li>
  )
}
