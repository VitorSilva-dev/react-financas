import { describe, expect, it } from 'vitest'
import { projectGoal } from './goals'
import type { Goal } from './types'

const goal = (over: Partial<Goal>): Goal => ({
  id: 'g',
  name: 'Meta',
  target: 120_000,
  saved: 0,
  deadline: null,
  createdAt: '2026-01-01',
  contributions: [],
  ...over,
})

describe('projectGoal', () => {
  it('divide o que falta pelos meses até o prazo, contando o mês atual', () => {
    // dez/2026 até mai/2027 = 6 meses; faltam R$ 1.200 → R$ 200 por mês
    const p = projectGoal(goal({ deadline: '2027-05-31' }), '2026-12-15')
    expect(p).toMatchObject({ status: 'on-track', monthsLeft: 6, monthlyNeeded: 20_000, remaining: 120_000 })
  })

  it('arredonda o valor mensal para cima (nunca fica faltando centavo)', () => {
    const p = projectGoal(goal({ target: 100_000, deadline: '2027-02-01' }), '2026-12-01')
    expect(p.monthlyNeeded).toBe(33_334)
  })

  it('reconhece meta concluída, atrasada e sem prazo', () => {
    expect(projectGoal(goal({ saved: 130_000 }), '2026-12-15')).toMatchObject({ status: 'done', progress: 1 })
    expect(projectGoal(goal({ deadline: '2026-11-30' }), '2026-12-15').status).toBe('overdue')
    expect(projectGoal(goal({ saved: 30_000 }), '2026-12-15')).toMatchObject({ status: 'no-deadline', progress: 0.25 })
  })
})
