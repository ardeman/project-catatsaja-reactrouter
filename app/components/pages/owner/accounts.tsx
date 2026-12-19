import { CircleUser } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { Button } from '~/components/base/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { Hint } from '~/components/base/hint'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/base/select'
import { StaffUsage } from '~/components/base/staff-usage'
import { Avatar, AvatarFallback, AvatarImage } from '~/components/ui/avatar'
import { Label } from '~/components/ui/label'
import { useListStaffAccounts } from '~/lib/hooks/use-list-staff-accounts'
import { TStaffAccount, TStaffAccountSort } from '~/lib/types/staff'
import { cn } from '~/lib/utils/shadcn'

const sorts: TStaffAccountSort[] = [
  'newest',
  'oldest',
  'name',
  'email',
  'recent',
]

const plusEnd = (account: TStaffAccount, now: number) => {
  if (account.plan !== 'plus' || !account.planEndsAt) return
  const ends = new Date(account.planEndsAt)
  if (Number.isNaN(ends.getTime()) || ends.getTime() <= now) return
  return ends
}

export const Accounts = () => {
  const { t, i18n } = useTranslation()
  const { accounts, nextCursor, loaded, mutate, isPending } =
    useListStaffAccounts()
  const [now] = useState(() => Date.now())
  const [sort, setSort] = useState<TStaffAccountSort>('newest')

  useEffect(() => {
    void mutate({ sort })
  }, [mutate, sort])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1">
          {t('staff.accounts.title')}
          <Hint label={t('actions.about', { name: t('staff.accounts.title') })}>
            {t('staff.accounts.description')}
          </Hint>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="staff-accounts-sort">
            {t('staff.accounts.sort')}
          </Label>
          <Select
            value={sort}
            disabled={isPending}
            onValueChange={(next) => {
              if (sorts.includes(next as TStaffAccountSort))
                setSort(next as TStaffAccountSort)
            }}
          >
            <SelectTrigger
              id="staff-accounts-sort"
              className="w-full sm:w-64"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {sorts.map((option) => (
                  <SelectItem
                    key={option}
                    value={option}
                  >
                    {t(`staff.accounts.sorts.${option}`)}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        {!loaded && isPending ? (
          <p className="text-sm text-muted-foreground">{t('loading')}</p>
        ) : accounts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('staff.accounts.empty')}
          </p>
        ) : (
          <ul className="divide-y overflow-hidden rounded-lg border">
            {accounts.map((account) => {
              const name = account.displayName || account.email
              const ends = plusEnd(account, now)
              return (
                <li key={account.uid}>
                  <Link
                    to={`/admin?email=${encodeURIComponent(account.email)}`}
                    className="grid gap-1.5 px-3 py-2.5 text-sm hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden focus-visible:ring-inset"
                  >
                    <span className="flex items-center gap-3">
                      <Avatar className="size-9 shrink-0">
                        <AvatarImage src={account.photoURL} />
                        <AvatarFallback>
                          <CircleUser className="size-5" />
                        </AvatarFallback>
                      </Avatar>
                      <span className="grid min-w-0 flex-1">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate font-medium">{name}</span>
                          {account.staffRole && (
                            <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                              {t(`staff.role.${account.staffRole}`)}
                            </span>
                          )}
                        </span>
                        {account.displayName && (
                          <span className="truncate text-muted-foreground">
                            {account.email}
                          </span>
                        )}
                      </span>
                      <span
                        className={cn(
                          'shrink-0 text-right text-xs',
                          ends
                            ? 'font-medium text-foreground'
                            : 'text-muted-foreground',
                        )}
                      >
                        {ends
                          ? t('staff.account.plusUntil', {
                              date: new Intl.DateTimeFormat(i18n.language, {
                                dateStyle: 'medium',
                              }).format(ends),
                            })
                          : t('staff.account.plusNone')}
                      </span>
                    </span>
                    <span className="pl-12 text-xs">
                      <StaffUsage account={account} />
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
        {nextCursor && (
          <Button
            type="button"
            variant="secondary"
            disabled={isPending}
            isLoading={isPending}
            onClick={() => void mutate({ cursor: nextCursor, sort })}
          >
            {t('staff.accounts.more')}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
