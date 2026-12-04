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
import { getCurrency, getLocale, t, type Messages } from '../i18n'
import { getRate } from '../domain/exchange'
import { formatRate } from '../domain/money'

export interface RouteHandle {
  /** Chave do título em `t().app.pages` */
  page: keyof Messages['app']['pages']
  /** A página depende do mês selecionado (mostra o seletor de mês). */
  monthly?: boolean
}

const NAV: { to: string; page: keyof Messages['app']['pages']; icon: IconName; monthly: boolean }[] = [
  { to: '/', page: 'dashboard', icon: 'panel', monthly: true },
  { to: '/lancamentos', page: 'transactions', icon: 'list', monthly: true },
  { to: '/metas', page: 'goals', icon: 'target', monthly: false },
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
  const text = t().app
  const title = handle ? text.pages[handle.page] : text.brand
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
        {text.skip}
      </a>

      <header className={styles.topbar}>
        <Brand />
        <div className={styles.topbarTools}>
          <LanguageLink />
          <ThemeButton />
          <button type="button" className="icon-btn" onClick={() => setResetOpen(true)} aria-label={text.resetData}>
            <Icon name="refresh" />
          </button>
        </div>
      </header>

      <aside className={styles.rail}>
        <Brand />
        <nav aria-label={text.navLabel} className={styles.nav}>
          <ul>
            {NAV.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={`${item.to}${item.monthly ? monthSearch : ''}`}
                  end={item.to === '/'}
                  className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
                >
                  <Icon name={item.icon} />
                  <span>{text.pages[item.page]}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.railFooter}>
          <ThemeButton withLabel />
          <LanguageLink withLabel />
          <button type="button" className={styles.railButton} onClick={() => setResetOpen(true)}>
            <Icon name="refresh" size={18} />
            {text.resetData}
          </button>
          <p className={styles.note}>{text.dataNote}</p>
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
                <span>{t().common.newTransaction}</span>
              </button>
            </div>
          )}
        </div>
        <RateNote />
        <Outlet />
      </main>

      <ResetDialog open={resetOpen} onClose={() => setResetOpen(false)} />
    </div>
  )
}

/** Na versão em inglês os valores aparecem em dólar: diz de onde veio a cotação usada. */
function RateNote() {
  if (getCurrency() !== 'USD') return null
  const rate = getRate()
  const text = t().app
  const when =
    rate.source === 'fallback' || !rate.date
      ? text.rateNoteFallback
      : ` (${new Intl.DateTimeFormat(getLocale(), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(rate.date))})`
  return <p className={styles.rateNote}>{text.rateNote(`R$${formatRate(rate.value)}`, when)}</p>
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
      {t().app.brand}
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
      aria-label={withLabel ? undefined : t().app.darkTheme}
    >
      <Icon name={dark ? 'moon' : 'sun'} size={withLabel ? 18 : 20} />
      {withLabel && t().app.darkTheme}
    </button>
  )
}

/** Link para a mesma página no outro idioma (recarrega o app; a escolha fica salva). */
function LanguageLink({ withLabel = false }: { withLabel?: boolean }) {
  const other = t().app.otherLanguage
  const { pathname, search, hash } = useLocation()
  const basename = import.meta.env.BASE_URL.replace(/\/$/, '')
  const params = new URLSearchParams(search)
  params.set('lang', other.code)
  const href = `${basename}${pathname}?${params}${hash}`
  return (
    <a
      href={href}
      hrefLang={other.code}
      lang={other.code === 'pt' ? 'pt-BR' : 'en'}
      className={withLabel ? styles.railButton : 'icon-btn'}
      aria-label={withLabel ? undefined : other.aria}
    >
      {withLabel ? (
        <>
          <Icon name="globe" size={18} />
          {other.label}
        </>
      ) : (
        <span className={styles.langCode}>{other.code.toUpperCase()}</span>
      )}
    </a>
  )
}

function ResetDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const reset = useResetData()
  const toast = useToast()
  return (
    <Dialog open={open} title={t().app.resetTitle} onClose={onClose} size="small">
      <div className={styles.resetBody}>
        <p>{t().app.resetBody}</p>
        <div className={styles.resetActions}>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            {t().common.cancel}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={reset.isPending}
            onClick={() =>
              reset.mutate(undefined, {
                onSuccess: () => {
                  onClose()
                  toast({ message: t().app.resetDone })
                },
                onError: (error) => toast({ message: errorMessage(error), tone: 'error' }),
              })
            }
          >
            {reset.isPending ? t().app.resetting : t().app.resetConfirm}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
