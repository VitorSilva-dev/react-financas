import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API_ROOT } from '../../api/config'
import { server } from '../../test/server'
import { freezeToday, renderApp, seedApi } from '../../test/utils'

beforeEach(() => {
  freezeToday()
  seedApi()
})
afterEach(() => vi.useRealTimers())

describe('Painel', () => {
  it('resume o mês numa frase com entradas, saídas e sobra', async () => {
    renderApp('/')
    const hero = await screen.findByRole('region', { name: 'Resumo do mês' })
    // 2.500 + 320,50 + 60 = 2.880,50
    expect(await within(hero).findByText(/Até agora, em dezembro/)).toHaveTextContent(
      'Até agora, em dezembro, entraram R$ 8.000,00 e saíram R$ 2.880,50.',
    )
    expect(within(hero).getByText(/Sobraram/)).toHaveTextContent('Sobraram R$ 5.119,50.')
  })

  it('mostra cada categoria da régua como link para os lançamentos filtrados', async () => {
    renderApp('/')
    const moradia = await screen.findByRole('link', { name: /Moradia: R\$ 2\.500,00, 31% da renda/ })
    expect(moradia).toHaveAttribute('href', '/lancamentos?mes=2026-12&tipo=saidas&categoria=moradia')
    expect(screen.getByRole('table', { name: 'Gastos por categoria' })).toBeInTheDocument()
  })

  it('troca de mês pelo seletor e mantém o mês na URL', async () => {
    const { user, router } = renderApp('/')
    await screen.findByText('R$ 8.000,00')
    await user.click(screen.getByRole('button', { name: /Mês anterior: novembro de 2026/ }))
    expect(await screen.findByText(/Em novembro entraram/)).toBeInTheDocument()
    expect(router.state.location.search).toBe('?mes=2026-11')
    // Novembro só tem gasto, então a frase avisa que faltou dinheiro.
    expect(screen.getByText(/Faltaram/)).toBeInTheDocument()
  })

  it('convida a lançar quando o mês está vazio', async () => {
    renderApp('/?mes=2026-08')
    expect(await screen.findByText('Nada lançado em agosto de 2026')).toBeInTheDocument()
  })

  it('mostra o erro e tenta de novo quando o servidor falha', async () => {
    server.use(
      http.get(`${API_ROOT}/summary`, () => HttpResponse.json({ message: 'Servidor fora do ar.' }, { status: 503 }), {
        once: true,
      }),
    )
    const { user } = renderApp('/')
    const alert = await screen.findByRole('alert', { name: '' })
    expect(within(alert).getByText('Servidor fora do ar.')).toBeInTheDocument()
    await user.click(within(alert).getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText(/Sobraram/)).toHaveTextContent('Sobraram R$ 5.119,50.')
  })
})
