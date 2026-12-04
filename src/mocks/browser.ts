import { setupWorker } from 'msw/browser'
import { captureSimulationParams, handlers } from './handlers'

/**
 * Liga a API simulada no navegador. Roda também no build de produção, porque a demo
 * do GitHub Pages não tem backend: o Service Worker responde às chamadas para /api.
 */
export async function startMockApi(): Promise<void> {
  // O Service Worker só controla páginas dentro de /react-financas/ (com a barra). O link do
  // Painel gera /react-financas, então, ao abrir ou recarregar nesse endereço, acrescentamos a barra.
  const base = import.meta.env.BASE_URL
  if (base !== '/' && window.location.pathname === base.slice(0, -1)) {
    window.history.replaceState(null, '', `${base}${window.location.search}${window.location.hash}`)
  }
  captureSimulationParams(window.location.search)
  const worker = setupWorker(...handlers)
  await worker.start({
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
    // Requisições fora da API simulada (ex.: a cotação do dólar na AwesomeAPI) seguem para a internet.
    onUnhandledFrame: 'bypass',
    quiet: import.meta.env.PROD,
  })
}
