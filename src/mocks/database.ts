import type { Category, Goal, ISODate, Transaction } from '../domain/types'

export interface Database {
  version: 1
  seededOn: ISODate
  seq: number
  categories: Category[]
  transactions: Transaction[]
  goals: Goal[]
}
