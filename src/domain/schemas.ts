import { z } from 'zod'
import { isISODate } from './dates'
import { parseBRL } from './money'

const MAX_AMOUNT = 100_000_000 // R$ 1 milhão, em centavos

/** Campo de valor digitado em reais ("1.234,56") que sai como centavos. */
const moneyField = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Informe ${label}.`)
    .transform((raw, ctx) => {
      const cents = parseBRL(raw)
      if (cents === null) {
        ctx.addIssue({ code: 'custom', message: 'Use só números, como 1.234,56.' })
        return z.NEVER
      }
      if (cents <= 0) {
        ctx.addIssue({ code: 'custom', message: 'O valor precisa ser maior que zero.' })
        return z.NEVER
      }
      if (cents > MAX_AMOUNT) {
        ctx.addIssue({ code: 'custom', message: 'O valor máximo é R$ 1.000.000,00.' })
        return z.NEVER
      }
      return cents
    })

const isoDate = z.string().refine(isISODate, 'Informe uma data válida.')

/* ---------- Lançamentos ---------- */

/** Formulário de lançamento: o que a pessoa digita (strings) → payload da API (centavos). */
export const transactionFormSchema = z.object({
  kind: z.enum(['income', 'expense']),
  description: z
    .string()
    .trim()
    .min(2, 'Descreva o lançamento com pelo menos 2 letras.')
    .max(60, 'Use no máximo 60 caracteres.'),
  amount: moneyField('o valor'),
  date: z.string().min(1, 'Informe a data.').pipe(isoDate),
  categoryId: z.string().min(1, 'Escolha uma categoria.'),
  notes: z
    .string()
    .trim()
    .max(200, 'Use no máximo 200 caracteres.')
    .transform((v) => (v === '' ? undefined : v)),
})

export type TransactionFormValues = z.input<typeof transactionFormSchema>
export type TransactionFormOutput = z.output<typeof transactionFormSchema>

/** Validação do lado do "servidor" (MSW): recebe centavos. */
export const transactionPayloadSchema = z.object({
  kind: z.enum(['income', 'expense']),
  description: z.string().trim().min(2).max(60),
  amount: z.number().int().positive().max(MAX_AMOUNT),
  date: isoDate,
  categoryId: z.string().min(1),
  notes: z.string().max(200).optional(),
})

/* ---------- Metas ---------- */

export const goalFormSchema = z.object({
  name: z.string().trim().min(2, 'Dê um nome à meta.').max(40, 'Use no máximo 40 caracteres.'),
  target: moneyField('quanto quer juntar'),
  deadline: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .refine((v) => v === null || isISODate(v), 'Informe uma data válida.'),
})

export type GoalFormValues = z.input<typeof goalFormSchema>
export type GoalFormOutput = z.output<typeof goalFormSchema>

export const goalPayloadSchema = z.object({
  name: z.string().trim().min(2).max(40),
  target: z.number().int().positive().max(MAX_AMOUNT),
  deadline: isoDate.nullable(),
})

export const contributionFormSchema = z.object({
  amount: moneyField('quanto vai guardar'),
})

export type ContributionFormValues = z.input<typeof contributionFormSchema>
export type ContributionFormOutput = z.output<typeof contributionFormSchema>

export const contributionPayloadSchema = z.object({
  amount: z.number().int().positive().max(MAX_AMOUNT),
})

/** Converte issues do Zod em `{ campo: mensagem }` (primeira mensagem de cada campo). */
export function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? '_')
    out[key] ??= issue.message
  }
  return out
}
