import { useState } from 'react'
import { monthAbbr, monthLabel } from '../../domain/dates'
import { formatMoney, formatMoneyCompact } from '../../domain/money'
import type { MonthKey, MonthSummary } from '../../domain/types'
import { useElementWidth } from '../../hooks/useElementWidth'
import styles from './CashflowChart.module.css'
import { t } from '../../i18n'

interface CashflowChartProps {
  series: MonthSummary['series']
  selected: MonthKey
  onSelect: (month: MonthKey) => void
}

const HEIGHT = 220
const MARGIN = { top: 12, right: 8, bottom: 30, left: 64 }

/** Arredonda o topo do eixo para um valor "redondo" (1, 2, 2,5 ou 5 × 10ⁿ). */
function niceMax(value: number): { max: number; step: number } {
  if (value <= 0) return { max: 100_000, step: 25_000 }
  const rough = value / 4
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough) ?? rough
  return { max: Math.ceil(value / step) * step, step }
}

/** Barra com topo arredondado (4px) e base reta, presa à linha de base. */
function barPath(x: number, y: number, w: number, h: number): string {
  if (h <= 0) return ''
  const r = Math.min(4, w / 2, h)
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}

/**
 * Entradas e saídas dos últimos 6 meses, em barras lado a lado. Desenhado em SVG à mão
 * (sem biblioteca de gráficos) na largura real do contêiner, para o texto não escalar.
 * Cada mês tem um botão transparente por cima: dá para navegar com teclado e trocar de mês.
 */
export function CashflowChart({ series, selected, onSelect }: CashflowChartProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)

  const innerW = Math.max(width - MARGIN.left - MARGIN.right, 120)
  const innerH = HEIGHT - MARGIN.top - MARGIN.bottom
  const { max, step } = niceMax(Math.max(...series.flatMap((s) => [s.income, s.expense])))
  const y = (v: number) => MARGIN.top + innerH - (v / max) * innerH
  const groupW = innerW / series.length
  const barW = Math.min(22, Math.max(6, (groupW * 0.56 - 2) / 2))
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step)
  const active = hover !== null ? series[hover] : undefined

  return (
    <div className={styles.chart}>
      <ul className={styles.legend} aria-label={t().chart.legend}>
        <li>
          <span className={styles.key} data-kind="income" aria-hidden="true" /> {t().common.income}
        </li>
        <li>
          <span className={styles.key} data-kind="expense" aria-hidden="true" /> {t().common.expense}
        </li>
      </ul>

      <div ref={ref} className={styles.plot} onMouseLeave={() => setHover(null)}>
        <svg width={width} height={HEIGHT} aria-hidden="true" className={styles.svg}>
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={MARGIN.left}
                x2={MARGIN.left + innerW}
                y1={y(tick)}
                y2={y(tick)}
                className={tick === 0 ? styles.baseline : styles.grid}
              />
              <text x={MARGIN.left - 10} y={y(tick)} dy="0.32em" textAnchor="end" className={styles.tick}>
                {tick === 0 ? formatMoneyCompact(0) : formatMoneyCompact(tick)}
              </text>
            </g>
          ))}
          {series.map((s, i) => {
            const cx = MARGIN.left + groupW * i + groupW / 2
            return (
              <g key={s.month} data-dim={hover !== null && hover !== i ? '' : undefined} className={styles.group}>
                <path d={barPath(cx - barW - 1, y(s.income), barW, y(0) - y(s.income))} className={styles.income} />
                <path d={barPath(cx + 1, y(s.expense), barW, y(0) - y(s.expense))} className={styles.expense} />
                <text
                  x={cx}
                  y={HEIGHT - 8}
                  textAnchor="middle"
                  className={s.month === selected ? styles.monthSelected : styles.month}
                >
                  {monthAbbr(s.month)}
                </text>
              </g>
            )
          })}
        </svg>

        <div className={styles.hits} style={{ left: MARGIN.left, width: innerW }}>
          {series.map((s, i) => (
            <button
              key={s.month}
              type="button"
              className={styles.hit}
              aria-current={s.month === selected ? 'date' : undefined}
              aria-label={t().chart.hitLabel(monthLabel(s.month), formatMoney(s.income), formatMoney(s.expense))}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onClick={() => onSelect(s.month)}
            />
          ))}
        </div>

        {active && hover !== null && (
          <div
            className={styles.tooltip}
            style={{
              left: Math.min(Math.max(MARGIN.left + groupW * hover + groupW / 2, 90), width - 90),
              top: Math.max(y(Math.max(active.income, active.expense)) - 8, 0),
            }}
            aria-hidden="true"
          >
            <p className={styles.tooltipTitle}>{monthLabel(active.month)}</p>
            <dl>
              <div>
                <dt>
                  <span className={styles.key} data-kind="income" /> {t().common.income}
                </dt>
                <dd className="tabular">{formatMoney(active.income)}</dd>
              </div>
              <div>
                <dt>
                  <span className={styles.key} data-kind="expense" /> {t().common.expense}
                </dt>
                <dd className="tabular">{formatMoney(active.expense)}</dd>
              </div>
              <div className={styles.tooltipNet}>
                <dt>{t().common.balance}</dt>
                <dd className="tabular">{formatMoney(active.income - active.expense)}</dd>
              </div>
            </dl>
          </div>
        )}
      </div>

      <details className={styles.table}>
        <summary>{t().common.seeAsTable}</summary>
        <table>
          <caption className="visually-hidden">{t().chart.tableCaption}</caption>
          <thead>
            <tr>
              <th scope="col">{t().common.month}</th>
              <th scope="col">{t().common.income}</th>
              <th scope="col">{t().common.expense}</th>
              <th scope="col">Saldo</th>
            </tr>
          </thead>
          <tbody>
            {series.map((s) => (
              <tr key={s.month}>
                <th scope="row">{monthLabel(s.month)}</th>
                <td className="tabular">{formatMoney(s.income)}</td>
                <td className="tabular">{formatMoney(s.expense)}</td>
                <td className="tabular">{formatMoney(s.income - s.expense)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}
