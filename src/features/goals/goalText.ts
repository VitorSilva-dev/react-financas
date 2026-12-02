import { monthYearLabel } from '../../domain/dates'
import type { GoalProjection } from '../../domain/goals'
import { formatBRL } from '../../domain/money'
import type { Goal } from '../../domain/types'

/** Frase curta que diz o que fazer para chegar na meta. */
export function goalAdvice(goal: Goal, p: GoalProjection): string {
  switch (p.status) {
    case 'done':
      return 'Meta alcançada.'
    case 'overdue':
      return `O prazo passou. Faltam ${formatBRL(p.remaining)}.`
    case 'no-deadline':
      return `Faltam ${formatBRL(p.remaining)}. Sem prazo definido.`
    case 'on-track':
      return p.monthsLeft === 1
        ? `Guarde ${formatBRL(p.monthlyNeeded ?? 0)} até o fim deste mês.`
        : `Guarde ${formatBRL(p.monthlyNeeded ?? 0)} por mês até ${monthYearLabel(goal.deadline ?? '')}.`
  }
}

export function progressText(goal: Goal): string {
  return `${formatBRL(goal.saved)} de ${formatBRL(goal.target)}`
}
