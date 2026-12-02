import { createContext, useContext } from 'react'
import type { Transaction } from '../../domain/types'

export interface TransactionEditor {
  openNew: () => void
  openEdit: (transaction: Transaction) => void
  remove: (transaction: Transaction) => void
}

export const TransactionEditorContext = createContext<TransactionEditor | null>(null)

export function useTransactionEditor(): TransactionEditor {
  const ctx = useContext(TransactionEditorContext)
  if (!ctx) throw new Error('useTransactionEditor precisa estar dentro de <TransactionEditorProvider>')
  return ctx
}
