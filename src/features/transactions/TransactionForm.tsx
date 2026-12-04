import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { ApiError } from '../../api/client'
import { useCategories, useSaveTransaction } from '../../api/queries'
import { Icon } from '../../components/Icon'
import { centsToInput } from '../../domain/money'
import {
  transactionFormSchema,
  type TransactionFormOutput,
  type TransactionFormValues,
} from '../../domain/schemas'
import type { ISODate, Transaction } from '../../domain/types'
import styles from './TransactionForm.module.css'
import { t } from '../../i18n'

interface TransactionFormProps {
  transaction?: Transaction
  defaultDate: ISODate
  onSaved: (saved: Transaction) => void
  onCancel: () => void
}

type FieldName = keyof TransactionFormValues

export function TransactionForm({ transaction, defaultDate, onSaved, onCancel }: TransactionFormProps) {
  const categories = useCategories()
  const save = useSaveTransaction()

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
      amount: transaction ? centsToInput(transaction.amount) : '',
      date: transaction?.date ?? defaultDate,
      categoryId: transaction?.categoryId ?? '',
      notes: transaction?.notes ?? '',
    },
  })

  const kind = useWatch({ control, name: 'kind' })
  const options = (categories.data ?? []).filter((c) => c.kind === kind)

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
      const saved = await save.mutateAsync({ id: transaction?.id, input: values })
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

      <div className={styles.row}>
        <div className="field">
          <label htmlFor="tx-amount">{t().common.amountLabel}</label>
          <input
            className={`input tabular ${styles.amount}`}
            inputMode="decimal"
            placeholder={t().common.amountPlaceholder}
            autoComplete="off"
            {...a11y('amount')}
            {...register('amount')}
          />
          {errorFor('amount')}
        </div>
        <div className="field">
          <label htmlFor="tx-date">{text.date}</label>
          <input className="input" type="date" {...a11y('date')} {...register('date')} />
          {errorFor('date')}
        </div>
      </div>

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
