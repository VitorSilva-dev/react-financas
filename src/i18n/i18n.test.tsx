import { render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { categoriesFor } from '../domain/categories'
import { dayLabel, monthLabel } from '../domain/dates'
import { centsToInput, formatBRL, parseBRL } from '../domain/money'
import { setDb } from '../mocks/db'
import { fixtureGoals, fixtureTransactions, freezeToday, renderApp } from '../test/utils'
import { renderTemplate, setLang } from '.'

afterEach(() => setLang('pt'))

describe('Formatação por idioma', () => {
  it('formata valores no padrão de cada idioma, sempre em reais', () => {
    expect(formatBRL(123456)).toBe('R$ 1.234,56')
    expect(centsToInput(123456)).toBe('1.234,56')
    setLang('en')
    expect(formatBRL(123456)).toBe('R$1,234.56')
    expect(centsToInput(123456)).toBe('1,234.56')
  })

  it('lê o valor digitado com a pontuação do idioma', () => {
    expect(parseBRL('1.234,56', 'pt')).toBe(123456)
    expect(parseBRL('1,234.56', 'en')).toBe(123456)
    expect(parseBRL('1234.5', 'en')).toBe(123450)
    expect(parseBRL('R$ 12', 'en')).toBe(1200)
    expect(parseBRL('1.234,56', 'en')).toBeNull()
    expect(parseBRL('1.2.3', 'en')).toBeNull()
  })

  it('escreve meses e dias no idioma', () => {
    expect(monthLabel('2026-12')).toBe('dezembro de 2026')
    expect(dayLabel('2026-12-01')).toBe('terça-feira, 1º de dezembro')
    setLang('en')
    expect(monthLabel('2026-12')).toBe('December 2026')
    expect(dayLabel('2026-12-01')).toBe('Tuesday, December 1')
  })

  it('monta frases com partes em destaque na ordem de cada idioma', () => {
    const { container } = renderToContainer(
      renderTemplate('So far, {income} came in and {expense} went out.', { income: <b>A</b>, expense: <b>B</b> }),
    )
    expect(container.textContent).toBe('So far, A came in and B went out.')
  })
})

describe('App em inglês', () => {
  beforeEach(() => {
    setLang('en')
    freezeToday()
    setDb({
      categories: categoriesFor('en'),
      transactions: structuredClone(fixtureTransactions),
      goals: structuredClone(fixtureGoals),
    })
  })
  afterEach(() => vi.useRealTimers())

  it('mostra o painel com textos, categorias e valores em inglês', async () => {
    renderApp('/')
    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    const hero = await screen.findByRole('region', { name: 'Month summary' })
    expect(await within(hero).findByText(/So far in December/)).toHaveTextContent(
      'So far in December, R$8,000.00 came in and R$2,880.50 went out.',
    )
    expect(within(hero).getByText(/You have/)).toHaveTextContent('You have R$5,119.50 left.')
    expect(screen.getByRole('link', { name: /Housing: R\$2,500\.00, 31% of income/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Português' })).toHaveAttribute('href', expect.stringContaining('lang=pt'))
  })

  it('valida o formulário com mensagens em inglês', async () => {
    const { user } = renderApp('/lancamentos')
    await screen.findByRole('region', { name: 'Transactions this month' })
    await user.click(screen.getAllByRole('button', { name: 'New transaction' })[0]!)
    const dialog = await screen.findByRole('dialog', { name: 'New transaction' })
    await user.click(within(dialog).getByRole('button', { name: 'Save transaction' }))
    expect(await within(dialog).findByText('Enter the amount.')).toBeInTheDocument()
    expect(within(dialog).getByText('Choose a category.')).toBeInTheDocument()
  })
})

/* Renderiza um nó solto (sem o app) só para conferir o texto. */
function renderToContainer(node: ReactNode) {
  return render(<p>{node}</p>)
}
