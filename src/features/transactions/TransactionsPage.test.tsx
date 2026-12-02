import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API_ROOT } from '../../api/config'
import { getDb } from '../../mocks/db'
import { server } from '../../test/server'
import { freezeToday, renderApp, seedApi } from '../../test/utils'

beforeEach(() => {
  freezeToday()
  seedApi()
})
afterEach(() => vi.useRealTimers())

const list = () => screen.findByRole('region', { name: 'Lançamentos do mês' })

describe('Lançamentos', () => {
  it('lista o mês agrupado por dia, do mais recente para o mais antigo', async () => {
    renderApp('/lancamentos')
    const region = await list()
    const days = within(region).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(days).toEqual([
      'segunda-feira, 14 de dezembro',
      'sábado, 12 de dezembro',
      'quinta-feira, 10 de dezembro',
      'sábado, 5 de dezembro',
    ])
    expect(screen.getByText('4')).toBeInTheDocument()
  })

  it('filtra por tipo e categoria a partir da URL', async () => {
    renderApp('/lancamentos?tipo=saidas&categoria=mercado')
    const region = await list()
    expect(within(region).getByText('Feira de sábado')).toBeInTheDocument()
    expect(within(region).queryByText('Aluguel')).not.toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Saídas' })).toBeChecked()
    expect(screen.getByRole('combobox', { name: 'Categoria' })).toHaveValue('mercado')
  })

  it('busca sem acento depois que a pessoa para de digitar e oferece limpar os filtros', async () => {
    const { user, router } = renderApp('/lancamentos')
    await list()
    await user.type(screen.getByRole('searchbox', { name: 'Buscar' }), 'estreia')
    await waitFor(() => expect(router.state.location.search).toBe('?busca=estreia'))
    const region = await list()
    await waitFor(() => expect(within(region).queryByText('Aluguel')).not.toBeInTheDocument())
    expect(within(region).getByText('Cinema')).toBeInTheDocument()

    await user.clear(screen.getByRole('searchbox', { name: 'Buscar' }))
    await user.type(screen.getByRole('searchbox', { name: 'Buscar' }), 'nada disso')
    expect(await screen.findByText('Nenhum lançamento com esses filtros')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    expect(await screen.findByText('Aluguel')).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'Buscar' })).toHaveValue('')
  })

  it('valida o formulário e salva um lançamento novo', async () => {
    const { user } = renderApp('/lancamentos')
    await list()
    await user.click(screen.getByRole('button', { name: 'Novo lançamento' }))
    const dialog = screen.getByRole('dialog', { name: 'Novo lançamento' })

    await user.click(within(dialog).getByRole('button', { name: 'Salvar lançamento' }))
    expect(await within(dialog).findByText('Descreva o lançamento com pelo menos 2 letras.')).toBeInTheDocument()
    expect(within(dialog).getByText('Informe o valor.')).toBeInTheDocument()
    expect(within(dialog).getByText('Escolha uma categoria.')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Descrição')).toHaveFocus()

    await user.type(within(dialog).getByLabelText('Descrição'), 'Padaria')
    await user.type(within(dialog).getByLabelText('Valor (R$)'), '18,90')
    await user.selectOptions(within(dialog).getByLabelText('Categoria'), 'Mercado')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar lançamento' }))

    expect(await screen.findByText('Lançamento salvo.')).toBeInTheDocument()
    expect(await screen.findByText('Padaria')).toBeInTheDocument()
    expect(getDb().transactions.find((t) => t.description === 'Padaria')).toMatchObject({
      amount: 1890,
      date: '2026-12-15',
      kind: 'expense',
      categoryId: 'mercado',
    })
  })

  it('troca a lista de categorias quando o tipo muda', async () => {
    const { user } = renderApp('/lancamentos')
    await list()
    await user.click(screen.getByRole('button', { name: 'Novo lançamento' }))
    const dialog = screen.getByRole('dialog', { name: 'Novo lançamento' })
    const select = within(dialog).getByLabelText('Categoria')
    expect(within(select).queryByRole('option', { name: 'Salário' })).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('radio', { name: 'Entrada' }))
    expect(within(select).getByRole('option', { name: 'Salário' })).toBeInTheDocument()
    expect(within(select).queryByRole('option', { name: 'Mercado' })).not.toBeInTheDocument()
  })

  it('edita um lançamento existente com os dados preenchidos', async () => {
    const { user } = renderApp('/lancamentos')
    await list()
    await user.click(screen.getByRole('button', { name: 'Editar Cinema' }))
    const dialog = screen.getByRole('dialog', { name: 'Editar lançamento' })
    const amount = within(dialog).getByLabelText('Valor (R$)')
    expect(amount).toHaveValue('60,00')
    await user.clear(amount)
    await user.type(amount, '75')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    expect(await screen.findByText('Alterações salvas.')).toBeInTheDocument()
    expect(getDb().transactions.find((t) => t.id === 't-4')?.amount).toBe(7500)
  })

  it('exclui na hora (otimista) e permite desfazer', async () => {
    const { user } = renderApp('/lancamentos')
    const region = await list()
    await user.click(within(region).getByRole('button', { name: 'Excluir Aluguel' }))
    expect(within(region).queryByText('Aluguel')).not.toBeInTheDocument()

    expect(await screen.findByText('“Aluguel” excluído.')).toBeInTheDocument()
    expect(getDb().transactions.some((t) => t.description === 'Aluguel')).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(await screen.findByText('Lançamento restaurado.')).toBeInTheDocument()
    expect(await screen.findByText('Aluguel')).toBeInTheDocument()
  })

  it('devolve o lançamento à lista se a exclusão falhar', async () => {
    server.use(
      http.delete(`${API_ROOT}/transactions/:id`, () =>
        HttpResponse.json({ message: 'Sem conexão com o banco.' }, { status: 500 }),
      ),
    )
    const { user } = renderApp('/lancamentos')
    const region = await list()
    await user.click(within(region).getByRole('button', { name: 'Excluir Aluguel' }))
    expect(await screen.findByText('Não foi possível excluir. Sem conexão com o banco.')).toBeInTheDocument()
    expect(await within(await list()).findByText('Aluguel')).toBeInTheDocument()
  })
})
