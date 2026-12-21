import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { Hint } from '~/components/base/hint'
import { Button } from '~/components/ui/button'
import { useGetStaffOverview } from '~/lib/hooks/use-get-staff-overview'
import { useGetStaffOverviewHistory } from '~/lib/hooks/use-get-staff-overview-history'
import { TStaffOverviewDay, TStaffOverviewMetric } from '~/lib/types/staff'
import { cn } from '~/lib/utils/shadcn'

import { MaintenanceSwitch } from './maintenance'
import { OverviewStack } from './overview-bars'
import { OverviewHistoryChart } from './overview-chart'

const sum = (values: (number | undefined)[]) =>
  values.every((value) => typeof value === 'number')
    ? values.reduce((total, value) => total + value, 0)
    : undefined

type TStaffOverviewPart = Exclude<TStaffOverviewMetric, 'accounts' | 'content'>

const dayGetters: Record<
  TStaffOverviewPart,
  (day: TStaffOverviewDay) => number
> = {
  plus: (day) => day.plus,
  withoutPlus: (day) => day.withoutPlus,
  notes: (day) => day.notes,
  tasks: (day) => day.tasks,
  books: (day) => day.finances,
  health: (day) => day.healthLogs,
  ai: (day) => day.ai,
}

// A group's chart stacks its parts, in the order of its bar above.
const metricParts: Record<TStaffOverviewMetric, TStaffOverviewPart[]> = {
  accounts: ['plus', 'withoutPlus'],
  plus: ['plus'],
  withoutPlus: ['withoutPlus'],
  content: ['notes', 'tasks', 'books', 'health'],
  notes: ['notes'],
  tasks: ['tasks'],
  books: ['books'],
  health: ['health'],
  ai: ['ai'],
}

export const Overview = () => {
  const { t, i18n } = useTranslation()
  const { data, isLoading } = useGetStaffOverview(true)
  const [selectedMetric, setSelectedMetric] = useState<TStaffOverviewMetric>()
  const { data: history, isLoading: isHistoryLoading } =
    useGetStaffOverviewHistory(selectedMetric !== undefined)
  const format = new Intl.NumberFormat(i18n.language).format
  const ai = isLoading
    ? '…'
    : typeof data?.ai === 'number'
      ? format(data.ai)
      : '—'
  const accounts = data?.accounts
  const plus =
    typeof accounts === 'number' && typeof data?.plus === 'number'
      ? Math.min(data.plus, accounts)
      : undefined
  const withoutPlus =
    typeof accounts === 'number' && typeof plus === 'number'
      ? accounts - plus
      : undefined

  const toggleMetric = (metric: TStaffOverviewMetric) =>
    setSelectedMetric((current) => (current === metric ? undefined : metric))

  const metricMeta: Record<
    TStaffOverviewMetric,
    { label: string; color: string }
  > = {
    accounts: {
      label: t('staff.overview.accountsAndPlus'),
      color: 'var(--cat-6)',
    },
    plus: { label: t('staff.overview.plus'), color: 'var(--cat-6)' },
    withoutPlus: {
      label: t('staff.account.plusNone'),
      color: 'var(--cat-other)',
    },
    content: { label: t('staff.overview.created'), color: 'var(--cat-1)' },
    notes: { label: t('navigation.notes'), color: 'var(--cat-1)' },
    tasks: { label: t('navigation.tasks'), color: 'var(--cat-2)' },
    books: { label: t('navigation.finances'), color: 'var(--cat-3)' },
    health: { label: t('navigation.health'), color: 'var(--cat-4)' },
    ai: { label: t('staff.overview.ai'), color: 'var(--cat-5)' },
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1">
          {t('staff.overview.title')}
          <Hint label={t('actions.about', { name: t('staff.overview.title') })}>
            {t('staff.overview.description')}
          </Hint>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-5">
        <OverviewStack
          label={t('staff.overview.accountsAndPlus')}
          total={accounts}
          isLoading={isLoading}
          headerKey="accounts"
          selectedKey={selectedMetric}
          onSelect={toggleMetric}
          bars={[
            {
              key: 'plus',
              label: t('staff.overview.plus'),
              value: plus,
              color: 'var(--cat-6)',
            },
            {
              key: 'withoutPlus',
              label: t('staff.account.plusNone'),
              value: withoutPlus,
              color: 'var(--cat-other)',
            },
          ]}
        />
        <OverviewStack
          label={t('staff.overview.created')}
          total={sum([
            data?.notes,
            data?.tasks,
            data?.finances,
            data?.healthLogs,
          ])}
          isLoading={isLoading}
          headerKey="content"
          selectedKey={selectedMetric}
          onSelect={toggleMetric}
          bars={[
            {
              key: 'notes',
              label: t('navigation.notes'),
              value: data?.notes,
              color: 'var(--cat-1)',
            },
            {
              key: 'tasks',
              label: t('navigation.tasks'),
              value: data?.tasks,
              color: 'var(--cat-2)',
            },
            {
              key: 'books',
              label: t('navigation.finances'),
              value: data?.finances,
              color: 'var(--cat-3)',
            },
            {
              key: 'health',
              label: t('navigation.health'),
              value: data?.healthLogs,
              color: 'var(--cat-4)',
            },
          ]}
        />
        <dl className="grid grid-cols-2 gap-3">
          <div>
            <dt className="text-sm text-muted-foreground">
              {t('staff.overview.maintenance')}
            </dt>
            <dd className="mt-1">
              <MaintenanceSwitch />
            </dd>
          </div>
          <div>
            <button
              type="button"
              aria-pressed={selectedMetric === 'ai'}
              onClick={() => toggleMetric('ai')}
              className={cn(
                '-mx-2 -my-1 grid w-full cursor-pointer rounded-lg px-2 py-1 text-left transition-colors hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
                selectedMetric === 'ai' &&
                  'bg-foreground/10 ring-1 ring-foreground/20',
              )}
            >
              <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{ backgroundColor: 'var(--cat-5)' }}
                />
                {t('staff.overview.ai')}
              </dt>
              <dd className="text-2xl font-semibold tabular-nums">{ai}</dd>
            </button>
          </div>
        </dl>
        {selectedMetric && (
          <OverviewHistoryChart
            label={metricMeta[selectedMetric].label}
            series={metricParts[selectedMetric].map((part) => ({
              key: part,
              ...metricMeta[part],
            }))}
            isLoading={isHistoryLoading}
            points={(history?.days ?? []).map((day) => ({
              date: day.date,
              values: metricParts[selectedMetric].map((part) =>
                dayGetters[part](day),
              ),
            }))}
            onClose={() => setSelectedMetric(undefined)}
          />
        )}
        <Button
          asChild
          variant="secondary"
        >
          <Link to="/find-account">{t('staff.overview.findAccount')}</Link>
        </Button>
      </CardContent>
    </Card>
  )
}
