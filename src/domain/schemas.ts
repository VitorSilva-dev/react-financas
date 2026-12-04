import { z } from 'zod'
import { t } from '../i18n'
import { isISODate } from './dates'
import { parseMoney, parseRate } from './money'

const MAX_AMOUNT = 100_000_000 // 1 milhão (R$ ou US$), em centavos

/*
 * As mensagens de erro são funções (`error: () => ...`): o Zod só as lê quando a validação
 * falha, então elas saem no idioma atual da página.
 */

/** Campo de valor digitado ("1.234,56" em reais ou "1,234.56" em dólares) que sai como centavos. */
const moneyField = (required: () => string) =>
  z
    .string()
    .trim()
    .min(1, { error: required })
    .transform((raw, ctx) => {
      const cents = parseMoney(raw)
      if (cents === null) {
        ctx.addIssue({ code: 'custom', message: t().validation.amountFormat })
        return z.NEVER
      }
      if (cents <= 0) {
        ctx.addIssue({ code: 'custom', message: t().validation.amountPositive })
        return z.NEVER
      }
      if (cents > MAX_AMOUNT) {
        ctx.addIssue({ code: 'custom', message: t().validation.amountMax })
        return z.NEVER
      }
      return cents
    })

const isoDate = z.string().refine(isISODate, { error: () => t().validation.dateInvalid })

/* ---------- Lançamentos ---------- */

/** Cotação aceita: entre R$ 0,01 e R$ 100 por US$ 1 (protege contra erro de digitação). */
const MAX_RATE = 100

/**
 * Formulário de lançamento: o que a pessoa digita (strings) → valores prontos (centavos).
 * `amount` sai em centavos da moeda escolhida; com `currency: 'USD'`, `rate` (R$ por US$ 1) é obrigatória.
 * A conversão para reais acontece na API (ver `mocks/handlers.ts`).
 */
export const transactionFormSchema = z
  .object({
    kind: z.enum(['income', 'expense']),
    description: z
      .string()
      .trim()
      .min(2, { error: () => t().validation.descriptionMin })
      .max(60, { error: () => t().validation.max60 }),
    currency: z.enum(['BRL', 'USD']),
    amount: moneyField(() => t().validation.amountRequired),
    rate: z.string().trim(),
    date: z
      .string()
      .min(1, { error: () => t().validation.dateRequired })
      .pipe(isoDate),
    categoryId: z.string().min(1, { error: () => t().validation.categoryRequired }),
    notes: z
      .string()
      .trim()
      .max(200, { error: () => t().validation.max200 })
      .transform((v) => (v === '' ? undefined : v)),
  })
  .superRefine((values, ctx) => {
    if (values.currency !== 'USD') return
    const rate = parseRate(values.rate)
    if (rate === null || rate <= 0 || rate > MAX_RATE) {
      ctx.addIssue({ code: 'custom', path: ['rate'], message: t().validation.rateInvalid })
    }
  })
  .transform(({ rate, ...values }) => ({
    ...values,
    rate: values.currency === 'USD' ? (parseRate(rate) ?? undefined) : undefined,
  }))

export type TransactionFormValues = z.input<typeof transactionFormSchema>
export type TransactionFormOutput = z.output<typeof transactionFormSchema>

/**
 * Validação do lado do "servidor" (MSW): recebe centavos de real. Para lançamentos em dólar,
 * chega também `original` (valor em US$ e cotação) e o servidor recalcula `amount` a partir dele.
 */
export const transactionPayloadSchema = z.object({
  kind: z.enum(['income', 'expense']),
  description: z.string().trim().min(2).max(60),
  amount: z.number().int().positive().max(MAX_AMOUNT * MAX_RATE),
  date: isoDate,
  categoryId: z.string().min(1),
  notes: z.string().max(200).optional(),
  original: z
    .object({
      currency: z.literal('USD'),
      amount: z.number().int().positive().max(MAX_AMOUNT),
      rate: z.number().positive().max(MAX_RATE),
    })
    .optional(),
})

/* ---------- Metas ---------- */

export const goalFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: () => t().validation.goalName })
    .max(40, { error: () => t().validation.max40 }),
  target: moneyField(() => t().validation.targetRequired),
  deadline: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .refine((v) => v === null || isISODate(v), { error: () => t().validation.dateInvalid }),
})

export type GoalFormValues = z.input<typeof goalFormSchema>
export type GoalFormOutput = z.output<typeof goalFormSchema>

export const goalPayloadSchema = z.object({
  name: z.string().trim().min(2).max(40),
  target: z.number().int().positive().max(MAX_AMOUNT),
  deadline: isoDate.nullable(),
})

export const contributionFormSchema = z.object({
  amount: moneyField(() => t().validation.contributionRequired),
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
