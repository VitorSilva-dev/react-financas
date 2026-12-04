import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import styles from './RouteViews.module.css'
import { t } from '../i18n'

export function NotFound() {
  return (
    <div className={styles.box}>
      <p>{t().app.notFound}</p>
      <Link to="/" className="btn btn-primary">
        {t().app.goDashboard}
      </Link>
    </div>
  )
}

/** Último recurso: erro de renderização que nenhuma tela tratou. */
export function RouteError() {
  const error = useRouteError()
  const detail = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : null
  return (
    <main className={`${styles.box} ${styles.crash}`}>
      <h1>{t().app.crashTitle}</h1>
      <p>{t().app.crashBody}</p>
      {detail && <code>{detail}</code>}
      <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
        {t().app.reload}
      </button>
    </main>
  )
}
