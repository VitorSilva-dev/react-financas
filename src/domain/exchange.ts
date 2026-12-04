import type { Cents } from './types'

/**
 * Cotação do dólar em reais (quantos R$ vale US$ 1).
 *
 * O real é a moeda base da Caderneta: todo valor é guardado em centavos de real.
 * A cotação serve para (1) converter lançamentos feitos em dólar e (2) exibir os valores
 * em dólar na versão em inglês. Ela é carregada uma vez ao abrir o app.
 */
export interface ExchangeRate {
  /** R$ por US$ 1, ex.: 5.68 */
  value: number
  /** Data/hora da cotação no formato ISO, quando conhecida */
  date: string | null
  /** live = buscada agora; saved = última buscada (sem conexão); fallback = valor de referência */
  source: 'live' | 'saved' | 'fallback'
}

/** Cotação de referência, usada só quando nunca foi possível buscar uma cotação real. */
export const FALLBACK_RATE = 5.5
/** Cotação fixa dos testes, para os valores convertidos serem previsíveis. */
const TEST_RATE = 5

export const RATE_API_URL = 'https://economia.awesomeapi.com.br/json/last/USD-BRL'
const STORAGE_KEY = 'caderneta:cotacao'

let current: ExchangeRate =
  import.meta.env.MODE === 'test'
    ? { value: TEST_RATE, date: null, source: 'fallback' }
    : { value: FALLBACK_RATE, date: null, source: 'fallback' }

export function getRate(): ExchangeRate {
  return current
}

/** Troca a cotação em memória (usado ao carregar e nos testes). */
export function setRate(rate: ExchangeRate): void {
  current = rate
}

/** US$ → R$ (em centavos), arredondando para o centavo mais próximo. */
export function usdToBrl(usdCents: Cents, rate = current.value): Cents {
  return Math.round(usdCents * rate)
}

/** R$ → US$ (em centavos), arredondando para o centavo mais próximo. */
export function brlToUsd(brlCents: Cents, rate = current.value): Cents {
  return rate > 0 ? Math.round(brlCents / rate) : 0
}

function readSaved(): ExchangeRate | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as ExchangeRate | null
    return saved && saved.value > 0 ? { ...saved, source: 'saved' } : null
  } catch {
    return null
  }
}

/**
 * Busca a cotação do dia (AwesomeAPI, aceita chamadas do navegador). Sem resposta em poucos
 * segundos, usa a última cotação salva e, por fim, a de referência. Nunca lança erro.
 */
export async function loadRate(fetcher: typeof fetch = fetch, timeoutMs = 4000): Promise<ExchangeRate> {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    const response = await fetcher(RATE_API_URL, { signal: controller.signal })
    clearTimeout(timer)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const body = (await response.json()) as { USDBRL?: { bid?: string; timestamp?: string } }
    const value = Number(body.USDBRL?.bid)
    if (!(value > 0)) throw new Error('cotação inválida')
    const seconds = Number(body.USDBRL?.timestamp)
    const rate: ExchangeRate = {
      value,
      date: Number.isFinite(seconds) ? new Date(seconds * 1000).toISOString() : new Date().toISOString(),
      source: 'live',
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rate))
    } catch {
      // Sem storage: a cotação vale só nesta visita.
    }
    current = rate
  } catch {
    current = readSaved() ?? { value: FALLBACK_RATE, date: null, source: 'fallback' }
  }
  return current
}
