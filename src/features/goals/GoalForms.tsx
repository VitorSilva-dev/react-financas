import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { ApiError } from '../../api/client'
import { useContribute, useCreateGoal } from '../../api/queries'
import { Icon } from '../../components/Icon'
import { formatBRL } from '../../domain/money'
import {
  contributionFormSchema,
  goalFormSchema,
  type ContributionFormOutput,
  type ContributionFormValues,
  type GoalFormOutput,
  type GoalFormValues,
} from '../../domain/schemas'
import type { Goal } from '../../domain/types'
import styles from './GoalForms.module.css'

const describedBy = (id: string, hasError: boolean, hint?: string) =>
  [hasError ? `${id}-error` : null, hint ?? null].filter(Boolean).join(' ') || undefined

function RootError({ message }: { message?: string }) {
  if (!message) return null
  return (
    <p className="field-error" role="alert">
      <Icon name="alert" size={16} />
      {message}
    </p>
  )
}

const apiMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Não foi possível salvar. Tente de novo.'

/* ---------- Nova meta ---------- */

export function GoalForm({ onSaved, onCancel }: { onSaved: (goal: Goal) => void; onCancel: () => void }) {
  const create = useCreateGoal()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<GoalFormValues, unknown, GoalFormOutput>({
    resolver: zodResolver(goalFormSchema),
    defaultValues: { name: '', target: '', deadline: '' },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      onSaved(await create.mutateAsync(values))
    } catch (error) {
      setError('root', { message: apiMessage(error) })
    }
  })

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor="goal-name">Nome da meta</label>
        <input
          id="goal-name"
          className="input"
          placeholder="Ex.: Troca do celular"
          autoComplete="off"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={describedBy('goal-name', !!errors.name)}
          {...register('name')}
        />
        {errors.name && (
          <p id="goal-name-error" className="field-error">
            {errors.name.message}
          </p>
        )}
      </div>
      <div className={styles.row}>
        <div className="field">
          <label htmlFor="goal-target">Quanto quer juntar (R$)</label>
          <input
            id="goal-target"
            className="input tabular"
            inputMode="decimal"
            placeholder="0,00"
            autoComplete="off"
            aria-invalid={errors.target ? true : undefined}
            aria-describedby={describedBy('goal-target', !!errors.target)}
            {...register('target')}
          />
          {errors.target && (
            <p id="goal-target-error" className="field-error">
              {errors.target.message}
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor="goal-deadline">
            Prazo <span className={styles.optional}>(opcional)</span>
          </label>
          <input
            id="goal-deadline"
            type="date"
            className="input"
            aria-invalid={errors.deadline ? true : undefined}
            aria-describedby={describedBy('goal-deadline', !!errors.deadline, 'goal-deadline-hint')}
            {...register('deadline')}
          />
          <p id="goal-deadline-hint" className="hint">
            Com prazo, a Caderneta calcula quanto guardar por mês.
          </p>
          {errors.deadline && (
            <p id="goal-deadline-error" className="field-error">
              {errors.deadline.message}
            </p>
          )}
        </div>
      </div>
      <RootError message={errors.root?.message} />
      <div className={styles.actions}>
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
          {isSubmitting ? 'Criando…' : 'Criar meta'}
        </button>
      </div>
    </form>
  )
}

/* ---------- Guardar dinheiro ---------- */

export function ContributionForm({
  goal,
  onSaved,
  onCancel,
}: {
  goal: Goal
  onSaved: (goal: Goal, amount: number) => void
  onCancel: () => void
}) {
  const contribute = useContribute()
  const remaining = Math.max(goal.target - goal.saved, 0)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ContributionFormValues, unknown, ContributionFormOutput>({
    resolver: zodResolver(contributionFormSchema),
    defaultValues: { amount: '' },
  })

  const onSubmit = handleSubmit(async ({ amount }) => {
    try {
      onSaved(await contribute.mutateAsync({ goalId: goal.id, amount }), amount)
    } catch (error) {
      setError('root', { message: apiMessage(error) })
    }
  })

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor="contribution-amount">Valor (R$)</label>
        <input
          id="contribution-amount"
          className={`input tabular ${styles.amount}`}
          inputMode="decimal"
          placeholder="0,00"
          autoComplete="off"
          aria-invalid={errors.amount ? true : undefined}
          aria-describedby={describedBy('contribution-amount', !!errors.amount, 'contribution-hint')}
          {...register('amount')}
        />
        <p id="contribution-hint" className="hint">
          {remaining > 0 ? `Faltam ${formatBRL(remaining)} para a meta.` : 'A meta já foi alcançada; o valor fica como extra.'}
        </p>
        {errors.amount && (
          <p id="contribution-amount-error" className="field-error">
            {errors.amount.message}
          </p>
        )}
      </div>
      <RootError message={errors.root?.message} />
      <div className={styles.actions}>
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
          {isSubmitting ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </form>
  )
}
