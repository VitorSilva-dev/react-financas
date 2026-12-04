import { useState } from 'react'
import { useDeleteGoal, useGoals } from '../../api/queries'
import { Dialog } from '../../components/Dialog'
import { Icon } from '../../components/Icon'
import { Meter } from '../../components/Meter'
import { errorMessage } from '../../api/client'
import { EmptyState, ErrorState, LoadingLabel, Skeleton } from '../../components/StateViews'
import { useToast } from '../../components/toastContext'
import { dayLabel, todayISO } from '../../domain/dates'
import { projectGoal } from '../../domain/goals'
import { formatMoney } from '../../domain/money'
import type { Goal } from '../../domain/types'
import { ContributionForm, GoalForm } from './GoalForms'
import { goalAdvice, progressText } from './goalText'
import styles from './GoalsPage.module.css'
import { t } from '../../i18n'

type DialogState = { kind: 'new' } | { kind: 'contribute'; goal: Goal } | { kind: 'delete'; goal: Goal } | null

export function GoalsPage() {
  const goals = useGoals()
  const remove = useDeleteGoal()
  const toast = useToast()
  const [dialog, setDialog] = useState<DialogState>(null)
  const close = () => setDialog(null)
  const today = todayISO()
  const text = t().goals

  const newGoalButton = (
    <button type="button" className="btn btn-primary" onClick={() => setDialog({ kind: 'new' })}>
      <Icon name="plus" size={18} />
      {text.newGoal}
    </button>
  )

  let content
  if (goals.isPending) {
    content = (
      <div className={styles.loading}>
        <LoadingLabel>{text.loading}</LoadingLabel>
        {[0, 1, 2].map((i) => (
          <div key={i} className={styles.loadingItem}>
            <Skeleton height="1.5rem" width="14rem" />
            <Skeleton height="8px" />
            <Skeleton height="1rem" width="20rem" />
          </div>
        ))}
      </div>
    )
  } else if (goals.isError) {
    content = <ErrorState title={text.loadError} error={goals.error} onRetry={() => goals.refetch()} />
  } else if (goals.data.length === 0) {
    content = (
      <EmptyState title={text.emptyTitle} action={newGoalButton}>
        {text.emptyBody}
      </EmptyState>
    )
  } else {
    const sorted = [...goals.data].sort((a, b) => {
      const doneA = a.saved >= a.target ? 1 : 0
      const doneB = b.saved >= b.target ? 1 : 0
      return doneA - doneB || (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999')
    })
    content = (
      <ul className={styles.list} aria-label={text.listLabel}>
        {sorted.map((goal) => {
          const p = projectGoal(goal, today)
          const headingId = `meta-${goal.id}`
          return (
            <li key={goal.id} className={styles.goal} aria-labelledby={headingId} data-status={p.status}>
              <div className={styles.top}>
                <h2 id={headingId} className={styles.name}>
                  {goal.name}
                  {p.status === 'done' && (
                    <span className={styles.badge}>
                      <Icon name="check" size={16} /> {text.done}
                    </span>
                  )}
                </h2>
                <p className={styles.figures}>
                  <span className={`${styles.saved} tabular`}>{formatMoney(goal.saved)}</span>
                  <span className={styles.target}>{text.ofTarget(formatMoney(goal.target))}</span>
                </p>
              </div>
              <Meter
                value={p.progress}
                label={text.progressOf(goal.name)}
                valueText={`${Math.round(p.progress * 100)}%: ${progressText(goal)}`}
                done={p.status === 'done'}
              />
              <div className={styles.bottom}>
                <p className={styles.advice} data-status={p.status}>
                  {p.status === 'overdue' && <Icon name="alert" size={16} />}
                  {goalAdvice(goal, p)}
                </p>
                <div className={styles.actions}>
                  <button type="button" className="btn btn-quiet" onClick={() => setDialog({ kind: 'contribute', goal })}>
                    <Icon name="piggy" size={18} />
                    {text.saveMoney}
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setDialog({ kind: 'delete', goal })}
                    aria-label={text.deleteAria(goal.name)}
                  >
                    <Icon name="trash" size={18} />
                  </button>
                </div>
              </div>
              {goal.contributions.length > 0 && (
                <details className={styles.history}>
                  <summary>
                    {text.history(goal.contributions.length)}
                  </summary>
                  <ul>
                    {goal.contributions.map((c) => (
                      <li key={c.id}>
                        <span>{dayLabel(c.date)}</span>
                        <span className="tabular">{formatMoney(c.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <div className={styles.page}>
      <div className={styles.intro}>
        <p>{text.intro}</p>
        {goals.isSuccess && goals.data.length > 0 && newGoalButton}
      </div>

      {content}

      <Dialog open={dialog?.kind === 'new'} title={text.newGoal} onClose={close}>
        {dialog?.kind === 'new' && (
          <GoalForm
            onCancel={close}
            onSaved={(goal) => {
              close()
              toast({ message: text.created(goal.name) })
            }}
          />
        )}
      </Dialog>

      <Dialog
        open={dialog?.kind === 'contribute'}
        title={text.saveMoney}
        description={dialog?.kind === 'contribute' ? text.contributeFor(dialog.goal.name) : undefined}
        onClose={close}
        size="small"
      >
        {dialog?.kind === 'contribute' && (
          <ContributionForm
            goal={dialog.goal}
            onCancel={close}
            onSaved={(goal, amount) => {
              close()
              toast({
                message:
                  goal.saved >= goal.target
                    ? text.reached(goal.name)
                    : text.contributed(formatMoney(amount), goal.name),
              })
            }}
          />
        )}
      </Dialog>

      <Dialog open={dialog?.kind === 'delete'} title={text.deleteTitle} onClose={close} size="small">
        {dialog?.kind === 'delete' && (
          <div className={styles.confirm}>
            <p>{text.deleteBody(dialog.goal.name, formatMoney(dialog.goal.saved))}</p>
            <div className={styles.confirmActions}>
              <button type="button" className="btn btn-quiet" onClick={close}>
                {t().common.cancel}
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={remove.isPending}
                onClick={() =>
                  remove.mutate(dialog.goal.id, {
                    onSuccess: () => {
                      close()
                      toast({ message: text.deleted(dialog.goal.name) })
                    },
                    onError: (error) => toast({ message: errorMessage(error), tone: 'error' }),
                  })
                }
              >
                {remove.isPending ? text.deleting : text.deleteGoal}
              </button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  )
}
