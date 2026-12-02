import { currentMonth, monthLabel, shiftMonth } from '../domain/dates'
import { useMonth } from '../hooks/useMonth'
import { Icon } from './Icon'
import styles from './MonthPicker.module.css'

/** Navega entre meses. O mês vive na URL, então trocar de página mantém o mesmo mês. */
export function MonthPicker() {
  const [month, setMonth] = useMonth()
  const isCurrent = month === currentMonth()
  const prev = shiftMonth(month, -1)
  const next = shiftMonth(month, 1)

  return (
    <div className={styles.picker}>
      <fieldset className={styles.group}>
        <legend className="visually-hidden">Mês exibido</legend>
        <button type="button" className="icon-btn" onClick={() => setMonth(prev)} aria-label={`Mês anterior: ${monthLabel(prev)}`}>
          <Icon name="chevronLeft" />
        </button>
        <p className={styles.label} aria-live="polite">
          {monthLabel(month)}
        </p>
        <button type="button" className="icon-btn" onClick={() => setMonth(next)} aria-label={`Próximo mês: ${monthLabel(next)}`}>
          <Icon name="chevronRight" />
        </button>
      </fieldset>
      {!isCurrent && (
        <button type="button" className={`btn-link ${styles.today}`} onClick={() => setMonth(currentMonth())}>
          Voltar para este mês
        </button>
      )}
    </div>
  )
}
