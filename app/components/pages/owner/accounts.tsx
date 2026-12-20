import { CircleUser, LockKeyhole, LockKeyholeOpen, Search } from 'lucide-react'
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/base/tooltip'
import { Avatar, AvatarFallback, AvatarImage } from '~/components/ui/avatar'
import { Button as IconButton } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { useListStaffAccounts } from '~/lib/hooks/use-list-staff-accounts'
import {
  staffAccountPageSizes,
  TStaffAccount,
  TStaffAccountPageSize,
  TStaffAccountSort,
} from '~/lib/types/staff'
import { cn } from '~/lib/utils/shadcn'

const sorts: TStaffAccountSort[] = [
  'priority',
  'newest',
  'oldest',
  'name',
  'email',
  'recent',
  'plus',
  'usage',
]

const defaultPageSize: TStaffAccountPageSize = 5

const plusEnd = (account: TStaffAccount, now: number) => {
  if (account.plan !== 'plus' || !account.planEndsAt) return
  const ends = new Date(account.planEndsAt)
  if (Number.isNaN(ends.getTime()) || ends.getTime() <= now) return
  return ends
}

// Icon only: the words show on hover, focus, or tap.
const EncryptionMark = ({ encrypted }: { encrypted: boolean }) => {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const label = t(
    encrypted ? 'staff.accounts.encryptionOn' : 'staff.accounts.encryptionOff',
  )
  const Icon = encrypted ? LockKeyhole : LockKeyholeOpen

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip
        open={open}
        onOpenChange={setOpen}
      >
        <TooltipTrigger asChild>
          <IconButton
            type="button"
            variant="ghost"
            size="icon"
            className={cn(
              'size-7 shrink-0',
              encrypted ? 'text-foreground' : 'text-muted-foreground',
            )}
            aria-label={label}
            title={label}
            onClick={() => setOpen((value) => !value)}
          >
            <Icon className="size-4" />
          </IconButton>
        </TooltipTrigger>
        <TooltipContent className="text-sm leading-snug">
          {label}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

export const Accounts = () => {
  const { t, i18n } = useTranslation()
  const { accounts, nextCursor, loaded, mutate, isPending } =
    useListStaffAccounts()
  const [now] = useState(() => Date.now())
  const [sort, setSort] = useState<TStaffAccountSort>('priority')
  const [pageSize, setPageSize] =
    useState<TStaffAccountPageSize>(defaultPageSize)
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')

  // Each search reads every account on the server, so wait for a pause.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 400)
    return () => clearTimeout(timer)
  }, [query])

  useEffect(() => {
    void mutate({ sort, limit: pageSize, search: search || undefined })
  }, [mutate, pageSize, search, sort])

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
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('staff.accounts.search')}
            aria-label={t('staff.accounts.search')}
            autoComplete="off"
            maxLength={100}
            className="pl-8"
          />
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="grid min-w-0 flex-1 gap-1.5">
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
                className="w-full min-w-0 overflow-hidden"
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
          <div className="grid gap-1.5 sm:w-28">
            <Label htmlFor="staff-accounts-page-size">
              {t('staff.accounts.pageSize')}
            </Label>
            <Select
              value={String(pageSize)}
              disabled={isPending}
              onValueChange={(next) => {
                const size = Number(next)
                if (
                  staffAccountPageSizes.includes(size as TStaffAccountPageSize)
                )
                  setPageSize(size as TStaffAccountPageSize)
              }}
            >
              <SelectTrigger
                id="staff-accounts-page-size"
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
        {!loaded && isPending ? (
          <p className="text-sm text-muted-foreground">{t('loading')}</p>
        ) : accounts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t(search ? 'staff.accounts.noMatch' : 'staff.accounts.empty')}
          </p>
        ) : (
          <ul className="divide-y overflow-hidden rounded-lg border">
            {accounts.map((account) => {
              const name = account.displayName || account.email
              const ends = plusEnd(account, now)
              return (
                <li
                  key={account.uid}
                  className="grid gap-1.5 px-3 py-2.5 text-sm hover:bg-muted/60"
                >
                  <div className="flex items-center gap-1">
                    <Link
                      to={`/find-account?email=${encodeURIComponent(account.email)}`}
                      className="flex min-w-0 flex-1 items-center gap-3 rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                    >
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
                          ? t('staff.account.plusUntilNamed', {
                              date: new Intl.DateTimeFormat(i18n.language, {
                                dateStyle: 'medium',
                              }).format(ends),
                            })
                          : t('staff.account.plusNone')}
                      </span>
                    </Link>
                    <EncryptionMark encrypted={account.encrypted} />
                  </div>
                  <div className="pl-12 text-xs">
                    <StaffUsage account={account} />
                  </div>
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
            onClick={() =>
              void mutate({
                cursor: nextCursor,
                seen: accounts.map((account) => account.uid),
                sort,
                limit: pageSize,
                search: search || undefined,
              })
            }
          >
            {t('staff.accounts.more')}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
