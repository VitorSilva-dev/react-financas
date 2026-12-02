import { useCallback } from 'react'
import { useSearchParams } from 'react-router'
import { currentMonth, isMonthKey } from '../domain/dates'
import type { MonthKey } from '../domain/types'

/** O mês selecionado mora na URL (`?mes=2026-12`): dá para favoritar e compartilhar. */
export function useMonth(): [MonthKey, (month: MonthKey) => void] {
  const [params, setParams] = useSearchParams()
  const raw = params.get('mes')
  const month = isMonthKey(raw) ? raw : currentMonth()

  const setMonth = useCallback(
    (next: MonthKey) => {
      setParams(
        (prev) => {
          const copy = new URLSearchParams(prev)
          if (next === currentMonth()) copy.delete('mes')
          else copy.set('mes', next)
          return copy
        },
        { replace: true },
      )
    },
    [setParams],
  )

  return [month, setMonth]
}
