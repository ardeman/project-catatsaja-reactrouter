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
import { useGetAppConfig } from '~/lib/hooks/use-get-app-config'
import { useGetStaffOverview } from '~/lib/hooks/use-get-staff-overview'

import { OverviewStack } from './overview-bars'

const sum = (values: (number | undefined)[]) =>
  values.every((value) => typeof value === 'number')
    ? values.reduce((total, value) => total + value, 0)
    : undefined

export const Overview = () => {
  const { t, i18n } = useTranslation()
  const { data, isLoading } = useGetStaffOverview(true)
  const { data: config } = useGetAppConfig()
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
          bars={[
            {
              key: 'notes',
              label: t('staff.usage.labels.notes'),
              value: data?.notes,
              color: 'var(--cat-1)',
            },
            {
              key: 'tasks',
              label: t('staff.usage.labels.tasks'),
              value: data?.tasks,
              color: 'var(--cat-2)',
            },
            {
              key: 'books',
              label: t('staff.usage.labels.books'),
              value: data?.finances,
              color: 'var(--cat-3)',
            },
            {
              key: 'health',
              label: t('staff.usage.labels.health'),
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
            <dd className="text-2xl font-semibold">
              {t(
                config.maintenance
                  ? 'staff.overview.maintenanceOn'
                  : 'staff.overview.maintenanceOff',
              )}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              <span
                aria-hidden="true"
                className="size-2 rounded-full"
                style={{ backgroundColor: 'var(--cat-5)' }}
              />
              {t('staff.overview.ai')}
            </dt>
            <dd className="text-2xl font-semibold tabular-nums">{ai}</dd>
          </div>
        </dl>
        <Button
          asChild
          variant="secondary"
        >
          <Link to="/admin">{t('staff.overview.findAccount')}</Link>
        </Button>
      </CardContent>
    </Card>
  )
}
