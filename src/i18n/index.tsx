import { Fragment, type ReactNode } from 'react'
import { en } from './en'
import { pt, type Messages } from './pt'

export type Lang = 'pt' | 'en'
export type { Messages }

const STORAGE_KEY = 'caderneta:idioma'
const DICTIONARIES: Record<Lang, Messages> = { pt, en }

/**
 * Idioma da sessão: `?lang=pt|en` no endereço > escolha salva > idioma do navegador.
 * Nos testes começa em português (os testes de inglês chamam `setLang('en')`).
 * Trocar o idioma recarrega a página, então os textos são lidos na renderização.
 */
function detect(): Lang {
  if (import.meta.env.MODE === 'test') return 'pt'
  try {
    const asked = new URLSearchParams(window.location.search).get('lang')
    if (asked === 'pt' || asked === 'en') {
      localStorage.setItem(STORAGE_KEY, asked)
      return asked
    }
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'pt' || saved === 'en') return saved
  } catch {
    // Sem storage (modo privado): segue para o idioma do navegador.
  }
  const browser = (navigator.languages?.[0] ?? navigator.language ?? '').toLowerCase()
  return browser.startsWith('pt') ? 'pt' : 'en'
}

let current: Lang = detect()

export function getLang(): Lang {
  return current
}

/** Troca o idioma em memória (usado pelos testes; no app, use `languageUrl` e recarregue). */
export function setLang(lang: Lang): void {
  current = lang
}

/** Locale do Intl para números e datas. */
export function getLocale(): string {
  return current === 'en' ? 'en-US' : 'pt-BR'
}

/** Moeda exibida: real em português, dólar em inglês (os valores de exemplo não são convertidos). */
export function getCurrency(): 'BRL' | 'USD' {
  return current === 'en' ? 'USD' : 'BRL'
}

/** Textos do idioma atual. */
export function t(): Messages {
  return DICTIONARIES[current]
}

/** Mesmo endereço com outro idioma (o parâmetro `lang` grava a escolha ao abrir). */
export function languageUrl(lang: Lang, location: Location = window.location): string {
  const url = new URL(location.href)
  url.searchParams.set('lang', lang)
  return `${url.pathname}${url.search}${url.hash}`
}

/**
 * Monta uma frase com partes em destaque: `renderTemplate('Sobraram {amount}.', { amount: <b>R$ 10</b> })`.
 * A ordem das partes vem do texto de cada idioma, não do código.
 */
export function renderTemplate(template: string, parts: Record<string, ReactNode>): ReactNode {
  return template.split(/(\{\w+\})/).map((piece, i) => {
    const key = /^\{(\w+)\}$/.exec(piece)?.[1]
    return <Fragment key={i}>{key && key in parts ? parts[key] : piece}</Fragment>
  })
}
