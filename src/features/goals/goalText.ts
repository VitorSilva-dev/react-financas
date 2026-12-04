import { monthYearLabel } from '../../domain/dates'
import type { GoalProjection } from '../../domain/goals'
import { formatBRL } from '../../domain/money'
import type { Goal } from '../../domain/types'
import { t } from '../../i18n'

/** Frase curta que diz o que fazer para chegar na meta. */
export function goalAdvice(goal: Goal, p: GoalProjection): string {
  const text = t().goalText
  switch (p.status) {
    case 'done':
      return text.done
    case 'overdue':
      return text.overdue(formatBRL(p.remaining))
    case 'no-deadline':
      return text.noDeadline(formatBRL(p.remaining))
    case 'on-track':
      return p.monthsLeft === 1
        ? text.thisMonth(formatBRL(p.monthlyNeeded ?? 0))
        : text.monthly(formatBRL(p.monthlyNeeded ?? 0), monthYearLabel(goal.deadline ?? ''))
  }
}

export function progressText(goal: Goal): string {
  return t().goalText.progress(formatBRL(goal.saved), formatBRL(goal.target))
}
