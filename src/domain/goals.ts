import { monthsBetween } from './dates'
import type { Cents, Goal, ISODate } from './types'

export type GoalStatus = 'done' | 'overdue' | 'on-track' | 'no-deadline'

export interface GoalProjection {
  /** 0 a 1 */
  progress: number
  remaining: Cents
  status: GoalStatus
  /** Meses restantes até o prazo, contando o mês atual e o do prazo. */
  monthsLeft: number | null
  /** Quanto guardar por mês para chegar no prazo. */
  monthlyNeeded: Cents | null
}

export function projectGoal(goal: Goal, today: ISODate): GoalProjection {
  const remaining = Math.max(goal.target - goal.saved, 0)
  const progress = goal.target > 0 ? Math.min(goal.saved / goal.target, 1) : 0
  if (remaining === 0) {
    return { progress: 1, remaining: 0, status: 'done', monthsLeft: null, monthlyNeeded: null }
  }
  if (!goal.deadline) {
    return { progress, remaining, status: 'no-deadline', monthsLeft: null, monthlyNeeded: null }
  }
  if (goal.deadline < today) {
    return { progress, remaining, status: 'overdue', monthsLeft: 0, monthlyNeeded: null }
  }
  const monthsLeft = monthsBetween(today, goal.deadline) + 1
  return {
    progress,
    remaining,
    status: 'on-track',
    monthsLeft,
    monthlyNeeded: Math.ceil(remaining / monthsLeft),
  }
}
