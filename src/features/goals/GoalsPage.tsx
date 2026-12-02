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
import { formatBRL } from '../../domain/money'
import type { Goal } from '../../domain/types'
import { ContributionForm, GoalForm } from './GoalForms'
import { goalAdvice, progressText } from './goalText'
import styles from './GoalsPage.module.css'

type DialogState = { kind: 'new' } | { kind: 'contribute'; goal: Goal } | { kind: 'delete'; goal: Goal } | null

export function GoalsPage() {
  const goals = useGoals()
  const remove = useDeleteGoal()
  const toast = useToast()
  const [dialog, setDialog] = useState<DialogState>(null)
  const close = () => setDialog(null)
  const today = todayISO()

  const newGoalButton = (
    <button type="button" className="btn btn-primary" onClick={() => setDialog({ kind: 'new' })}>
      <Icon name="plus" size={18} />
      Nova meta
    </button>
  )

  let content
  if (goals.isPending) {
    content = (
      <div className={styles.loading}>
        <LoadingLabel>Carregando metas…</LoadingLabel>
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
    content = <ErrorState title="Não deu para carregar as metas" error={goals.error} onRetry={() => goals.refetch()} />
  } else if (goals.data.length === 0) {
    content = (
      <EmptyState title="Nenhuma meta ainda" action={newGoalButton}>
        Crie uma meta para juntar dinheiro para algo: uma viagem, uma reserva, uma troca de carro.
      </EmptyState>
    )
  } else {
    const sorted = [...goals.data].sort((a, b) => {
      const doneA = a.saved >= a.target ? 1 : 0
      const doneB = b.saved >= b.target ? 1 : 0
      return doneA - doneB || (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999')
    })
    content = (
      <ul className={styles.list} aria-label="Metas">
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
                      <Icon name="check" size={16} /> Concluída
                    </span>
                  )}
                </h2>
                <p className={styles.figures}>
                  <span className={`${styles.saved} tabular`}>{formatBRL(goal.saved)}</span>
                  <span className={styles.target}>de {formatBRL(goal.target)}</span>
                </p>
              </div>
              <Meter
                value={p.progress}
                label={`Progresso de ${goal.name}`}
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
                    Guardar dinheiro
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setDialog({ kind: 'delete', goal })}
                    aria-label={`Excluir a meta ${goal.name}`}
                  >
                    <Icon name="trash" size={18} />
                  </button>
                </div>
              </div>
              {goal.contributions.length > 0 && (
                <details className={styles.history}>
                  <summary>
                    Histórico ({goal.contributions.length} {goal.contributions.length === 1 ? 'depósito' : 'depósitos'})
                  </summary>
                  <ul>
                    {goal.contributions.map((c) => (
                      <li key={c.id}>
                        <span>{dayLabel(c.date)}</span>
                        <span className="tabular">{formatBRL(c.amount)}</span>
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
        <p>Junte dinheiro para objetivos com prazo e acompanhe quanto falta.</p>
        {goals.isSuccess && goals.data.length > 0 && newGoalButton}
      </div>

      {content}

      <Dialog open={dialog?.kind === 'new'} title="Nova meta" onClose={close}>
        {dialog?.kind === 'new' && (
          <GoalForm
            onCancel={close}
            onSaved={(goal) => {
              close()
              toast({ message: `Meta “${goal.name}” criada.` })
            }}
          />
        )}
      </Dialog>

      <Dialog
        open={dialog?.kind === 'contribute'}
        title="Guardar dinheiro"
        description={dialog?.kind === 'contribute' ? <>Para a meta “{dialog.goal.name}”.</> : undefined}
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
                    ? `Guardado. Meta “${goal.name}” alcançada!`
                    : `${formatBRL(amount)} guardados em “${goal.name}”.`,
              })
            }}
          />
        )}
      </Dialog>

      <Dialog open={dialog?.kind === 'delete'} title="Excluir meta?" onClose={close} size="small">
        {dialog?.kind === 'delete' && (
          <div className={styles.confirm}>
            <p>
              A meta “{dialog.goal.name}” e o histórico de {formatBRL(dialog.goal.saved)} guardados serão apagados. Não dá
              para desfazer.
            </p>
            <div className={styles.confirmActions}>
              <button type="button" className="btn btn-quiet" onClick={close}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={remove.isPending}
                onClick={() =>
                  remove.mutate(dialog.goal.id, {
                    onSuccess: () => {
                      close()
                      toast({ message: `Meta “${dialog.goal.name}” excluída.` })
                    },
                    onError: (error) => toast({ message: errorMessage(error), tone: 'error' }),
                  })
                }
              >
                {remove.isPending ? 'Excluindo…' : 'Excluir meta'}
              </button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  )
}
