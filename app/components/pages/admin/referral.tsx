import { CircleUser, Search } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { Button } from '~/components/base/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { Segmented } from '~/components/base/segmented'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/base/select'
import { Avatar, AvatarFallback, AvatarImage } from '~/components/ui/avatar'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import {
  staffAccountPageSizes,
  TStaffAccountPageSize,
  TStaffReferral,
} from '~/lib/types/staff'
import { cn } from '~/lib/utils/shadcn'

type TRewardFilter = 'all' | 'rewarded' | 'waiting'

const defaultPageSize: TStaffAccountPageSize = 5

const rupiah = (language: string, amount: number) =>
  new Intl.NumberFormat(language, {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)

export const Referral = ({ referral }: { referral: TStaffReferral }) => {
  const { t, i18n } = useTranslation()
  const language = i18n.language
  const [query, setQuery] = useState('')
  const [rewardFilter, setRewardFilter] = useState<TRewardFilter>('all')
  const [pageSize, setPageSize] =
    useState<TStaffAccountPageSize>(defaultPageSize)
  const [shownCount, setShownCount] = useState<number>(defaultPageSize)
  const [sharesShown, setSharesShown] = useState<number>(defaultPageSize)
  const rewardLabel = (isRewarded: boolean) =>
    t(isRewarded ? 'staff.referral.rewarded' : 'staff.referral.waiting')

  const needle = query.trim().toLowerCase()
  const matches = referral.invited.filter(
    (person) =>
      (rewardFilter === 'all' ||
        rewardFilter === (person.rewarded ? 'rewarded' : 'waiting')) &&
      (!needle ||
        person.email.toLowerCase().includes(needle) ||
        person.displayName.toLowerCase().includes(needle)),
  )
  const filter = (apply: () => void) => {
    apply()
    setShownCount(pageSize)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('staff.referral.title')}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">
              {t('staff.referral.invitedBy')}
            </dt>
            <dd className="break-all">
              {referral.invitedBy
                ? `${referral.invitedBy.email || t('staff.referral.deleted')} · ${rewardLabel(referral.invitedBy.rewarded)}`
                : t('staff.referral.nobody')}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">
              {t('staff.referral.code')}
            </dt>
            <dd className="font-mono">
              {referral.code ?? t('staff.referral.noCode')}
            </dd>
          </div>
        </dl>
        <dl className="grid grid-cols-3 gap-2 text-sm">
          {(['holding', 'payable', 'paid'] as const).map((key) => (
            <div key={key}>
              <dt className="text-muted-foreground">
                {t(`staff.referral.${key}`)}
              </dt>
              <dd className="tabular-nums">
                {rupiah(language, referral[key])}
              </dd>
            </div>
          ))}
        </dl>

        <div className="grid gap-3">
          <div className="grid gap-1">
            <p className="text-sm font-medium">
              {t('staff.referral.invitedTitle')}
            </p>
            <p className="text-sm text-muted-foreground">
              {t('staff.referral.invited', { count: referral.invited.length })}
            </p>
          </div>
          {referral.invited.length > 0 && (
            <>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="relative min-w-0 flex-1">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    type="search"
                    value={query}
                    onChange={(event) =>
                      filter(() => setQuery(event.target.value))
                    }
                    placeholder={t('staff.referral.search')}
                    aria-label={t('staff.referral.search')}
                    autoComplete="off"
                    className="pl-8"
                  />
                </div>
                <div className="grid gap-1.5 sm:w-28">
                  <Label htmlFor="staff-referral-page-size">
                    {t('staff.accounts.pageSize')}
                  </Label>
                  <Select
                    value={String(pageSize)}
                    onValueChange={(next) => {
                      const size = Number(next) as TStaffAccountPageSize
                      if (!staffAccountPageSizes.includes(size)) return
                      setPageSize(size)
                      setShownCount(size)
                    }}
                  >
                    <SelectTrigger
                      id="staff-referral-page-size"
                      className="w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {staffAccountPageSizes.map((option) => (
                          <SelectItem
                            key={option}
                            value={String(option)}
                          >
                            {option}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Segmented
                label={t('staff.referral.rewardFilter')}
                value={rewardFilter}
                options={[
                  { value: 'all', label: t('staff.referral.all') },
                  {
                    value: 'rewarded',
                    label: t('staff.referral.rewardedShort'),
                  },
                  { value: 'waiting', label: t('staff.referral.waitingShort') },
                ]}
                onChange={(next) => filter(() => setRewardFilter(next))}
              />
              {matches.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t('staff.referral.noMatch')}
                </p>
              ) : (
                <ul className="divide-y overflow-hidden rounded-lg border">
                  {matches.slice(0, shownCount).map((person) => (
                    <li
                      key={person.uid}
                      className="text-sm hover:bg-muted/60"
                    >
                      <Link
                        to={`/find-account?email=${encodeURIComponent(person.email)}`}
                        className="flex min-w-0 items-center gap-3 rounded-sm px-3 py-2.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                      >
                        <Avatar className="size-9 shrink-0">
                          <AvatarImage src={person.photoURL} />
                          <AvatarFallback>
                            <CircleUser className="size-5" />
                          </AvatarFallback>
                        </Avatar>
                        <span className="grid min-w-0 flex-1">
                          <span className="truncate font-medium">
                            {person.displayName ||
                              person.email ||
                              t('staff.referral.deleted')}
                          </span>
                          {person.displayName && (
                            <span className="truncate text-muted-foreground">
                              {person.email}
                            </span>
                          )}
                        </span>
                        <span
                          className={cn(
                            'shrink-0 text-right text-xs',
                            person.rewarded
                              ? 'font-medium text-foreground'
                              : 'text-muted-foreground',
                          )}
                        >
                          {rewardLabel(person.rewarded)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {matches.length > shownCount && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShownCount(shownCount + pageSize)}
                >
                  {t('staff.accounts.more')}
                </Button>
              )}
            </>
          )}
        </div>

        {referral.shares.length > 0 && (
          <div className="grid gap-3">
            <p className="text-sm font-medium">{t('staff.referral.shares')}</p>
            <ul className="grid gap-2 text-sm">
              {referral.shares.slice(0, sharesShown).map((share) => (
                <li
                  key={share.orderId}
                  className="rounded-lg border px-3 py-2"
                >
                  <p>
                    {rupiah(language, share.share)} ·{' '}
                    {t(`staff.referrals.status.${share.status}`)}
                  </p>
                  <p className="break-all text-muted-foreground">
                    {t('staff.referrals.buyer', {
                      email: share.buyerEmail || t('staff.referral.deleted'),
                      months: share.months,
                    })}
                  </p>
                </li>
              ))}
            </ul>
            {referral.shares.length > sharesShown && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setSharesShown(sharesShown + defaultPageSize)}
              >
                {t('staff.accounts.more')}
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
