import { createContext, useContext } from 'react'

export interface ToastInput {
  message: string
  tone?: 'neutral' | 'error'
  action?: { label: string; onClick: () => void }
}

export const ToastContext = createContext<((toast: ToastInput) => void) | null>(null)

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast precisa estar dentro de <ToastProvider>')
  return ctx
}
