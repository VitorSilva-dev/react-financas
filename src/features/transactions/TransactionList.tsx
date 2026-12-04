import { useCategoryMap } from '../../api/queries'
import { CategoryDot } from '../../components/CategoryDot'
import { Icon } from '../../components/Icon'
import { dayLabel } from '../../domain/dates'
import { formatCurrency, formatMoney, formatRate } from '../../domain/money'
import type { Transaction } from '../../domain/types'
import { useTransactionEditor } from './editorContext'
import styles from './TransactionList.module.css'
import { getCurrency, t } from '../../i18n'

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
        {items.map((item) => (
          <Row key={item.id} transaction={item} showDate />
        ))}
      </ul>
    )
  }

  const groups = new Map<string, Transaction[]>()
  for (const item of items) groups.set(item.date, [...(groups.get(item.date) ?? []), item])

  return (
    <section className={styles.groups} aria-label={label}>
      {[...groups].map(([date, dayItems]) => {
        const net = dayItems.reduce((sum, item) => sum + (item.kind === 'income' ? item.amount : -item.amount), 0)
        const headingId = `dia-${date}`
        return (
          <section key={date} aria-labelledby={headingId} className={styles.group}>
            <header className={styles.dayHeader}>
              <h3 id={headingId} className={styles.day}>
                {dayLabel(date)}
              </h3>
              <span className={`${styles.dayNet} tabular`}>
                <span className="visually-hidden">{t().list.dayBalance}</span>
                {net >= 0 ? '+' : '−'} {formatMoney(Math.abs(net))}
              </span>
            </header>
            <ul className={styles.list}>
              {dayItems.map((item) => (
                <Row key={item.id} transaction={item} />
              ))}
            </ul>
          </section>
        )
      })}
    </section>
  )
}

function Row({ transaction: tx, showDate }: { transaction: Transaction; showDate?: boolean }) {
  const { map } = useCategoryMap()
  const editor = useTransactionEditor()
  const category = map.get(tx.categoryId)
  const [, , day] = tx.date.split('-')

  // Valor exibido: na moeda do idioma. Um lançamento feito em dólar mostra o valor original exato
  // na versão em inglês (sem reconverter pela cotação de hoje).
  const showsOriginal = Boolean(tx.original) && getCurrency() === 'USD'
  const amountText = showsOriginal && tx.original ? formatCurrency(tx.original.amount, 'USD') : formatMoney(tx.amount)
  const originalNote = tx.original
    ? t().list.originalNote(
        showsOriginal ? formatCurrency(tx.amount, 'BRL') : formatCurrency(tx.original.amount, 'USD'),
        `R$ ${formatRate(tx.original.rate)}`,
      )
    : null

  return (
    <li className={styles.row}>
      <CategoryDot category={category} size={12} />
      <div className={styles.main}>
        <button type="button" className={styles.description} onClick={() => editor.openEdit(tx)}>
          {tx.description}
          <span className="visually-hidden">{t().list.editSuffix}</span>
        </button>
        <p className={styles.meta}>
          {category?.name ?? t().list.noCategory}
          {showDate && <span className={styles.date}>{t().list.day(Number(day))}</span>}
          {originalNote && <span className={styles.notes}>{originalNote}</span>}
          {tx.notes && <span className={styles.notes}>{tx.notes}</span>}
        </p>
      </div>
      <p className={`${styles.amount} tabular`} data-kind={tx.kind}>
        <span className="visually-hidden">{tx.kind === 'income' ? t().list.incomeOf : t().list.expenseOf}</span>
        <span aria-hidden="true">
          {tx.kind === 'income' ? '+' : '−'} {amountText}
        </span>
        <span className="visually-hidden">{amountText}</span>
      </p>
      <div className={styles.actions}>
        <button
          type="button"
          className="icon-btn"
          onClick={() => editor.openEdit(tx)}
          aria-label={t().list.edit(tx.description)}
        >
          <Icon name="pencil" size={18} />
        </button>
        <button type="button" className="icon-btn" onClick={() => editor.remove(tx)} aria-label={t().list.remove(tx.description)}>
          <Icon name="trash" size={18} />
        </button>
      </div>
    </li>
  )
}
