import type { ReactNode } from 'react'
import { errorMessage } from '../api/client'
import { Icon } from './Icon'
import styles from './StateViews.module.css'
import { t } from '../i18n'

interface ErrorStateProps {
  title?: string
  error: unknown
  onRetry: () => void
  compact?: boolean
}

export function ErrorState({ title = t().common.loadError, error, onRetry, compact }: ErrorStateProps) {
  return (
    <div className={styles.error} data-compact={compact || undefined} role="alert">
      <Icon name="alert" size={22} className={styles.errorIcon} />
      <div className={styles.text}>
        <p className={styles.title}>{title}</p>
        <p className={styles.detail}>{errorMessage(error)}</p>
      </div>
      <button type="button" className="btn btn-quiet" onClick={onRetry}>
        <Icon name="refresh" size={18} />
        {t().common.retry}
      </button>
    </div>
  )
}

interface EmptyStateProps {
  title: string
  children?: ReactNode
  action?: ReactNode
}

export function EmptyState({ title, children, action }: EmptyStateProps) {
  return (
    <div className={styles.empty}>
      <p className={styles.title}>{title}</p>
      {children && <p className={styles.detail}>{children}</p>}
      {action}
    </div>
  )
}

/** Bloco cinza no formato do conteúdo que está carregando. */
export function Skeleton({ height = '1rem', width = '100%', radius }: { height?: string; width?: string; radius?: string }) {
  return <span className={styles.skeleton} style={{ height, width, borderRadius: radius }} aria-hidden="true" />
}

/** Texto para leitor de tela enquanto o conteúdo carrega. */
export function LoadingLabel({ children = t().common.loading }: { children?: string }) {
  return (
    <output className="visually-hidden">{children}</output>
  )
}
