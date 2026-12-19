import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/base/tooltip'
import { TStaffAccount } from '~/lib/types/staff'
import { cn } from '~/lib/utils/shadcn'

const formatWhen = (value: string, language: string) =>
  new Intl.DateTimeFormat(language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))

type TPart = {
  key: string
  label: string
  count: number
  text: string
  color: string
}

export const StaffUsage = (properties: { account: TStaffAccount }) => {
  const { account } = properties
  const { t, i18n } = useTranslation()
  const usage = account.usage
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<string>()

  if (!usage) {
    return (
      <span className="text-muted-foreground">{t('staff.usage.unknown')}</span>
    )
  }

  const number = new Intl.NumberFormat(i18n.language)
  const parts: TPart[] = [
    {
      key: 'notes',
      label: t('staff.usage.labels.notes'),
      count: usage.notes,
      text: t('staff.usage.notes', { count: usage.notes }),
      color: 'var(--cat-1)',
    },
    {
      key: 'tasks',
      label: t('staff.usage.labels.tasks'),
      count: usage.tasks,
      text: t('staff.usage.tasks', { count: usage.tasks }),
      color: 'var(--cat-2)',
    },
    {
      key: 'books',
      label: t('staff.usage.labels.books'),
      count: usage.finances,
      text: t('staff.usage.books', { count: usage.finances }),
      color: 'var(--cat-3)',
    },
    {
      key: 'health',
      label: t('staff.usage.labels.health'),
      count: usage.healthLogs,
      text: t('staff.usage.health', { count: usage.healthLogs }),
      color: 'var(--cat-4)',
    },
  ]

  // This month sits inside the total, so the bar splits AI into this month
  // and the uses before it. The readout still names both original counts.
  const aiThisMonth = usage.aiThisMonth
  const aiTotal = usage.aiTotal
  const hasAi = typeof aiThisMonth === 'number' && typeof aiTotal === 'number'
  const aiEarlier = hasAi ? Math.max(0, aiTotal - aiThisMonth) : 0
  if (hasAi) {
    parts.push(
      {
        key: 'aiThisMonth',
        label: t('staff.usage.labels.aiThisMonth'),
        count: aiThisMonth,
        text: t('staff.usage.aiThisMonth', { count: aiThisMonth }),
        color: 'var(--cat-5)',
      },
      {
        key: 'aiEarlier',
        label: t('staff.usage.labels.aiEarlier'),
        count: aiEarlier,
        text: t('staff.usage.aiEarlier', { count: aiEarlier }),
        color: 'var(--cat-6)',
      },
    )
  }

  const drawn = parts.filter((part) => part.count > 0)
  const signedIn = account.lastSignInAt
    ? t('staff.usage.lastSignIn', {
        date: formatWhen(account.lastSignInAt, i18n.language),
      })
    : t('staff.usage.neverSignedIn')
  const summary = [...parts.map((part) => part.text), signedIn].join('. ')

  const rows = [
    ...parts.map((part) => ({
      key: part.key,
      label: part.label,
      value: number.format(part.count),
      color: part.color,
    })),
    ...(hasAi
      ? [
          {
            key: 'aiTotal',
            label: t('staff.usage.labels.aiTotal'),
            value: number.format(aiTotal),
            color: undefined,
          },
        ]
      : []),
  ]

  return (
    <span className="grid gap-1.5 text-muted-foreground">
      <TooltipProvider delayDuration={200}>
        <Tooltip
          open={open}
          onOpenChange={(next) => {
            setOpen(next)
            if (!next) setActive(undefined)
          }}
        >
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label={summary}
              className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-foreground/15 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
              onClick={() => setOpen((value) => !value)}
              onPointerLeave={() => setActive(undefined)}
            >
              {drawn.map((part) => (
                <span
                  key={part.key}
                  aria-hidden="true"
                  className={cn(
                    'min-w-1 transition-opacity',
                    active && active !== part.key && 'opacity-40',
                  )}
                  style={{
                    flexGrow: part.count,
                    backgroundColor: part.color,
                  }}
                  onPointerEnter={() => setActive(part.key)}
                />
              ))}
            </button>
          </TooltipTrigger>
          <TooltipContent
            side="bottom"
            align="start"
            className="grid min-w-52 gap-1"
          >
            <p className="font-medium text-foreground">
              {t('staff.usage.title')}
            </p>
            {rows.map((row) => (
              <p
                key={row.key}
                className={cn(
                  'grid grid-cols-[0.5rem_minmax(0,1fr)_auto] items-center gap-x-2',
                  active && active !== row.key && row.key !== 'aiTotal'
                    ? 'opacity-60'
                    : 'text-foreground',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'size-2 rounded-full',
                    !row.color && 'bg-muted-foreground',
                  )}
                  style={row.color ? { backgroundColor: row.color } : undefined}
                />
                <span>{row.label}</span>
                <span className="tabular-nums">{row.value}</span>
              </p>
            ))}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <span>{signedIn}</span>
    </span>
  )
}
