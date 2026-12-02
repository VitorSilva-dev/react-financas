import styles from './Meter.module.css'

interface MeterProps {
  /** 0 a 1 */
  value: number
  label: string
  valueText: string
  done?: boolean
}

/** Barra de progresso fina (8px, pontas arredondadas) sobre o `<progress>` nativo. */
export function Meter({ value, label, valueText, done }: MeterProps) {
  const pct = Math.round(Math.min(Math.max(value, 0), 1) * 100)
  return (
    <progress
      className={styles.meter}
      max={100}
      value={pct}
      aria-label={label}
      aria-valuetext={valueText}
      data-done={done || undefined}
    >
      {pct}%
    </progress>
  )
}
