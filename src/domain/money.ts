import type { Cents } from './types'

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const brlCompact = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
})

/** Intl usa espaço não separável; normalizamos para espaço comum (cópia de texto e testes). */
const normalizeSpaces = (s: string) => s.replace(/[  ]/g, ' ')

/** Formata centavos como moeda: 123456 → "R$ 1.234,56". */
export function formatBRL(cents: Cents): string {
  return normalizeSpaces(brl.format(cents / 100))
}

/** Versão curta para eixos de gráfico: 845000 → "R$ 8,5 mil". */
export function formatBRLCompact(cents: Cents): string {
  return normalizeSpaces(brlCompact.format(cents / 100))
}

/** Valor com sinal explícito, usado em listas de lançamentos. */
export function formatSigned(cents: Cents, kind: 'income' | 'expense'): string {
  return `${kind === 'income' ? '+' : '−'} ${formatBRL(Math.abs(cents))}`
}

/** Valor em reais sem o símbolo, para preencher campos de formulário: 123456 → "1.234,56". */
export function centsToInput(cents: Cents): string {
  return normalizeSpaces(
    (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  )
}

/**
 * Converte o que a pessoa digitou em centavos. Aceita "1.234,56", "1234,5", "1234.56",
 * "R$ 12" e "12,00". Retorna `null` quando o texto não é um valor.
 */
export function parseBRL(raw: string): Cents | null {
  let s = raw.replace(/R\$|\s/g, '')
  if (s === '' || !/^[\d.,]+$/.test(s)) return null
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  if (lastComma > -1) {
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
