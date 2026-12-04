import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { formatMoney, percent } from '../../domain/money'
import type { Category, MonthSummary } from '../../domain/types'
import styles from './MonthRuler.module.css'
import { t } from '../../i18n'

interface Part {
  id: string
  name: string
  value: number
  share: number
  slot: number | 'leftover'
  href?: string
}

interface MonthRulerProps {
  summary: MonthSummary
  categories: Category[]
}

/**
 * A "régua do mês": a renda do mês como uma faixa dividida entre as categorias de gasto,
 * na ordem fixa das categorias (a cor e a posição de cada uma não mudam de um mês para outro).
 * Quando os gastos passam da renda, a faixa vira o total gasto e uma marca mostra onde a renda acabou.
 */
export function MonthRuler({ summary, categories }: MonthRulerProps) {
  const text = t().ruler
  const [active, setActive] = useState<string | null>(null)
  const base = Math.max(summary.income, summary.expense)
  // Com sobra, cada parte é % da renda; com déficit, % do total gasto (nunca passa de 100%).
  const deficit = summary.expense > summary.income
  const shareBase = deficit ? summary.expense : summary.income
  const shareSuffix = deficit ? text.shareOfExpense : text.shareOfIncome
  const totals = new Map(summary.byCategory.map((c) => [c.categoryId, c.total]))
  const monthParam = `mes=${summary.month}`

  const parts: Part[] = categories
    .filter((c) => c.kind === 'expense' && (totals.get(c.id) ?? 0) > 0)
    .sort((a, b) => a.slot - b.slot)
    .map((c) => {
      const value = totals.get(c.id) ?? 0
      return {
        id: c.id,
        name: c.name,
        value,
        share: percent(value, shareBase),
        slot: c.slot,
        href: `/lancamentos?${monthParam}&tipo=saidas&categoria=${c.id}`,
      }
    })

  const leftover = summary.income - summary.expense
  if (leftover > 0) {
    parts.push({ id: 'sobrou', name: text.leftover, value: leftover, share: percent(leftover, summary.income), slot: 'leftover' })
  }

  const incomeMark = deficit && summary.income > 0 ? (summary.income / base) * 100 : null
  const shareLabel = (p: Part) => `${p.share}% ${shareSuffix}`
  const describe = (p: Part) => `${p.name}: ${formatMoney(p.value)}, ${shareLabel(p)}`
  const activePart = parts.find((p) => p.id === active)

  if (base === 0) return null

  return (
    <figure className={styles.ruler} aria-labelledby="regua-titulo">
      <figcaption id="regua-titulo" className={styles.caption}>
        {deficit ? text.captionDeficit : text.captionIncome}
      </figcaption>

      <div className={styles.track} data-dimmed={active ? '' : undefined} onMouseLeave={() => setActive(null)}>
        {parts.map((p) => {
          const style = {
            flexGrow: p.value,
            '--fill': p.slot === 'leftover' ? 'var(--leftover)' : `var(--cat-${p.slot})`,
            '--fill-ink': p.slot === 'leftover' ? 'var(--leftover-ink)' : `var(--cat-${p.slot}-ink)`,
          } as CSSProperties
          const content = (
            <span className={styles.share} aria-hidden="true">
              {p.share}%
            </span>
          )
          const common = {
            className: styles.part,
            style,
            'data-active': active === p.id ? '' : undefined,
            'data-leftover': p.slot === 'leftover' ? '' : undefined,
            onMouseEnter: () => setActive(p.id),
            onFocus: () => setActive(p.id),
            onBlur: () => setActive(null),
          }
          return p.href ? (
            <Link key={p.id} to={p.href} aria-label={`${describe(p)}. ${text.seeTransactions}`} {...common}>
              {content}
            </Link>
          ) : (
            <span key={p.id} {...common}>
              {content}
            </span>
          )
        })}
        {incomeMark !== null && (
          <span className={styles.incomeMark} style={{ left: `${incomeMark}%` }} aria-hidden="true" />
        )}
      </div>

      <p className={styles.readout} aria-hidden="true">
        {activePart ? (
          <>
            <strong>{activePart.name}</strong> {formatMoney(activePart.value)}, {shareLabel(activePart)}
          </>
        ) : incomeMark !== null ? (
          text.incomeMarkHint
        ) : (
          <>
            <span className={styles.hintPointer}>{text.hintPointer}</span>
            <span className={styles.hintTouch}>{text.hintTouch}</span>
          </>
        )}
      </p>

      <ul className={styles.legend} aria-label={text.categoriesLabel}>
        {parts.map((p) => (
          <li
            key={p.id}
            className={styles.legendItem}
            data-active={active === p.id ? '' : undefined}
          >
            <span
              className={styles.swatch}
              data-leftover={p.slot === 'leftover' ? '' : undefined}
              style={{ background: p.slot === 'leftover' ? undefined : `var(--cat-${p.slot})` }}
              aria-hidden="true"
            />
            {p.href ? (
              <Link to={p.href} className={styles.legendName}>
                {p.name}
              </Link>
            ) : (
              <span className={styles.legendName}>{p.name}</span>
            )}
            <span className={`${styles.legendValue} tabular`}>{formatMoney(p.value)}</span>
          </li>
        ))}
      </ul>

      <details className={styles.table}>
        <summary>{t().common.seeAsTable}</summary>
        <table>
          <caption className="visually-hidden">{text.tableCaption}</caption>
          <thead>
            <tr>
              <th scope="col">{t().common.category}</th>
              <th scope="col">{t().common.value}</th>
              <th scope="col">% {shareSuffix}</th>
            </tr>
          </thead>
          <tbody>
            {parts.map((p) => (
              <tr key={p.id}>
                <th scope="row">{p.name}</th>
                <td className="tabular">{formatMoney(p.value)}</td>
                <td className="tabular">{p.share}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
