import { FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/base/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { useLookupStaffAccount } from '~/lib/hooks/use-lookup-staff-account'

import { Account } from './account'

export const Lookup = () => {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const { data, setData, mutate, isPending } = useLookupStaffAccount()

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    void mutate(email)
  }

  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{t('staff.lookup.title')}</CardTitle>
          <CardDescription>{t('staff.lookup.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"
            onSubmit={onSubmit}
          >
            <div className="grid gap-1.5">
              <Label htmlFor="staff-email">{t('auth.form.email.label')}</Label>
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
      {data && (
        <Account
          account={data.account}
          deliveries={data.deliveries}
          onAccount={(account) => setData({ ...data, account })}
        />
      )}
    </div>
  )
}
