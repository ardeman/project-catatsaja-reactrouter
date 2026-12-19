import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/base/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { StaffUsage } from '~/components/base/staff-usage'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { useSetStaffPlus } from '~/lib/hooks/use-set-staff-plus'
import { TStaffAccount, TStaffDelivery } from '~/lib/types/staff'

const months = [1, 3, 12] as const

const formatWhen = (value: string | null, language: string) =>
  value
    ? new Intl.DateTimeFormat(language, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(value))
    : undefined

export const Account = (properties: {
  account: TStaffAccount
  deliveries: TStaffDelivery[]
  onAccount: (account: TStaffAccount) => void
}) => {
  const { account, deliveries, onAccount } = properties
  const { t, i18n } = useTranslation()
  const { grant, revoke, isPending } = useSetStaffPlus()
  const [endsAt, setEndsAt] = useState('')
  const [now] = useState(() => Date.now())
  const language = i18n.language
  const plusUntil = formatWhen(account.planEndsAt, language)
  const created = formatWhen(account.createdAt, language)
  const hasPlus =
    account.plan === 'plus' &&
    !!account.planEndsAt &&
    new Date(account.planEndsAt).getTime() > now

  const apply = (next: TStaffAccount | undefined) => {
    if (next) onAccount(next)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{account.displayName || account.email}</CardTitle>
        <CardDescription>{account.email}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">
              {t('staff.account.created')}
            </dt>
            <dd>{created ?? t('staff.account.unknown')}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">
              {t('staff.account.encryption')}
            </dt>
            <dd>
              {t(
                account.encrypted
                  ? 'staff.account.encrypted'
                  : 'staff.account.plain',
              )}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t('staff.account.plus')}</dt>
            <dd>
              {hasPlus && plusUntil
                ? t('staff.account.plusUntil', { date: plusUntil })
                : t('staff.account.plusNone')}
            </dd>
          </div>
          {account.staffRole && (
            <div>
              <dt className="text-muted-foreground">
                {t('staff.account.role')}
              </dt>
              <dd>{t(`staff.role.${account.staffRole}`)}</dd>
            </div>
          )}
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground">{t('staff.usage.title')}</dt>
            <dd>
              <StaffUsage account={account} />
            </dd>
          </div>
        </dl>
        <div className="grid gap-2">
          <p className="text-sm font-medium">{t('staff.plus.grant')}</p>
          <div className="flex flex-wrap gap-2">
            {months.map((count) => (
              <Button
                key={count}
                type="button"
                variant="secondary"
                disabled={isPending}
                isLoading={isPending}
                onClick={() =>
                  void grant({ uid: account.uid, months: count }).then(apply)
                }
              >
                {t('staff.plus.months', { count })}
              </Button>
            ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
            <div className="grid gap-1.5">
              <Label htmlFor="staff-plus-ends">{t('staff.plus.endsOn')}</Label>
              <Input
                id="staff-plus-ends"
                type="datetime-local"
                value={endsAt}
                onChange={(event) => setEndsAt(event.target.value)}
              />
            </div>
            <Button
              type="button"
              disabled={!endsAt || isPending}
              isLoading={isPending}
              onClick={() =>
                void grant({
                  uid: account.uid,
                  endsAt: new Date(endsAt).toISOString(),
                }).then(apply)
              }
            >
              {t('staff.plus.setEnd')}
            </Button>
          </div>
          {hasPlus && (
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              isLoading={isPending}
              onClick={() => void revoke(account.uid).then(apply)}
            >
              {t('staff.plus.revoke')}
            </Button>
          )}
        </div>
        <div className="grid gap-2">
          <p className="text-sm font-medium">{t('staff.deliveries.title')}</p>
          {deliveries.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t('staff.deliveries.empty')}
            </p>
          ) : (
            <ul className="grid gap-2 text-sm">
              {deliveries.map((delivery) => (
                <li
                  key={delivery.orderId}
                  className="rounded-lg border px-3 py-2"
                >
                  <p>
                    {t('staff.deliveries.months', { count: delivery.months })}
                  </p>
                  <p className="text-muted-foreground">
                    {t('staff.deliveries.paid', {
                      date:
                        formatWhen(delivery.paidAt, language) ??
                        delivery.paidAt,
                    })}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
