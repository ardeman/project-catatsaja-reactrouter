import { Pencil, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { PlusNote } from '~/components/base/plus-note'
import { Button } from '~/components/ui/button'
import { useClock } from '~/lib/hooks/use-clock'
import { useMoney } from '~/lib/hooks/use-money'
import {
  TFinanceCurrency,
  TFinanceEntry,
  TFinanceForm,
} from '~/lib/types/finance'
import {
  budgetUsage,
  dailyAllowance,
  monthOf,
  paydayCycle,
  wholeBook,
} from '~/lib/utils/budgets'
import { isPlusOnSale } from '~/lib/utils/plus-sale'
import { cn } from '~/lib/utils/shadcn'

import { BudgetIcon, BudgetsEditor, budgetLabelKey } from './budgets-editor'
import { Section } from './section'
import { useShowAll } from './show-all'

type TProperties = {
  // All the book's entries: budgets are for this month or this payday
  // cycle, whatever range the analysis shows.
  entries: TFinanceEntry[]
  book: TFinanceCurrency
  isReadOnly: boolean
  // Whether the book's Plus features can be changed (`useBookPlan`).
  hasPlus: boolean
}

// The book's budgets (a Plus feature): the limit on all of its spending and
// on each category, for this month, from payday to payday, or the whole
// book, and what is left. Everyone the book is shared with sees them; only
// a writer with Plus changes them. Someone without Plus and without budgets
// is told what Plus would add.
export const Budgets = ({
  entries,
  book,
  isReadOnly,
  hasPlus,
}: TProperties) => {
  const { t, i18n } = useTranslation()
  const money = useMoney()
  const { today } = useClock()
  const { control } = useFormContext<TFinanceForm>()
  const budgets = useWatch({ control, name: 'budgets' }) ?? []
  const payday = useWatch({ control, name: 'payday' }) ?? null
  const [isEditing, setIsEditing] = useState(false)
  const [month] = useState(() => monthOf(today))
  const monthName = new Intl.DateTimeFormat(i18n.language, {
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${month}-01T00:00:00`))
  const dayName = new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'short',
  })

  const canEdit = !isReadOnly && hasPlus
  const storedPeriod = budgets[0]?.period ?? 'month'
  const cycle =
    storedPeriod === 'payday' && payday ? paydayCycle(today, payday) : undefined
  const usage = budgetUsage(entries, budgets, month, { today, payday })
  const hasBudgets = budgets.length > 0
  const overCount = usage.filter(({ left }) => left < 0).length
  const { shown, button } = useShowAll(usage)
  const whole = usage.find(({ category }) => category === wholeBook)
  const allowance =
    cycle && whole ? dailyAllowance(whole.left, cycle.daysLeft) : undefined

  const subtitle = (() => {
    if (storedPeriod === 'book' || usage[0]?.period === 'book')
      return t('finances.analysis.budgets.period.book')
    if (storedPeriod === 'payday') {
      if (!payday) return t('finances.analysis.budgets.setPayday')
      if (cycle)
        return t('finances.analysis.budgets.cycle', {
          start: dayName.format(new Date(`${cycle.start}T00:00:00`)),
          end: dayName.format(new Date(`${cycle.end}T00:00:00`)),
        })
    }
    return monthName
  })()

  if (!hasBudgets && !canEdit) {
    if (isReadOnly) return
    return (
      <Section
        id="budgets"
        isFoldedFirst
        title={t('finances.analysis.budgets.title')}
        subtitle={t('finances.analysis.budgets.plus')}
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
          {t('finances.analysis.budgets.hint')}
        </p>
      </Section>
    )
  }
  if (!canEdit && usage.length === 0) return

  return (
    <Section
      id="budgets"
      isFoldedFirst={!hasBudgets}
      title={t('finances.analysis.budgets.title')}
      summary={
        usage.length === 0
          ? undefined
          : overCount > 0
            ? t('finances.analysis.budgets.overCount', { count: overCount })
            : t('finances.analysis.budgets.allWithin')
      }
      subtitle={subtitle}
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
              hasBudgets
                ? 'finances.analysis.budgets.edit'
                : 'finances.analysis.budgets.create',
            )}
          </Button>
        )
      }
    >
      {usage.length > 0 ? (
        <>
          {cycle && (
            <p className="text-sm text-muted-foreground">
              {allowance === undefined
                ? t('finances.analysis.budgets.daysLeft', {
                    count: cycle.daysLeft,
                  })
                : t('finances.analysis.budgets.daily', {
                    count: cycle.daysLeft,
                    amount: money(allowance, book),
                  })}
            </p>
          )}
          <ul className="grid gap-3">
            {shown.map(({ id, category, limit, spent, left, share }) => (
              <li
                key={id}
                className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1 text-sm"
              >
                <BudgetIcon category={category} />
                <span className="truncate">{t(budgetLabelKey(category))}</span>
                <span
                  aria-hidden="true"
                  className="col-span-2 h-2 overflow-hidden rounded-[4px] bg-muted"
                >
                  <span
                    className={cn(
                      'block h-full rounded-r-[4px]',
                      left < 0 ? 'bg-destructive' : 'bg-viz-expense',
                    )}
                    style={{ width: `${Math.min(share, 1) * 100}%` }}
                  />
                </span>
                {/* The amounts go under the bar, so the category's name keeps
                  its width on a phone; what is left wraps to its own line when
                  both don't fit. */}
                <span className="col-span-2 flex flex-wrap items-baseline justify-between gap-x-2 tabular-nums">
                  <span className="text-xs text-muted-foreground">
                    {t('finances.analysis.budgets.of', {
                      spent: money(spent, book),
                      limit: money(limit, book),
                    })}
                  </span>
                  <span
                    className={cn(
                      'ml-auto font-medium',
                      left < 0 && 'text-destructive-text',
                    )}
                  >
                    {t(
                      left < 0
                        ? 'finances.analysis.budgets.over'
                        : 'finances.analysis.budgets.left',
                      { amount: money(Math.abs(left), book) },
                    )}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {button}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t('finances.analysis.budgets.hint')}
        </p>
      )}
      {!isReadOnly && !hasPlus && (
        <PlusNote>{t('finances.analysis.budgets.plusToEdit')}</PlusNote>
      )}
      {canEdit && (
        <BudgetsEditor
          open={isEditing}
          setOpen={setIsEditing}
          book={book}
        />
      )}
    </Section>
  )
}
