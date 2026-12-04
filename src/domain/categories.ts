import { getLang, type Lang } from '../i18n'
import type { Category } from './types'

const NAMES: Record<string, Record<Lang, string>> = {
  moradia: { pt: 'Moradia', en: 'Housing' },
  mercado: { pt: 'Mercado', en: 'Groceries' },
  transporte: { pt: 'Transporte', en: 'Transport' },
  saude: { pt: 'Saúde', en: 'Health' },
  lazer: { pt: 'Lazer', en: 'Leisure' },
  restaurantes: { pt: 'Restaurantes', en: 'Eating out' },
  assinaturas: { pt: 'Assinaturas', en: 'Subscriptions' },
  educacao: { pt: 'Educação', en: 'Education' },
  salario: { pt: 'Salário', en: 'Salary' },
  freelas: { pt: 'Freelas', en: 'Freelance' },
  rendimentos: { pt: 'Rendimentos', en: 'Interest' },
}

/**
 * Categorias fixas do app. As de despesa ocupam as 8 posições da paleta categórica,
 * na ordem validada para daltonismo (cores vizinhas na régua sempre distinguíveis).
 * Por isso a régua do mês mantém esta ordem em vez de ordenar por valor.
 */
const BASE: Omit<Category, 'name'>[] = [
  { id: 'moradia', kind: 'expense', slot: 1 },
  { id: 'mercado', kind: 'expense', slot: 2 },
  { id: 'transporte', kind: 'expense', slot: 3 },
  { id: 'saude', kind: 'expense', slot: 4 },
  { id: 'lazer', kind: 'expense', slot: 5 },
  { id: 'restaurantes', kind: 'expense', slot: 6 },
  { id: 'assinaturas', kind: 'expense', slot: 7 },
  { id: 'educacao', kind: 'expense', slot: 8 },
  { id: 'salario', kind: 'income', slot: 0 },
  { id: 'freelas', kind: 'income', slot: 0 },
  { id: 'rendimentos', kind: 'income', slot: 0 },
]

/** Categorias com o nome no idioma pedido (padrão: o idioma atual). */
export function categoriesFor(lang: Lang = getLang()): Category[] {
  return BASE.map((c) => ({ ...c, name: NAMES[c.id]?.[lang] ?? c.id }))
}

/** Categorias em português (usadas como referência nos testes). */
export const CATEGORIES: Category[] = categoriesFor('pt')
