import { API_ROOT } from './config'

/** Erro de API com status e erros por campo (respostas 422). */
export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: Record<string, string>

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

type Query = Record<string, string | undefined>

export async function request<T>(path: string, init: RequestInit & { query?: Query } = {}): Promise<T> {
  const { query, ...rest } = init
  const url = new URL(`${API_ROOT}${path}`)
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value) url.searchParams.set(key, value)
  }

  let response: Response
  try {
    response = await fetch(url, {
      ...rest,
      headers: { 'Content-Type': 'application/json', ...rest.headers },
    })
  } catch {
    throw new ApiError(0, 'Sem conexão. Confira a internet e tente de novo.')
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      message?: string
      fieldErrors?: Record<string, string>
    }
    throw new ApiError(response.status, body.message ?? `Erro ${response.status} ao falar com o servidor.`, body.fieldErrors)
  }
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export const json = (body: unknown) => JSON.stringify(body)

/** Mensagem para a pessoa a partir de qualquer erro. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return 'Algo deu errado ao carregar os dados.'
}
