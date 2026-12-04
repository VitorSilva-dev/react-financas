/** Valores monetários são sempre inteiros em centavos para evitar erros de ponto flutuante. */
export type Cents = number

/** Data no formato ISO `AAAA-MM-DD`. */
export type ISODate = string

/** Mês no formato `AAAA-MM`. */
export type MonthKey = string

export type Kind = 'income' | 'expense'

/** Moedas aceitas. O real é a moeda base: `Transaction.amount` está sempre em centavos de real. */
export type Currency = 'BRL' | 'USD'

/** Lançamento feito em dólar: o valor original e a cotação usada na conversão para reais. */
export interface OriginalAmount {
  currency: 'USD'
  /** Centavos de dólar */
  amount: Cents
  /** R$ por US$ 1 usada na conversão */
  rate: number
}

export interface Category {
  id: string
  name: string
  kind: Kind
  /** Posição fixa na paleta categórica (1–8). A cor acompanha a categoria, nunca o ranking. */
  slot: number
}

export interface Transaction {
  id: string
  description: string
  amount: Cents
  kind: Kind
  categoryId: string
  date: ISODate
  notes?: string
  /** Presente quando o lançamento foi feito em dólar (`amount` já está convertido para reais). */
  original?: OriginalAmount
}

export type TransactionInput = Omit<Transaction, 'id'>

export interface Contribution {
  id: string
  date: ISODate
  amount: Cents
}

export interface Goal {
  id: string
  name: string
  target: Cents
  saved: Cents
  deadline: ISODate | null
  createdAt: ISODate
  contributions: Contribution[]
}

export interface GoalInput {
  name: string
  target: Cents
  deadline: ISODate | null
}

export type SortOrder = 'recentes' | 'antigos' | 'maiores' | 'menores'

export interface TransactionFilters {
  month: MonthKey
  kind?: Kind
  categoryId?: string
  q?: string
  sort?: SortOrder
}

export interface TransactionList {
  items: Transaction[]
  totals: { income: Cents; expense: Cents; count: number }
}

export interface MonthSummary {
  month: MonthKey
  income: Cents
  expense: Cents
  balance: Cents
  byCategory: { categoryId: string; total: Cents }[]
  series: { month: MonthKey; income: Cents; expense: Cents }[]
}
