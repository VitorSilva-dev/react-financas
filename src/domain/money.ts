import { getCurrency, getLang, getLocale } from '../i18n'
import { brlToUsd, usdToBrl } from './exchange'
import type { Cents, Currency } from './types'

/** Formatadores do Intl por locale e moeda (criados na primeira vez que cada combinação é usada). */
const cache = new Map<string, { full: Intl.NumberFormat; compact: Intl.NumberFormat }>()
function formatters(currency: Currency) {
  const locale = getLocale()
  const key = `${locale}:${currency}`
  let f = cache.get(key)
  if (!f) {
    f = {
      full: new Intl.NumberFormat(locale, { style: 'currency', currency }),
      compact: new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        notation: 'compact',
        maximumFractionDigits: 1,
      }),
    }
    cache.set(key, f)
  }
  return f
}

/** Intl usa espaços não separáveis (U+00A0 e U+202F); trocamos por espaço comum (cópia de texto e testes). */
const normalizeSpaces = (s: string) => s.replace(/[  ]/g, ' ')

/** Valor em centavos de real convertido para a moeda de exibição (dólar na versão em inglês). */
function toDisplay(brlCents: Cents): Cents {
  return getCurrency() === 'USD' ? brlToUsd(brlCents) : brlCents
}

/** Caminho inverso: valor digitado na moeda de exibição → centavos de real para guardar. */
export function displayToBrl(displayCents: Cents): Cents {
  return getCurrency() === 'USD' ? usdToBrl(displayCents) : displayCents
}

/**
 * Formata um valor guardado em reais na moeda de exibição do idioma:
 * 123456 → "R$ 1.234,56" (pt) ou, com US$ 1 = R$ 5, "$246.91" (en).
 */
export function formatMoney(brlCents: Cents): string {
  const currency = getCurrency()
  return normalizeSpaces(formatters(currency).full.format(toDisplay(brlCents) / 100))
}

/** Versão curta para eixos de gráfico: 845000 → "R$ 8,5 mil" (pt) ou "$1.7K" (en, US$ 1 = R$ 5). */
export function formatMoneyCompact(brlCents: Cents): string {
  const currency = getCurrency()
  return normalizeSpaces(formatters(currency).compact.format(toDisplay(brlCents) / 100))
}

/** Formata um valor numa moeda específica, sem conversão: (10000, 'USD') → "US$ 100,00" (pt) ou "$100.00" (en). */
export function formatCurrency(cents: Cents, currency: Currency): string {
  return normalizeSpaces(formatters(currency).full.format(cents / 100))
}

/** Valor com sinal explícito, usado em listas de lançamentos. */
export function formatSigned(brlCents: Cents, kind: 'income' | 'expense'): string {
  return `${kind === 'income' ? '+' : '−'} ${formatMoney(Math.abs(brlCents))}`
}

/** Valor sem o símbolo, para preencher campos de formulário: 123456 → "1.234,56" (pt) ou "1,234.56" (en). */
export function centsToInput(cents: Cents): string {
  return normalizeSpaces(
    (cents / 100).toLocaleString(getLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  )
}

/** Cotação para o campo do formulário: 5.6798 → "5,6798" (pt) ou "5.6798" (en). */
export function rateToInput(rate: number): string {
  return rate.toLocaleString(getLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 4, useGrouping: false })
}

/** Cotação com até 4 casas, no formato do idioma: "5,68" (pt) ou "5.68" (en). */
export function formatRate(rate: number): string {
  return rate.toLocaleString(getLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 4 })
}

/** Normaliza o número digitado para o formato do JavaScript ("1234.56"), ou `null` se não for número. */
function normalizeNumber(raw: string, lang: 'pt' | 'en', maxDecimals: number): string | null {
  let s = raw.replace(/US\$|R\$|\$|\s/g, '')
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
    // Só pontos: "1.234" (milhar) ou "12.5" (decimal). Com um único ponto e até `maxDecimals`
    // dígitos depois dele, é decimal (valores: até 2 casas; cotações: até 4, ex.: "5.6798").
    const decimals = s.length - lastDot - 1
    const singleDot = s.indexOf('.') === lastDot
    if (!(singleDot && decimals <= maxDecimals)) s = s.replace(/\./g, '')
  }
  if ((s.split('.')[1]?.length ?? 0) > maxDecimals) return null
  return Number.isFinite(Number(s)) ? s : null
}

/**
 * Converte o valor digitado em centavos. Retorna `null` quando o texto não é um valor.
 * - Português: "1.234,56", "1234,5", "1234.56", "R$ 12", "12,00" (vírgula é decimal).
 * - Inglês: "1,234.56", "1234.5", "$12", "12.00" (ponto é decimal, vírgula é milhar).
 */
export function parseMoney(raw: string, lang = getLang()): Cents | null {
  const s = normalizeNumber(raw, lang, 2)
  return s === null ? null : Math.round(Number(s) * 100)
}

/** Converte a cotação digitada ("5,68" / "5.6798") em número; `null` se inválida. */
export function parseRate(raw: string, lang = getLang()): number | null {
  const s = normalizeNumber(raw, lang, 4)
  return s === null ? null : Number(s)
}

/** Percentual inteiro de `part` sobre `whole`, protegido contra divisão por zero. */
export function percent(part: number, whole: number): number {
  if (whole <= 0) return 0
  return Math.round((part / whole) * 100)
}
