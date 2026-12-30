import { useRef, useState } from 'react'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/base/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { DatePicker } from '~/components/base/date-picker'
import { StaffUsage } from '~/components/base/staff-usage'
import { TimePicker } from '~/components/base/time-picker'
import { useGetStaff } from '~/lib/hooks/use-get-staff'
import { useSetStaffPlus } from '~/lib/hooks/use-set-staff-plus'
import { TStaffAccount, TStaffDelivery } from '~/lib/types/staff'
import { parseDateInput } from '~/lib/utils/date-input'
import { parseTimeInput } from '~/lib/utils/time-input'

const months = [1, 3, 12] as const

type TEndsForm = {
  endsDate: string
  endsTime: string
}

const formatWhen = (value: string | null, language: string) =>
  value
    ? new Intl.DateTimeFormat(language, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(value))
    : undefined

const endsIso = (date: string, time: string) => {
  if (
    !date ||
    !time ||
    parseDateInput(date, 'YYYY-MM-DD') !== date ||
    parseTimeInput(time) !== time
  )
    return
  const stamp = new Date(`${date}T${time}`)
  if (Number.isNaN(stamp.getTime())) return
  return stamp.toISOString()
}

export const Account = (properties: {
  account: TStaffAccount
  deliveries: TStaffDelivery[]
  onAccount: (account: TStaffAccount) => void
  onRefund: (refunded: {
    account: TStaffAccount
    deliveries: TStaffDelivery[]
  }) => void
}) => {
  const { account, deliveries, onAccount, onRefund } = properties
  const { t, i18n } = useTranslation()
  const { grant, revoke, refund, isPending } = useSetStaffPlus()
  const { data: staff } = useGetStaff()
  // The order whose refund is waiting for a second tap.
  const [refunding, setRefunding] = useState<string>()
  const [now] = useState(() => Date.now())
  const endsFormElement = useRef<HTMLFormElement>(null)
  const endsForm = useForm<TEndsForm>({
    defaultValues: { endsDate: '', endsTime: '' },
  })
  const [endsDate, endsTime] = useWatch({
    control: endsForm.control,
    name: ['endsDate', 'endsTime'],
  })
  const language = i18n.language
  const plusUntil = formatWhen(account.planEndsAt, language)
  const created = formatWhen(account.createdAt, language)
  const whenOrNever = (value: string | null | undefined) =>
    formatWhen(value ?? null, language) ??
    t(value === null ? 'staff.usage.neverSignedIn' : 'staff.account.unknown')
  const hasPlus =
    account.plan === 'plus' &&
    !!account.planEndsAt &&
    new Date(account.planEndsAt).getTime() > now

  const apply = (next: TStaffAccount | undefined) => {
    if (next) onAccount(next)
  }

  const setEnd = () => {
    if (endsFormElement.current && !endsFormElement.current.reportValidity())
      return
    const endsAt = endsIso(
      endsForm.getValues('endsDate'),
      endsForm.getValues('endsTime'),
    )
    if (!endsAt) return
    void grant({ uid: account.uid, endsAt }).then((next) => {
      apply(next)
      if (next) endsForm.reset()
    })
  }

  const confirmRefund = (orderId: string) =>
    void refund({ uid: account.uid, orderId }).then((refunded) => {
      if (!refunded) return
      setRefunding(undefined)
      onRefund(refunded)
    })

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
            <dt className="text-muted-foreground">
              {t(
                hasPlus && plusUntil
                  ? 'staff.account.plusUntil'
                  : 'staff.account.plus',
              )}
            </dt>
            <dd>
              {hasPlus && plusUntil ? plusUntil : t('staff.account.plusNone')}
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
          <div>
            <dt className="text-muted-foreground">
              {t('staff.account.lastAccess')}
            </dt>
            <dd>{whenOrNever(account.lastAccessAt)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">
              {t('staff.account.lastSignIn')}
            </dt>
            <dd>{whenOrNever(account.lastSignInAt)}</dd>
          </div>
          <div className={account.staffRole ? 'sm:col-span-2' : undefined}>
            <dt className="text-muted-foreground">{t('staff.usage.title')}</dt>
            <dd>
              <StaffUsage
                account={account}
                isAccessShown={false}
              />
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
          <FormProvider {...endsForm}>
            <form
              ref={endsFormElement}
              className="flex flex-wrap items-end gap-2.5"
              onSubmit={(event) => {
                event.preventDefault()
                setEnd()
              }}
            >
              <div className="min-w-44 flex-1">
                <DatePicker
                  name="endsDate"
                  label={t('staff.plus.endsOn')}
                  required
                />
              </div>
              <div className="w-36">
                <TimePicker
                  name="endsTime"
                  label={t('staff.plus.time')}
                  required
                />
              </div>
              <Button
                type="submit"
                disabled={!endsDate || !endsTime || isPending}
                isLoading={isPending}
              >
                {t('staff.plus.setEnd')}
              </Button>
            </form>
          </FormProvider>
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
                  {delivery.refundedAt && (
                    <p className="text-muted-foreground">
                      {t('staff.deliveries.refunded', {
                        date: formatWhen(delivery.refundedAt, language),
                      })}
                    </p>
                  )}
                  {staff?.role === 'owner' &&
                    !delivery.refundedAt &&
                    (refunding === delivery.orderId ? (
                      <div className="mt-2 grid gap-2">
                        <p>{t('staff.deliveries.refundConfirm')}</p>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="destructive"
                            disabled={isPending}
                            isLoading={isPending}
                            onClick={() => confirmRefund(delivery.orderId)}
                          >
                            {t('staff.deliveries.refund')}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            disabled={isPending}
                            onClick={() => setRefunding(undefined)}
                          >
                            {t('staff.deliveries.refundCancel')}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        className="mt-2"
                        disabled={isPending}
                        onClick={() => setRefunding(delivery.orderId)}
                      >
                        {t('staff.deliveries.refund')}
                      </Button>
                    ))}
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
