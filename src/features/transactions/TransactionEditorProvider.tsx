import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { useDeleteTransaction, useSaveTransaction } from '../../api/queries'
import { Dialog } from '../../components/Dialog'
import { errorMessage } from '../../api/client'
import { useToast } from '../../components/toastContext'
import { currentMonth, todayISO } from '../../domain/dates'
import type { Transaction } from '../../domain/types'
import { useMonth } from '../../hooks/useMonth'
import { TransactionEditorContext, type TransactionEditor } from './editorContext'
import { TransactionForm } from './TransactionForm'
import { t } from '../../i18n'

type EditorState = { mode: 'new' } | { mode: 'edit'; transaction: Transaction } | null

/**
 * Centraliza criar, editar e excluir lançamentos para que qualquer tela
 * (painel, lista, botão do cabeçalho) use o mesmo diálogo e os mesmos avisos.
 */
export function TransactionEditorProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<EditorState>(null)
  const [month] = useMonth()
  const toast = useToast()
  // mutateAsync é estável e, ao contrário dos callbacks de mutate(), avisa sobre
  // cada chamada mesmo quando a pessoa exclui vários lançamentos em sequência.
  const { mutateAsync: deleteTransaction } = useDeleteTransaction()
  const { mutateAsync: restoreTransaction } = useSaveTransaction()

  const close = useCallback(() => setState(null), [])

  const restore = useCallback(
    (transaction: Transaction) => {
      const { id: _id, ...input } = transaction
      restoreTransaction({ input }).then(
        () => toast({ message: t().editor.restored }),
        (error: unknown) => toast({ message: errorMessage(error), tone: 'error' }),
      )
    },
    [restoreTransaction, toast],
  )

  const remove = useCallback(
    (transaction: Transaction) => {
      deleteTransaction(transaction).then(
        () =>
          toast({
            message: t().editor.deleted(transaction.description),
            action: { label: t().editor.undo, onClick: () => restore(transaction) },
          }),
        (error: unknown) => toast({ message: t().editor.deleteFailed(errorMessage(error)), tone: 'error' }),
      )
    },
    [deleteTransaction, restore, toast],
  )

  const editor = useMemo<TransactionEditor>(
    () => ({
      openNew: () => setState({ mode: 'new' }),
      openEdit: (transaction) => setState({ mode: 'edit', transaction }),
      remove,
    }),
    [remove],
  )

  const editing = state?.mode === 'edit' ? state.transaction : undefined
  const defaultDate = month === currentMonth() ? todayISO() : `${month}-01`

  return (
    <TransactionEditorContext.Provider value={editor}>
      {children}
      <Dialog open={state !== null} title={editing ? t().editor.editTitle : t().editor.newTitle} onClose={close}>
        {state && (
          <TransactionForm
            key={editing?.id ?? 'new'}
            transaction={editing}
            defaultDate={defaultDate}
            onCancel={close}
            onSaved={() => {
              close()
              toast({ message: editing ? t().editor.changesSaved : t().editor.saved })
            }}
          />
        )}
      </Dialog>
    </TransactionEditorContext.Provider>
  )
}
