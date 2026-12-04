import '@fontsource-variable/bricolage-grotesque/standard.css'
import '@fontsource-variable/instrument-sans/index.css'
import './styles/tokens.css'
import './styles/global.css'

import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { createQueryClient } from './app/queryClient'
import { routes } from './app/routes'
import { ToastProvider } from './components/Toast'
import { startMockApi } from './mocks/browser'
import { loadRate } from './domain/exchange'
import { getLang, t } from './i18n'

document.documentElement.lang = getLang() === 'en' ? 'en' : 'pt-BR'

const router = createBrowserRouter(routes, {
  basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/',
})

// Com basename, o link do Painel vira "/react-financas" (sem barra), que fica fora do escopo do
// Service Worker e dá 404 em alguns servidores ao recarregar. Mantém sempre "/react-financas/".
router.subscribe(() => {
  const base = import.meta.env.BASE_URL
  if (base !== '/' && window.location.pathname === base.slice(0, -1)) {
    window.history.replaceState(window.history.state, '', `${base}${window.location.search}${window.location.hash}`)
  }
})
const queryClient = createQueryClient()
const root = createRoot(document.getElementById('root')!)

// A cotação do dólar é buscada junto com a API simulada; se falhar, loadRate usa a última salva.
Promise.all([
  startMockApi().catch((error: unknown) => {
    // Sem Service Worker (ex.: navegação privada em alguns navegadores) o app abre
    // e as telas mostram o estado de erro com a opção de tentar de novo.
    console.error(t().app.mockApiError, error)
  }),
  loadRate(),
]).finally(() => {
    root.render(
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <RouterProvider router={router} />
          </ToastProvider>
        </QueryClientProvider>
      </StrictMode>,
    )
  })
