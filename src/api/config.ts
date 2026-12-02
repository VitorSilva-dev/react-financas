/**
 * Raiz da API. Fica sob o `base` do Vite (ex.: /react-financas/api) para que o
 * Service Worker do MSW, registrado nesse mesmo escopo no GitHub Pages, intercepte as chamadas.
 * A URL é absoluta para funcionar igual no navegador e nos testes (Node não aceita fetch relativo).
 */
export const API_ROOT = new URL(`${import.meta.env.BASE_URL}api`, globalThis.location?.origin ?? 'http://localhost')
  .href
