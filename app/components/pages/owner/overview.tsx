import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { Button } from '~/components/ui/button'
import { useGetAppConfig } from '~/lib/hooks/use-get-app-config'
import { useGetStaffOverview } from '~/lib/hooks/use-get-staff-overview'

export const Overview = () => {
  const { t } = useTranslation()
  const { data, isLoading } = useGetStaffOverview(true)
  const { data: config } = useGetAppConfig()

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('staff.overview.title')}</CardTitle>
        <CardDescription>{t('staff.overview.description')}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <dl className="grid gap-3 sm:grid-cols-3">
          <div>
            <dt className="text-sm text-muted-foreground">
              {t('staff.overview.accounts')}
            </dt>
            <dd className="text-2xl font-semibold">
              {isLoading ? '…' : (data?.accounts ?? '—')}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">
              {t('staff.overview.plus')}
            </dt>
            <dd className="text-2xl font-semibold">
              {isLoading ? '…' : (data?.plus ?? '—')}
            </dd>
          </div>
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
