import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { ApiError } from '../../api/client'
import { useCategories, useSaveTransaction } from '../../api/queries'
import { Icon } from '../../components/Icon'
import { getRate, usdToBrl } from '../../domain/exchange'
import { centsToInput, formatCurrency, parseMoney, parseRate, rateToInput } from '../../domain/money'
import {
  transactionFormSchema,
  type TransactionFormOutput,
  type TransactionFormValues,
} from '../../domain/schemas'
import type { Currency, ISODate, Transaction, TransactionInput } from '../../domain/types'
import { getLang, getLocale, t } from '../../i18n'
import styles from './TransactionForm.module.css'

interface TransactionFormProps {
  transaction?: Transaction
  defaultDate: ISODate
  onSaved: (saved: Transaction) => void
  onCancel: () => void
}

type FieldName = keyof TransactionFormValues

const SYMBOL: Record<Currency, string> = { BRL: 'R$', USD: 'US$' }

/** Formulário → payload da API. Em dólar, vai o valor original e a cotação; a API converte para reais. */
function toInput({ currency, rate, amount, ...rest }: TransactionFormOutput): TransactionInput {
  if (currency === 'USD' && rate) return { ...rest, amount: usdToBrl(amount, rate), original: { currency: 'USD', amount, rate } }
  return { ...rest, amount }
}

/** Data/hora da cotação para o aviso: "04/12, 13:45" (pt) ou "12/4, 1:45 PM" (en). */
function rateWhen(iso: string | null): string {
  if (!iso) return ''
  return new Intl.DateTimeFormat(getLocale(), { day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit' }).format(
    new Date(iso),
  )
}

export function TransactionForm({ transaction, defaultDate, onSaved, onCancel }: TransactionFormProps) {
  const categories = useCategories()
  const save = useSaveTransaction()
  const rate = getRate()
  const original = transaction?.original

  // Novo lançamento: dólar na versão em inglês, real na em português. Edição: a moeda em que foi feito.
  const defaultCurrency: Currency = transaction ? (original ? 'USD' : 'BRL') : getLang() === 'en' ? 'USD' : 'BRL'

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<TransactionFormValues, unknown, TransactionFormOutput>({
    resolver: zodResolver(transactionFormSchema),
    defaultValues: {
      kind: transaction?.kind ?? 'expense',
      description: transaction?.description ?? '',
      currency: defaultCurrency,
      amount: original ? centsToInput(original.amount) : transaction ? centsToInput(transaction.amount) : '',
      rate: rateToInput(original?.rate ?? rate.value),
      date: transaction?.date ?? defaultDate,
      categoryId: transaction?.categoryId ?? '',
      notes: transaction?.notes ?? '',
    },
  })

  const kind = useWatch({ control, name: 'kind' })
  const currency = useWatch({ control, name: 'currency' })
  const amountRaw = useWatch({ control, name: 'amount' })
  const rateRaw = useWatch({ control, name: 'rate' })
  const options = (categories.data ?? []).filter((c) => c.kind === kind)

  // Prévia da conversão enquanto a pessoa digita (só quando valor e cotação são válidos).
  const amountCents = parseMoney(amountRaw ?? '')
  const typedRate = parseRate(rateRaw ?? '')
  const preview = currency === 'USD' && amountCents && typedRate ? formatCurrency(usdToBrl(amountCents, typedRate), 'BRL') : null

  const a11y = (name: FieldName, hint = false) => ({
    id: `tx-${name}`,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby':
      [errors[name] ? `tx-${name}-error` : null, hint ? `tx-${name}-hint` : null].filter(Boolean).join(' ') || undefined,
  })

  const errorFor = (name: FieldName) =>
    errors[name] && (
      <p id={`tx-${name}-error`} className="field-error">
        {errors[name]?.message}
      </p>
    )

  const onSubmit = handleSubmit(async (values) => {
    try {
      const saved = await save.mutateAsync({ id: transaction?.id, input: toInput(values) })
      onSaved(saved)
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          setError(field as FieldName, { message }, { shouldFocus: true })
        }
      } else {
        setError('root', {
          message: error instanceof ApiError ? error.message : t().common.saveError,
        })
      }
    }
  })

  const text = t().form
  const rateHint =
    rate.source === 'live'
      ? text.rateLive(rateWhen(rate.date))
      : rate.source === 'saved'
        ? text.rateSaved(rateWhen(rate.date))
        : text.rateFallback

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <fieldset className={styles.kind}>
        <legend className="visually-hidden">{text.kindLegend}</legend>
        {(
          [
            ['expense', text.expense, 'arrowDown'],
            ['income', text.income, 'arrowUp'],
          ] as const
        ).map(([value, label, icon]) => (
          <label key={value} className={styles.kindOption} data-kind={value}>
            <input
              type="radio"
              value={value}
              {...register('kind', {
                // Trocar o tipo limpa a categoria, porque as listas são diferentes.
                onChange: () => setValue('categoryId', ''),
              })}
            />
            <Icon name={icon} size={18} />
            {label}
          </label>
        ))}
      </fieldset>

      <div className="field">
        <label htmlFor="tx-description">{text.description}</label>
        <input className="input" autoComplete="off" {...a11y('description')} {...register('description')} />
        {errorFor('description')}
      </div>

      <fieldset className={styles.currency}>
        <legend>{text.currency}</legend>
        <div className={styles.currencyOptions}>
          {(['BRL', 'USD'] as const).map((value) => (
            <label key={value} className={styles.currencyOption}>
              <input type="radio" value={value} {...register('currency')} />
              {value === 'BRL' ? text.currencyBRL : text.currencyUSD} ({SYMBOL[value]})
            </label>
          ))}
        </div>
      </fieldset>

      <div className={styles.row}>
        <div className="field">
          <label htmlFor="tx-amount">{text.amountIn(SYMBOL[currency ?? 'BRL'])}</label>
          <input
            className={`input tabular ${styles.amount}`}
            inputMode="decimal"
            placeholder={t().common.amountPlaceholder}
            autoComplete="off"
            {...a11y('amount', Boolean(preview))}
            {...register('amount')}
          />
          {preview && (
            <p id="tx-amount-hint" className="hint" aria-live="polite">
              {text.converted(preview)}
            </p>
          )}
          {errorFor('amount')}
        </div>
        <div className="field">
          <label htmlFor="tx-date">{text.date}</label>
          <input className="input" type="date" {...a11y('date')} {...register('date')} />
          {errorFor('date')}
        </div>
      </div>

      {currency === 'USD' && (
        <div className="field">
          <label htmlFor="tx-rate">{text.rate}</label>
          <input
            className={`input tabular ${styles.rate}`}
            inputMode="decimal"
            autoComplete="off"
            {...a11y('rate', true)}
            {...register('rate')}
          />
          <p id="tx-rate-hint" className="hint">
            {rateHint}
          </p>
          {errorFor('rate')}
        </div>
      )}

      <div className="field">
        <label htmlFor="tx-categoryId">{t().common.category}</label>
        <select className="input" {...a11y('categoryId')} {...register('categoryId')} disabled={categories.isPending}>
          <option value="">{categories.isPending ? text.loadingCategories : text.chooseCategory}</option>
          {options.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        {errorFor('categoryId')}
      </div>

      <div className="field">
        <label htmlFor="tx-notes">
          {text.notes} <span className={styles.optional}>{t().common.optional}</span>
        </label>
        <textarea className="input" rows={2} {...a11y('notes')} {...register('notes')} />
        {errorFor('notes')}
      </div>

      {errors.root && (
        <p className="field-error" role="alert">
          <Icon name="alert" size={16} />
          {errors.root.message}
        </p>
      )}

      <div className={styles.actions}>
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          {t().common.cancel}
        </button>
        <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
          {isSubmitting ? text.saving : transaction ? text.saveChanges : text.saveTransaction}
        </button>
      </div>
    </form>
  )
}
