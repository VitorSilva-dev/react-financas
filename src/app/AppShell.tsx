import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useMatches } from 'react-router'
import { useResetData } from '../api/queries'
import { Dialog } from '../components/Dialog'
import { Icon, type IconName } from '../components/Icon'
import { MonthPicker } from '../components/MonthPicker'
import { errorMessage } from '../api/client'
import { useToast } from '../components/toastContext'
import { useTransactionEditor } from '../features/transactions/editorContext'
import { TransactionEditorProvider } from '../features/transactions/TransactionEditorProvider'
import { useMonth } from '../hooks/useMonth'
import { useTheme } from '../hooks/useTheme'
import { currentMonth } from '../domain/dates'
import styles from './AppShell.module.css'

export interface RouteHandle {
  title: string
  /** A página depende do mês selecionado (mostra o seletor de mês). */
  monthly?: boolean
}

const NAV: { to: string; label: string; icon: IconName; monthly: boolean }[] = [
  { to: '/', label: 'Painel', icon: 'panel', monthly: true },
  { to: '/lancamentos', label: 'Lançamentos', icon: 'list', monthly: true },
  { to: '/metas', label: 'Metas', icon: 'target', monthly: false },
]

export function AppShell() {
  return (
    <TransactionEditorProvider>
      <Shell />
    </TransactionEditorProvider>
  )
}

function Shell() {
  const matches = useMatches()
  const handle = matches.at(-1)?.handle as RouteHandle | undefined
  const title = handle?.title ?? 'Caderneta'
  const editor = useTransactionEditor()
  const [month] = useMonth()
  const [resetOpen, setResetOpen] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const { pathname } = useLocation()
  const lastPath = useRef(pathname)

  useEffect(() => {
    document.title = `${title} · Caderneta`
  }, [title])

  // Ao trocar de página, o foco vai para o título (leitor de tela anuncia a nova página).
  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    headingRef.current?.focus()
  }, [pathname])

  const monthSearch = month === currentMonth() ? '' : `?mes=${month}`

  return (
    <div className={styles.shell}>
      <a href="#conteudo" className={styles.skip}>
        Pular para o conteúdo
      </a>

      <header className={styles.topbar}>
        <Brand />
        <div className={styles.topbarTools}>
          <ThemeButton />
          <button type="button" className="icon-btn" onClick={() => setResetOpen(true)} aria-label="Restaurar dados de exemplo">
            <Icon name="refresh" />
          </button>
        </div>
      </header>

      <aside className={styles.rail}>
        <Brand />
        <nav aria-label="Principal" className={styles.nav}>
          <ul>
            {NAV.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={`${item.to}${item.monthly ? monthSearch : ''}`}
                  end={item.to === '/'}
                  className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
                >
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.railFooter}>
          <ThemeButton withLabel />
          <button type="button" className={styles.railButton} onClick={() => setResetOpen(true)}>
            <Icon name="refresh" size={18} />
            Restaurar dados de exemplo
          </button>
          <p className={styles.note}>Os dados ficam só neste navegador.</p>
        </div>
      </aside>

      <main id="conteudo" className={styles.main}>
        <div className={styles.header}>
          <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
            {title}
          </h1>
          {handle?.monthly && (
            <div className={styles.headerTools}>
              <MonthPicker />
              <button type="button" className={`btn btn-primary ${styles.newButton}`} onClick={editor.openNew}>
                <Icon name="plus" size={18} />
                <span>Novo lançamento</span>
              </button>
            </div>
          )}
        </div>
        <Outlet />
      </main>

      <ResetDialog open={resetOpen} onClose={() => setResetOpen(false)} />
    </div>
  )
}

function Brand() {
  return (
    <p className={styles.brand}>
      <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" className={styles.brandMark}>
        <rect width="32" height="32" rx="7" className={styles.brandBg} />
        <rect x="6" y="9" width="9" height="5" rx="1.5" fill="#f2d9ea" />
        <rect x="16.5" y="9" width="5" height="5" rx="1.5" fill="#e3a6cf" />
        <rect x="23" y="9" width="3" height="5" rx="1.5" fill="#c46fa8" />
        <rect x="6" y="18" width="20" height="2" rx="1" fill="#f2d9ea" opacity=".55" />
        <rect x="6" y="22.5" width="13" height="2" rx="1" fill="#f2d9ea" opacity=".55" />
      </svg>
      Caderneta
    </p>
  )
}

function ThemeButton({ withLabel = false }: { withLabel?: boolean }) {
  const [theme, toggle] = useTheme()
  const dark = theme === 'dark'
  return (
    <button
      type="button"
      className={withLabel ? styles.railButton : 'icon-btn'}
      onClick={toggle}
      aria-pressed={dark}
      aria-label={withLabel ? undefined : 'Tema escuro'}
    >
      <Icon name={dark ? 'moon' : 'sun'} size={withLabel ? 18 : 20} />
      {withLabel && 'Tema escuro'}
    </button>
  )
}

function ResetDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const reset = useResetData()
  const toast = useToast()
  return (
    <Dialog open={open} title="Restaurar dados de exemplo?" onClose={onClose} size="small">
      <div className={styles.resetBody}>
        <p>Os lançamentos e metas que você criou ou mudou serão substituídos pelos dados de exemplo.</p>
        <div className={styles.resetActions}>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={reset.isPending}
            onClick={() =>
              reset.mutate(undefined, {
                onSuccess: () => {
                  onClose()
                  toast({ message: 'Dados de exemplo restaurados.' })
                },
                onError: (error) => toast({ message: errorMessage(error), tone: 'error' }),
              })
            }
          >
            {reset.isPending ? 'Restaurando…' : 'Restaurar dados'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
