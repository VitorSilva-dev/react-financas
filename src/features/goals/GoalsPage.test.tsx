import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { freezeToday, renderApp, seedApi } from '../../test/utils'

beforeEach(() => {
  freezeToday()
  seedApi()
})
afterEach(() => vi.useRealTimers())

describe('Metas', () => {
  it('mostra progresso e quanto guardar por mês até o prazo', async () => {
    renderApp('/metas')
    const goal = await screen.findByRole('listitem', { name: 'Viagem' })
    expect(within(goal).getByText('R$ 1.500,00', { selector: '.saved' })).toBeInTheDocument()
    expect(within(goal).getByRole('progressbar', { name: 'Progresso de Viagem' })).toHaveAttribute('value', '25')
    // Faltam R$ 4.500 em 6 meses (dez a mai) → R$ 750 por mês
    expect(within(goal).getByText('Guarde R$ 750,00 por mês até mai de 2027.')).toBeInTheDocument()
  })

  it('guarda dinheiro numa meta e atualiza o progresso', async () => {
    const { user } = renderApp('/metas')
    const goal = await screen.findByRole('listitem', { name: 'Viagem' })
    await user.click(within(goal).getByRole('button', { name: 'Guardar dinheiro' }))
    const dialog = screen.getByRole('dialog', { name: 'Guardar dinheiro' })
    await user.type(within(dialog).getByLabelText('Valor (R$)'), '4.500')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('Guardado. Meta “Viagem” alcançada!')).toBeInTheDocument()
    const updated = screen.getByRole('listitem', { name: /^Viagem/ })
    expect(within(updated).getByText('Concluída')).toBeInTheDocument()
    expect(within(updated).getByText('Meta alcançada.')).toBeInTheDocument()
  })

  it('cria uma meta nova validando os campos', async () => {
    const { user } = renderApp('/metas')
    await screen.findByRole('listitem', { name: 'Viagem' })
    await user.click(screen.getByRole('button', { name: 'Nova meta' }))
    const dialog = screen.getByRole('dialog', { name: 'Nova meta' })
    await user.click(within(dialog).getByRole('button', { name: 'Criar meta' }))
    expect(await within(dialog).findByText('Dê um nome à meta.')).toBeInTheDocument()
    expect(within(dialog).getByText('Informe quanto quer juntar.')).toBeInTheDocument()

    await user.type(within(dialog).getByLabelText('Nome da meta'), 'Bicicleta')
    await user.type(within(dialog).getByLabelText('Quanto quer juntar (R$)'), '2.400')
    await user.click(within(dialog).getByRole('button', { name: 'Criar meta' }))

    expect(await screen.findByText('Meta “Bicicleta” criada.')).toBeInTheDocument()
    expect(await screen.findByRole('listitem', { name: 'Bicicleta' })).toBeInTheDocument()
  })

  it('pede confirmação antes de excluir', async () => {
    const { user } = renderApp('/metas')
    const goal = await screen.findByRole('listitem', { name: 'Viagem' })
    await user.click(within(goal).getByRole('button', { name: 'Excluir a meta Viagem' }))
    const dialog = screen.getByRole('dialog', { name: 'Excluir meta?' })
    await user.click(within(dialog).getByRole('button', { name: 'Excluir meta' }))
    expect(await screen.findByText('Nenhuma meta ainda')).toBeInTheDocument()
  })
})
