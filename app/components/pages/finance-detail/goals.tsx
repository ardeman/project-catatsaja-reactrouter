import { Pencil, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { PlusNote } from '~/components/base/plus-note'
import { Button } from '~/components/ui/button'
import { useMoney } from '~/lib/hooks/use-money'
import {
  TFinanceCurrency,
  TFinanceEntry,
  TFinanceForm,
} from '~/lib/types/finance'
import { summarize, today } from '~/lib/utils/finance'
import { isPlusOnSale } from '~/lib/utils/plus-sale'
import { bookSavings, nextPayday, savingsPlan } from '~/lib/utils/savings-goals'
import { cn } from '~/lib/utils/shadcn'

import { GoalsEditor } from './goals-editor'
import { Section } from './section'

type TProperties = {
  // All the book's entries: savings are the whole book's, whatever range
  // the analysis shows.
  entries: TFinanceEntry[]
  book: TFinanceCurrency
  isReadOnly: boolean
  // Whether the book's Plus features can be changed (`useBookPlan`).
  hasPlus: boolean
}

// The book's savings goals (a Plus feature): what to put aside on each
// payday so every goal is ready when its month starts, from what the book
// already holds. Everyone the book is shared with sees them; only a writer
// with Plus changes them. Someone without Plus and without goals is told
// what Plus would add.
export const Goals = ({ entries, book, isReadOnly, hasPlus }: TProperties) => {
  const { t, i18n } = useTranslation()
  const money = useMoney()
  const { control } = useFormContext<TFinanceForm>()
  const goals = useWatch({ control, name: 'goals' }) ?? []
  const payday = useWatch({ control, name: 'payday' }) ?? null
  const accounts = useWatch({ control, name: 'accounts' }) ?? []
  const [isEditing, setIsEditing] = useState(false)
  const [date] = useState(today)
  const month = date.slice(0, 7)
  const monthName = new Intl.DateTimeFormat(i18n.language, {
    month: 'long',
    year: 'numeric',
  })
  const dayName = new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'long',
  })

  const canEdit = !isReadOnly && hasPlus
  const savings = bookSavings(accounts, summarize(entries).balance)
  const plan = savingsPlan({
    goals,
    entries,
    savings: savings.amount,
    payday,
    today: date,
    fractionDigits: book.maximumFractionDigits,
  })
  const startsOn =
    payday === null
      ? ''
      : dayName.format(new Date(`${nextPayday(date, payday)}T00:00:00`))
  const hasGoals = goals.length > 0

  if (!hasGoals && !canEdit) {
    if (isReadOnly) return
    return (
      <Section
        id="goals"
        isFoldedFirst
        title={t('finances.analysis.goals.title')}
        subtitle={t('finances.analysis.goals.plus')}
        action={
          <span className="flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
            <Sparkles
              aria-hidden="true"
              className="size-3"
            />
            {t(isPlusOnSale ? 'plus.onSale' : 'plus.soon')}
          </span>
        }
      >
        <p className="text-sm text-muted-foreground">
          {t('finances.analysis.goals.hint')}
        </p>
      </Section>
    )
  }
  if (!canEdit && plan.months.length === 0 && plan.done.length === 0) return

  return (
    <Section
      id="goals"
      isFoldedFirst={!hasGoals}
      title={t('finances.analysis.goals.title')}
      subtitle={t(
        savings.from === 'accounts'
          ? 'finances.analysis.goals.savingsAccounts'
          : 'finances.analysis.goals.savingsBalance',
        { amount: money(savings.amount, book) },
      )}
      action={
        canEdit && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-my-1 -mr-2 gap-1"
            onClick={() => setIsEditing(true)}
          >
            <Pencil className="size-3.5" />
            {t(
              hasGoals
                ? 'finances.analysis.goals.edit'
                : 'finances.analysis.goals.create',
            )}
          </Button>
        )
      }
    >
      {plan.months.length > 0 ? (
        <>
          <div className="grid gap-3">
            {plan.neededNow > 0 && (
              <div className="grid gap-0.5">
                <p className="text-lg font-semibold text-destructive-text tabular-nums">
                  {t('finances.analysis.goals.neededNow', {
                    amount: money(plan.neededNow, book),
                  })}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('finances.analysis.goals.neededNowHint')}
                </p>
              </div>
            )}
            {payday === null ? (
              <p className="text-sm text-muted-foreground">
                {t('finances.analysis.goals.setPayday')}
              </p>
            ) : plan.monthly > 0 ? (
              <div className="grid gap-0.5">
                <p className="text-lg font-semibold tabular-nums">
                  {t('finances.analysis.goals.monthly', {
                    date: startsOn,
                    amount: money(plan.monthly, book),
                  })}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t(
                    plan.neededNow > 0
                      ? 'finances.analysis.goals.monthlyAfterNowHint'
                      : 'finances.analysis.goals.monthlyHint',
                  )}
                </p>
              </div>
            ) : (
              plan.neededNow === 0 && (
                <p className="text-sm">
                  {t('finances.analysis.goals.covered')}
                </p>
              )
            )}
          </div>

          <ol className="grid grid-cols-1 gap-3">
            {plan.months.map(
              ({
                due,
                goals: monthGoals,
                total,
                shortfall,
                later = shortfall,
                paydays,
                perPayday,
              }) => (
                <li
                  key={due}
                  className="grid grid-cols-1 gap-1 border-t pt-3 text-sm"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-medium">
                      {monthName.format(new Date(`${due}-01T00:00:00`))}
                    </h3>
                    <span className="shrink-0 font-medium whitespace-nowrap tabular-nums">
                      {money(total, book)}
                    </span>
                  </div>
                  <ul className="grid grid-cols-1 gap-0.5 text-muted-foreground">
                    {monthGoals.map((goal) => (
                      <li key={goal.id}>
                        <div className="flex justify-between gap-2">
                          <span className="truncate">{goal.name}</span>
                          {/* A month's only goal is its total, unless part
                              of it was paid already. */}
                          {(goal.realized > 0 || monthGoals.length > 1) && (
                            <span className="shrink-0 whitespace-nowrap tabular-nums">
                              {money(goal.amount ?? 0, book)}
                            </span>
                          )}
                        </div>
                        {goal.realized > 0 && (
                          <div className="flex justify-between gap-2 text-xs text-viz-balance">
                            <span>{t('finances.analysis.goals.spent')}</span>
                            <span className="shrink-0 whitespace-nowrap tabular-nums">
                              {money(goal.realized, book)}
                            </span>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                  {later > 0 ? (
                    <div
                      className={cn(
                        'grid grid-cols-1 gap-0.5 text-xs',
                        paydays === 0
                          ? 'text-destructive-text'
                          : 'text-expense',
                      )}
                    >
                      <div className="flex justify-between gap-2">
                        <span>
                          {t(
                            later < shortfall
                              ? 'finances.analysis.goals.shortAfterNow'
                              : 'finances.analysis.goals.short',
                          )}
                        </span>
                        <span className="shrink-0 whitespace-nowrap tabular-nums">
                          {money(later, book)}
                        </span>
                      </div>
                      {paydays === 0 ? (
                        <div>
                          <span>{t('finances.analysis.goals.noPaydays')}</span>
                        </div>
                      ) : (
                        perPayday !== undefined && (
                          <div className="flex justify-between gap-2">
                            <span>
                              {t('finances.analysis.goals.paydays', {
                                count: paydays,
                              })}
                            </span>
                            <span className="shrink-0 whitespace-nowrap tabular-nums">
                              {t('finances.analysis.goals.each', {
                                amount: money(perPayday, book),
                              })}
                            </span>
                          </div>
                        )
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-income">
                      {t(
                        shortfall > 0
                          ? 'finances.analysis.goals.readyAfterNow'
                          : 'finances.analysis.goals.ready',
                      )}
                    </p>
                  )}
                </li>
              ),
            )}
          </ol>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t('finances.analysis.goals.hint')}
        </p>
      )}

      {plan.done.length > 0 && (
        <details className="border-t pt-3 text-sm">
          <summary className="cursor-pointer text-muted-foreground">
            {t('finances.analysis.goals.doneTitle', {
              count: plan.done.length,
            })}
          </summary>
          <ul className="mt-2 grid grid-cols-1 gap-0.5">
            {plan.done.map((goal) => (
              <li
                key={goal.id}
                className="flex justify-between gap-2"
              >
                <span className="truncate">
                  {goal.name} ·{' '}
                  {monthName.format(new Date(`${goal.due}-01T00:00:00`))}
                </span>
                <span className="shrink-0 whitespace-nowrap text-muted-foreground tabular-nums">
                  {goal.realized === 0
                    ? money(goal.amount ?? 0, book)
                    : t('finances.analysis.goals.spentOf', {
                        spent: money(goal.realized, book),
                        amount: money(goal.amount ?? 0, book),
                      })}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {!isReadOnly && !hasPlus && (
        <PlusNote>{t('finances.analysis.goals.plusToEdit')}</PlusNote>
      )}
      {canEdit && (
        <GoalsEditor
          open={isEditing}
          setOpen={setIsEditing}
          book={book}
          entries={entries}
          month={month}
        />
      )}
    </Section>
  )
}
