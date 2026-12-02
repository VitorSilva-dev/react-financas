import { setupServer } from 'msw/node'
import { handlers } from '../mocks/handlers'

/** Os testes usam exatamente os mesmos handlers da demo no navegador. */
export const server = setupServer(...handlers)
