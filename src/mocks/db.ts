import { todayISO } from '../domain/dates'
import type { Database } from './database'
import { createSeed } from './seed'
import { getLang } from '../i18n'

export type { Database }

// Cada idioma guarda os seus dados de exemplo (descrições e categorias já traduzidas).
const storageKey = () => (getLang() === 'pt' ? 'caderneta:dados:v1' : `caderneta:dados:v1:${getLang()}`)

let db: Database | null = null

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

function load(): Database {
  const raw = storage()?.getItem(storageKey())
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Database
      if (parsed.version === 1) return parsed
    } catch {
      // Dado corrompido: ignora e recria os dados de exemplo.
    }
  }
  return createSeed(todayISO())
}

/** "Banco" da API simulada. Tudo fica no navegador; nada sai da máquina. */
export function getDb(): Database {
  db ??= load()
  return db
}

export function persist(): void {
  if (db) storage()?.setItem(storageKey(), JSON.stringify(db))
}

export function nextId(prefix: string): string {
  const current = getDb()
  current.seq += 1
  return `${prefix}-${current.seq.toString(36).padStart(4, '0')}`
}

/** Volta para os dados de exemplo (botão "Restaurar dados de exemplo"). */
export function resetDb(): Database {
  db = createSeed(todayISO())
  persist()
  return db
}

/** Usado pelos testes para começar de um estado conhecido. */
export function setDb(next: Partial<Database>): void {
  db = { version: 1, seededOn: todayISO(), seq: 1000, categories: [], transactions: [], goals: [], ...next }
}
