import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/base/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { useListStaffAccounts } from '~/lib/hooks/use-list-staff-accounts'

export const Accounts = () => {
  const { t, i18n } = useTranslation()
  const { accounts, nextCursor, loaded, mutate, isPending } =
    useListStaffAccounts()

  useEffect(() => {
    void mutate()
  }, [mutate])

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('staff.accounts.title')}</CardTitle>
        <CardDescription>{t('staff.accounts.description')}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {!loaded && isPending ? (
          <p className="text-sm text-muted-foreground">{t('loading')}</p>
        ) : accounts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('staff.accounts.empty')}
          </p>
        ) : (
          <ul className="grid gap-2">
            {accounts.map((account) => (
              <li
                key={account.uid}
                className="grid gap-0.5 rounded-lg border px-3 py-2 text-sm"
              >
                <p className="font-medium">
                  {account.displayName || account.email}
                </p>
                <p className="text-muted-foreground">{account.email}</p>
                <p className="text-muted-foreground">
                  {account.plan === 'plus' && account.planEndsAt
                    ? t('staff.account.plusUntil', {
                        date: new Intl.DateTimeFormat(i18n.language, {
                          dateStyle: 'medium',
                        }).format(new Date(account.planEndsAt)),
                      })
                    : t('staff.account.plusNone')}
                </p>
              </li>
            ))}
          </ul>
        )}
        {nextCursor && (
          <Button
            type="button"
            variant="secondary"
            disabled={isPending}
            isLoading={isPending}
            onClick={() => void mutate(nextCursor)}
          >
            {t('staff.accounts.more')}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
