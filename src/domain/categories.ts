import type { Category } from './types'

/**
 * Categorias fixas do app. As de despesa ocupam as 8 posições da paleta categórica,
 * na ordem validada para daltonismo (cores vizinhas na régua sempre distinguíveis).
 * Por isso a régua do mês mantém esta ordem em vez de ordenar por valor.
 */
export const CATEGORIES: Category[] = [
  { id: 'moradia', name: 'Moradia', kind: 'expense', slot: 1 },
  { id: 'mercado', name: 'Mercado', kind: 'expense', slot: 2 },
  { id: 'transporte', name: 'Transporte', kind: 'expense', slot: 3 },
  { id: 'saude', name: 'Saúde', kind: 'expense', slot: 4 },
  { id: 'lazer', name: 'Lazer', kind: 'expense', slot: 5 },
  { id: 'restaurantes', name: 'Restaurantes', kind: 'expense', slot: 6 },
  { id: 'assinaturas', name: 'Assinaturas', kind: 'expense', slot: 7 },
  { id: 'educacao', name: 'Educação', kind: 'expense', slot: 8 },
  { id: 'salario', name: 'Salário', kind: 'income', slot: 0 },
  { id: 'freelas', name: 'Freelas', kind: 'income', slot: 0 },
  { id: 'rendimentos', name: 'Rendimentos', kind: 'income', slot: 0 },
]
