import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import styles from './RouteViews.module.css'

export function NotFound() {
  return (
    <div className={styles.box}>
      <p>Esse endereço não existe na Caderneta.</p>
      <Link to="/" className="btn btn-primary">
        Ir para o painel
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
      <h1>A tela travou</h1>
      <p>Um erro inesperado impediu a página de abrir. Recarregue para tentar de novo.</p>
      {detail && <code>{detail}</code>}
      <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
        Recarregar
      </button>
    </main>
  )
}
