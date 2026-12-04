import { getLang, getLocale } from '../i18n'
import type { ISODate, MonthKey } from './types'

const pad = (n: number) => String(n).padStart(2, '0')

export function toISODate(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayISO(): ISODate {
  return toISODate(new Date())
}

export function currentMonth(): MonthKey {
  return todayISO().slice(0, 7)
}

export function isMonthKey(value: string | null | undefined): value is MonthKey {
  return !!value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

/** Cria a data no fuso local (`new Date('2026-12-01')` usaria UTC e poderia voltar um dia). */
export function parseISODate(iso: ISODate): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
}

export function isISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  return toISODate(parseISODate(value)) === value
}

export function shiftMonth(month: MonthKey, delta: number): MonthKey {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y ?? 1970, (m ?? 1) - 1 + delta, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

/** `count` meses terminando em `month` (inclusive), do mais antigo ao mais novo. */
export function monthRange(month: MonthKey, count: number): MonthKey[] {
  return Array.from({ length: count }, (_, i) => shiftMonth(month, i - count + 1))
}

export function monthOf(iso: ISODate): MonthKey {
  return iso.slice(0, 7)
}

export function daysInMonth(month: MonthKey): number {
  const [y, m] = month.split('-').map(Number)
  return new Date(y ?? 1970, m ?? 1, 0).getDate()
}

/** Formatadores do Intl por locale (criados na primeira vez que cada idioma é usado). */
const cache = new Map<string, Record<'long' | 'short' | 'day' | 'monthYear' | 'monthYearLong', Intl.DateTimeFormat>>()
function formats() {
  const locale = getLocale()
  let f = cache.get(locale)
  if (!f) {
    f = {
      long: new Intl.DateTimeFormat(locale, { month: 'long' }),
      short: new Intl.DateTimeFormat(locale, { month: 'short' }),
      day: new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }),
      monthYear: new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric' }),
      monthYearLong: new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }),
    }
    cache.set(locale, f)
  }
  return f
}

const firstOfMonth = (month: MonthKey) => parseISODate(`${month}-01`)
const clean = (s: string) => s.replace(/\./g, '').replace(/[  ]/g, ' ')

/** "dezembro" / "December" */
export function monthName(month: MonthKey): string {
  return formats().long.format(firstOfMonth(month))
}

/** "dezembro de 2026" / "December 2026" */
export function monthLabel(month: MonthKey): string {
  if (getLang() === 'pt') return `${monthName(month)} de ${month.slice(0, 4)}`
  return formats().monthYearLong.format(firstOfMonth(month))
}

/** "dez" / "Dec" */
export function monthAbbr(month: MonthKey): string {
  return clean(formats().short.format(firstOfMonth(month)))
}

/** "quarta-feira, 2 de dezembro" / "Wednesday, December 2" */
export function dayLabel(iso: ISODate): string {
  const text = formats().day.format(parseISODate(iso))
  if (getLang() !== 'pt') return text
  // Em português o primeiro dia do mês é escrito como ordinal: "1º de dezembro".
  return text.replace(/(^|\s)1 de /, (_, before: string) => `${before}1º de `)
}

/** "mar de 2027" / "Mar 2027" */
export function monthYearLabel(iso: ISODate): string {
  return clean(formats().monthYear.format(parseISODate(iso)))
}

/** Diferença em meses entre o mês de `from` e o mês de `to`. */
export function monthsBetween(from: ISODate, to: ISODate): number {
  const [fy, fm] = from.split('-').map(Number)
  const [ty, tm] = to.split('-').map(Number)
  return ((ty ?? 0) - (fy ?? 0)) * 12 + ((tm ?? 0) - (fm ?? 0))
}
