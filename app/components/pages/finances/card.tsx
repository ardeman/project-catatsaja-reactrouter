import { BellRing, Lock } from 'lucide-react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { Action } from '~/components/base/action'
import {
  Card as UICard,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { CardStyleLayer } from '~/components/base/card-style'
import { CategoryBar } from '~/components/base/category-bar'
import { CategoryIcon } from '~/components/base/category-icon'
import { Difference, differenceClassName } from '~/components/base/difference'
import { auth } from '~/lib/configs/firebase'
import { useClock } from '~/lib/hooks/use-clock'
import { useUserData } from '~/lib/hooks/use-get-user'
import { useMoney } from '~/lib/hooks/use-money'
import { useUpdateArchive } from '~/lib/hooks/use-update-archive'
import { useUpdateCardStyle } from '~/lib/hooks/use-update-card-style'
import { toCardStyle } from '~/lib/utils/card-style'
import { accountsDifference, entryBookTotal } from '~/lib/utils/finance'
import { summaryOf } from '~/lib/utils/finance-analysis'
import { getDateLabel } from '~/lib/utils/parser'
import { dueRecurring } from '~/lib/utils/recurring'
import { cn } from '~/lib/utils/shadcn'

import { useFinance } from './context'
import { TCardProperties } from './type'

export const Card = (properties: TCardProperties) => {
  const { finance, className } = properties
  const { t, i18n } = useTranslation()
  const { mutate: archive } = useUpdateArchive()
  const { mutate: updateCardStyle } = useUpdateCardStyle()
  const cardStyle = toCardStyle(finance.cardStyle)
  const {
    handleDeleteFinance,
    handlePinFinance,
    handleShareFinance,
    handleUnlinkFinance,
    handleDuplicateFinance,
  } = useFinance()
  const { data: userData } = useUserData()
  const { today } = useClock()
  const money = useMoney()
  const isPinned = finance.isPinned
  const canWrite = finance.permissions?.write?.includes(userData?.uid || '')
  const isOwner = finance.owner === userData?.uid
  const isEditable = isOwner || canWrite
  const dueCount = isEditable
    ? dueRecurring(finance.recurring, today).length
    : 0
  const dateLabel = getDateLabel({
    updatedAt: finance.updatedAt?.seconds,
    createdAt: finance.createdAt.seconds,
    t,
    locale: i18n.language,
  })
  const sharedCount = new Set(
    [
      ...(finance.permissions?.read || []),
      ...(finance.permissions?.write || []),
    ].filter((uid) => uid !== auth?.currentUser?.uid),
  ).size
  const { count, income, expense, spending, recent } = summaryOf(finance)
  const balance = income - expense
  // Only when the accounts don't match the book, as a nudge to check it.
  const difference = finance.accounts?.length
    ? accountsDifference(
        finance.accounts,
        balance,
        finance.currency.maximumFractionDigits,
      )
    : 0
  // The latest by date (as in the book), not the last ones typed in.
  const latest = recent.slice(0, 3)

  return (
    <UICard
      className={cn(
        className,
        'group/card relative isolate mb-4 w-full overflow-hidden pb-9 focus-within:ring-2 focus-within:ring-ring sm:w-80 sm:pb-0',
      )}
    >
      <CardStyleLayer cardStyle={cardStyle} />
      <Action
        className="absolute right-1 bottom-1 left-1 z-20"
        isOwner={isOwner}
        isEditable={isEditable}
        isPinned={isPinned}
        handleDelete={() => handleDeleteFinance({ finance })}
        handlePin={() => handlePinFinance({ finance, isPinned: !isPinned })}
        isArchived={finance.isArchived}
        handleArchive={() =>
          archive('finances', finance.id, !finance.isArchived)
        }
        handleShare={() => handleShareFinance({ finance })}
        handleUnlink={() => handleUnlinkFinance({ finance })}
        handleDuplicate={() => handleDuplicateFinance({ finance })}
        sharedCount={sharedCount}
        cardStyle={cardStyle}
        handleCardStyle={(next) =>
          updateCardStyle('finances', finance.id, next)
        }
      />
      <CardHeader className="pb-3">
        <CardDescription className="flex justify-between text-xs">
          <span className="flex items-center gap-1">
            {finance.isEncrypted && (
              <Lock
                aria-label={t('encryption.encrypted')}
                className="size-3 shrink-0"
              />
            )}
            {dateLabel}
          </span>
          <span>
            {isEditable
              ? !isOwner && t('form.permissions.shared')
              : t('form.permissions.readOnly')}
          </span>
        </CardDescription>
        <CardTitle className="text-xl">
          {/* Covers the whole card; the action buttons sit above it. */}
          <Link
            to={`/finances/${finance.id}`}
            className="outline-hidden after:absolute after:inset-0 after:z-10"
          >
            {finance.title || (
              <span className="sr-only">{t('finances.untitled')}</span>
            )}
          </Link>
        </CardTitle>
        {dueCount > 0 && (
          <p className="flex items-center gap-1 text-xs font-medium text-foreground">
            <BellRing
              aria-hidden="true"
              className="size-3.5"
            />
            {t('finances.recurring.dueCount', { count: dueCount })}
          </p>
        )}
      </CardHeader>
      <CardContent className="grid gap-3 sm:pb-8">
        <div>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">
                {t('finances.summary.balance')}
              </p>
              <p
                className={cn(
                  'text-lg font-semibold',
                  balance < 0 && 'text-destructive-text',
                )}
              >
                {money(balance, finance.currency, balance < 0)}
              </p>
            </div>
            {difference !== 0 && (
              <div className="shrink-0 text-right">
                <p className="text-xs text-muted-foreground">
                  {t('finances.summary.difference')}
                </p>
                <p
                  className={cn(
                    'text-sm leading-7 font-medium tabular-nums',
                    differenceClassName(difference),
                  )}
                >
                  <Difference
                    difference={difference}
                    book={finance.currency}
                  />
                </p>
              </div>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            <Trans
              i18nKey="finances.summary.incomeExpense"
              values={{
                income: money(income, finance.currency),
                expense: money(expense, finance.currency),
              }}
              components={{
                in: <span className="text-income" />,
                out: <span className="text-expense" />,
              }}
            />
          </p>
        </div>
        {/* Above the link that covers the card, so pointing at the bar can
            show the details. The link still opens the book. */}
        <Link
          to={`/finances/${finance.id}`}
          tabIndex={-1}
          aria-hidden="true"
          className="relative z-20 block outline-hidden"
        >
          <CategoryBar
            segments={spending}
            formatAmount={(total) => money(total, finance.currency)}
          />
        </Link>
        {latest.length > 0 && (
          <ul className="grid gap-1.5 text-sm">
            {latest.map((entry) => {
              const isIncome = entry.type === 'income'
              return (
                <li
                  key={entry.id}
                  className="flex min-w-0 items-center gap-2"
                >
                  <CategoryIcon category={entry.category} />
                  <span className="min-w-0 flex-1 truncate">
                    {entry.description ||
                      t(`finances.form.category.${entry.category}.label`)}
                  </span>
                  <span
                    className={cn(
                      'shrink-0 tabular-nums',
                      isIncome ? 'text-income' : 'text-expense',
                    )}
                  >
                    {money(
                      isIncome ? entryBookTotal(entry) : -entryBookTotal(entry),
                      finance.currency,
                      true,
                    )}
                  </span>
                </li>
              )
            })}
            {count > latest.length && (
              <li className="ml-6 text-xs text-muted-foreground">
                {t('tasks.more', { number: count - latest.length })}
              </li>
            )}
          </ul>
        )}
      </CardContent>
    </UICard>
  )
}
