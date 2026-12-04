import { getLang, getLocale } from '../i18n'
import type { Cents } from './types'

/** Formatadores por locale (a moeda é sempre o real; muda só a pontuação: "R$ 1.234,56" × "R$1,234.56"). */
const cache = new Map<string, { full: Intl.NumberFormat; compact: Intl.NumberFormat }>()
function formatters() {
  const locale = getLocale()
  let f = cache.get(locale)
  if (!f) {
    f = {
      full: new Intl.NumberFormat(locale, { style: 'currency', currency: 'BRL' }),
      compact: new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: 'BRL',
        notation: 'compact',
        maximumFractionDigits: 1,
      }),
    }
    cache.set(locale, f)
  }
  return f
}

/** Intl usa espaço não separável; normalizamos para espaço comum (cópia de texto e testes). */
const normalizeSpaces = (s: string) => s.replace(/[  ]/g, ' ')

/** Formata centavos como moeda: 123456 → "R$ 1.234,56" (pt) ou "R$1,234.56" (en). */
export function formatBRL(cents: Cents): string {
  return normalizeSpaces(formatters().full.format(cents / 100))
}

/** Versão curta para eixos de gráfico: 845000 → "R$ 8,5 mil" (pt) ou "R$8.5K" (en). */
export function formatBRLCompact(cents: Cents): string {
  return normalizeSpaces(formatters().compact.format(cents / 100))
}

/** Valor com sinal explícito, usado em listas de lançamentos. */
export function formatSigned(cents: Cents, kind: 'income' | 'expense'): string {
  return `${kind === 'income' ? '+' : '−'} ${formatBRL(Math.abs(cents))}`
}

/** Valor sem o símbolo, para preencher campos de formulário: 123456 → "1.234,56" (pt) ou "1,234.56" (en). */
export function centsToInput(cents: Cents): string {
  return normalizeSpaces(
    (cents / 100).toLocaleString(getLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  )
}

/**
 * Converte o que a pessoa digitou em centavos. Retorna `null` quando o texto não é um valor.
 * - Português: "1.234,56", "1234,5", "1234.56", "R$ 12", "12,00" (vírgula é decimal).
 * - Inglês: "1,234.56", "1234.5", "R$ 12", "12.00" (ponto é decimal, vírgula é milhar).
 */
export function parseBRL(raw: string, lang = getLang()): Cents | null {
  let s = raw.replace(/R\$|\s/g, '')
  if (s === '' || !/^[\d.,]+$/.test(s)) return null
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  if (lang === 'en') {
    // Vírgulas são separador de milhar e só podem vir antes do ponto decimal.
    if (lastComma > -1 && lastDot > -1 && lastComma > lastDot) return null
    if (s.indexOf('.') !== lastDot) return null
    s = s.replace(/,/g, '')
  } else if (lastComma > -1) {
    // Formato brasileiro: pontos são milhar e a vírgula é decimal.
    if (lastDot > lastComma || s.indexOf(',') !== lastComma) return null
    s = s.replace(/\./g, '').replace(',', '.')
  } else if (lastDot > -1) {
    // Só pontos: "1.234" (milhar) ou "12.5" (decimal, se houver 1–2 dígitos depois de um único ponto).
    const decimals = s.length - lastDot - 1
    const singleDot = s.indexOf('.') === lastDot
    if (!(singleDot && decimals <= 2)) s = s.replace(/\./g, '')
  }
  if ((s.split('.')[1]?.length ?? 0) > 2) return null
  const value = Number(s)
  if (!Number.isFinite(value)) return null
  return Math.round(value * 100)
}

/** Percentual inteiro de `part` sobre `whole`, protegido contra divisão por zero. */
export function percent(part: number, whole: number): number {
  if (whole <= 0) return 0
  return Math.round((part / whole) * 100)
}
