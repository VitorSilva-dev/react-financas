import { describe, expect, it } from 'vitest'
import { centsToInput, formatBRL, formatSigned, parseBRL, percent } from './money'

describe('formatBRL', () => {
  it('formata centavos como reais', () => {
    expect(formatBRL(123456)).toBe('R$ 1.234,56')
    expect(formatBRL(5)).toBe('R$ 0,05')
    expect(formatBRL(0)).toBe('R$ 0,00')
  })

  it('mostra sinal explícito em lançamentos', () => {
    expect(formatSigned(2500, 'income')).toBe('+ R$ 25,00')
    expect(formatSigned(2500, 'expense')).toBe('− R$ 25,00')
  })

  it('prepara o valor para o campo do formulário', () => {
    expect(centsToInput(123456)).toBe('1.234,56')
    expect(centsToInput(4990)).toBe('49,90')
  })
})

describe('parseBRL', () => {
  it.each([
    ['1.234,56', 123456],
    ['1234,56', 123456],
    ['1234,5', 123450],
    ['R$ 12', 1200],
    ['12,00', 1200],
    ['12.5', 1250],
    ['1.234', 123400],
    ['1.234.567,89', 123456789],
    [' 84,50 ', 8450],
  ])('"%s" vira %i centavos', (input, cents) => {
    expect(parseBRL(input)).toBe(cents)
  })

  it.each(['', 'abc', '12,345', '1,2,3', '1.234,5.6', '-10'])('rejeita "%s"', (input) => {
    expect(parseBRL(input)).toBeNull()
  })
})

describe('percent', () => {
  it('arredonda e protege divisão por zero', () => {
    expect(percent(1, 3)).toBe(33)
    expect(percent(10, 0)).toBe(0)
  })
})
