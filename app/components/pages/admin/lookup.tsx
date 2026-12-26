import { FormEvent, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'

import { Button } from '~/components/base/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { Hint } from '~/components/base/hint'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { useLookupStaffAccount } from '~/lib/hooks/use-lookup-staff-account'
import { cn } from '~/lib/utils/shadcn'

import { Account } from './account'
import { Referral } from './referral'

export const Lookup = () => {
  const { t } = useTranslation()
  const [searchParameters] = useSearchParams()
  const linkedEmail = searchParameters.get('email')?.trim() ?? ''
  const [email, setEmail] = useState(linkedEmail)
  const { data, setData, mutate, isPending } = useLookupStaffAccount()
  const lookedUp = useRef(false)

  useEffect(() => {
    if (!linkedEmail || lookedUp.current) return
    lookedUp.current = true
    void mutate(linkedEmail)
  }, [linkedEmail, mutate])

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    void mutate(email)
  }

  // Wide screens: the search and the invitation stack on the left, beside the
  // taller account card, instead of the invitation waiting below it. Narrow
  // screens keep search, account, invitation.
  return (
    <div
      className={cn(
        'grid items-start gap-6 [&>*]:min-w-0',
        data && 'xl:grid-cols-2',
      )}
    >
      <div className="contents xl:grid xl:gap-6 [&>*]:min-w-0">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-1">
              {t('staff.lookup.title')}
              <Hint
                label={t('actions.about', { name: t('staff.lookup.title') })}
              >
                {t('staff.lookup.description')}
              </Hint>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"
              onSubmit={onSubmit}
            >
              <div className="grid gap-1.5">
                <Label htmlFor="staff-email">
                  {t('auth.form.email.label')}
                </Label>
                <Input
                  id="staff-email"
                  type="email"
                  autoComplete="off"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder={t('auth.form.email.placeholder')}
                  required
                />
              </div>
              <Button
                type="submit"
                disabled={!email || isPending}
                isLoading={isPending}
              >
                {t('staff.lookup.find')}
              </Button>
            </form>
          </CardContent>
        </Card>
        {data?.referral && (
          <div className="order-2 xl:order-none">
            <Referral referral={data.referral} />
          </div>
        )}
      </div>
      {data && (
        <div className="order-1 xl:order-none">
          <Account
            account={data.account}
            deliveries={data.deliveries}
            onAccount={(account) => setData({ ...data, account })}
            onRefund={(refunded) => setData({ ...data, ...refunded })}
          />
        </div>
      )}
    </div>
  )
}
