import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { json, request } from '../../api/client'
import { categoriesFor } from '../../domain/categories'
import { brlToUsd, FALLBACK_RATE, getRate, loadRate, setRate, usdToBrl } from '../../domain/exchange'
import type { Transaction } from '../../domain/types'
import { setLang } from '../../i18n'
import { getDb, setDb } from '../../mocks/db'
import { fixtureTransactions, freezeToday, renderApp, seedApi } from '../../test/utils'

const TEST_RATE = { value: 5, date: null, source: 'fallback' as const }

/** Lançamento de exemplo feito em dólar: US$ 100 a R$ 5,50 = R$ 550. */
const dollarIncome: Transaction = {
  id: 't-usd',
  description: 'Cliente no exterior',
  amount: 55_000,
  kind: 'income',
  categoryId: 'freelas',
  date: '2026-12-13',
  original: { currency: 'USD', amount: 10_000, rate: 5.5 },
}

afterEach(() => {
  setLang('pt')
  setRate(TEST_RATE)
  vi.useRealTimers()
})

describe('Cotação do dólar', () => {
  it('converte nos dois sentidos, arredondando para o centavo', () => {
    expect(usdToBrl(10_000, 5.6798)).toBe(56_798)
    expect(brlToUsd(56_798, 5.6798)).toBe(10_000)
    expect(brlToUsd(100, 3)).toBe(33)
  })

  it('busca a cotação do dia e guarda para usar sem conexão', async () => {
    const ok = vi.fn<typeof fetch>(async () => Response.json({ USDBRL: { bid: '5.6798', timestamp: '1796402705' } }))
    expect(await loadRate(ok)).toMatchObject({ value: 5.6798, source: 'live' })

    const offline = vi.fn<typeof fetch>(async () => {
      throw new TypeError('Failed to fetch')
    })
    expect(await loadRate(offline)).toMatchObject({ value: 5.6798, source: 'saved' })

    localStorage.clear()
    expect(await loadRate(offline)).toMatchObject({ value: FALLBACK_RATE, source: 'fallback' })
    expect(getRate().source).toBe('fallback')
  })
})

describe('Lançamentos em dólar', () => {
  beforeEach(() => {
    freezeToday()
    seedApi()
  })

  it('a API converte para reais pelo valor original, mesmo que o cliente mande outro valor', async () => {
    const saved = await request<Transaction>('/transactions', {
      method: 'POST',
      body: json({
        description: 'Assinatura',
        amount: 1, // valor errado de propósito
        kind: 'expense',
        categoryId: 'assinaturas',
        date: '2026-12-15',
        original: { currency: 'USD', amount: 2_000, rate: 5.6798 },
      }),
    })
    expect(saved.amount).toBe(11_360) // US$ 20,00 × 5,6798 = R$ 113,596 → R$ 113,60
  })

  it('cadastra uma entrada em dólar pela tela e mostra a conversão para reais', async () => {
    const { user } = renderApp('/lancamentos')
    await screen.findByRole('region', { name: 'Lançamentos do mês' })
    await user.click(screen.getByRole('button', { name: 'Novo lançamento' }))
    const dialog = screen.getByRole('dialog', { name: 'Novo lançamento' })

    await user.click(within(dialog).getByLabelText('Entrada'))
    await user.type(within(dialog).getByLabelText('Descrição'), 'Projeto no exterior')
    await user.click(within(dialog).getByLabelText('Dólar (US$)'))
    const rate = within(dialog).getByLabelText('Cotação (R$ por US$ 1)')
    expect(rate).toHaveValue('5,00') // cotação carregada (fixa nos testes)
    await user.clear(rate)
    await user.type(rate, '5,68')
    await user.type(within(dialog).getByLabelText('Valor (US$)'), '100,00')
    expect(within(dialog).getByText('Em reais: R$ 568,00')).toBeInTheDocument()
    await user.selectOptions(within(dialog).getByLabelText('Categoria'), 'Freelas')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar lançamento' }))

    expect(await screen.findByText('Lançamento salvo.')).toBeInTheDocument()
    expect(getDb().transactions.find((t) => t.description === 'Projeto no exterior')).toMatchObject({
      amount: 56_800,
      kind: 'income',
      original: { currency: 'USD', amount: 10_000, rate: 5.68 },
    })
    expect(await screen.findByText('US$ 100,00 · cotação R$ 5,68')).toBeInTheDocument()
  })

  it('em inglês mostra o valor original em dólar e os reais na observação', async () => {
    setLang('en')
    setDb({ categories: categoriesFor('en'), transactions: [...structuredClone(fixtureTransactions), dollarIncome], goals: [] })
    renderApp('/lancamentos')
    await screen.findByRole('region', { name: 'Transactions this month' })
    const row = screen.getByText('Cliente no exterior').closest('li')!
    expect(within(row).getByText('R$550.00 · rate R$ 5.50')).toBeInTheDocument()
    expect(within(row).getAllByText(/\$100\.00/).length).toBeGreaterThan(0)
  })
})
