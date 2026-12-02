import { describe, expect, it } from 'vitest'
import { fieldErrorsOf, goalFormSchema, transactionFormSchema } from './schemas'

const valid = {
  kind: 'expense' as const,
  description: 'Feira',
  amount: '84,50',
  date: '2026-12-02',
  categoryId: 'mercado',
  notes: '',
}

describe('transactionFormSchema', () => {
  it('converte o que foi digitado no payload da API', () => {
    expect(transactionFormSchema.parse({ ...valid, description: '  Feira  ', notes: '  ' })).toEqual({
      kind: 'expense',
      description: 'Feira',
      amount: 8450,
      date: '2026-12-02',
      categoryId: 'mercado',
      notes: undefined,
    })
  })

  it('aponta cada campo inválido com uma mensagem clara', () => {
    const result = transactionFormSchema.safeParse({
      ...valid,
      description: 'a',
      amount: '0',
      date: '2026-02-30',
      categoryId: '',
    })
    expect(result.success).toBe(false)
    expect(fieldErrorsOf(result.error!)).toEqual({
      description: 'Descreva o lançamento com pelo menos 2 letras.',
      amount: 'O valor precisa ser maior que zero.',
      date: 'Informe uma data válida.',
      categoryId: 'Escolha uma categoria.',
    })
  })

  it('recusa valores que não são números e valores acima do limite', () => {
    const text = transactionFormSchema.safeParse({ ...valid, amount: 'dez reais' })
    expect(fieldErrorsOf(text.error!).amount).toBe('Use só números, como 1.234,56.')
    const huge = transactionFormSchema.safeParse({ ...valid, amount: '2.000.000,00' })
    expect(fieldErrorsOf(huge.error!).amount).toBe('O valor máximo é R$ 1.000.000,00.')
  })
})

describe('goalFormSchema', () => {
  it('aceita meta sem prazo', () => {
    expect(goalFormSchema.parse({ name: 'Reserva', target: '10.000', deadline: '' })).toEqual({
      name: 'Reserva',
      target: 1_000_000,
      deadline: null,
    })
  })
})
