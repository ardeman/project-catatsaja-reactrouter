import { useTranslation } from 'react-i18next'

import { TStaffAccount } from '~/lib/types/staff'

const formatWhen = (value: string, language: string) =>
  new Intl.DateTimeFormat(language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))

export const StaffUsage = (properties: { account: TStaffAccount }) => {
  const { account } = properties
  const { t, i18n } = useTranslation()
  const usage = account.usage

  if (!usage) {
    return (
      <span className="text-muted-foreground">{t('staff.usage.unknown')}</span>
    )
  }

  const signedIn = account.lastSignInAt
    ? t('staff.usage.lastSignIn', {
        date: formatWhen(account.lastSignInAt, i18n.language),
      })
    : t('staff.usage.neverSignedIn')

  return (
    <span className="grid grid-cols-2 gap-x-3 text-muted-foreground">
      <span>{t('staff.usage.notes', { count: usage.notes })}</span>
      <span>{t('staff.usage.tasks', { count: usage.tasks })}</span>
      <span>{t('staff.usage.books', { count: usage.finances })}</span>
      <span>{t('staff.usage.health', { count: usage.healthLogs })}</span>
      {typeof usage.aiThisMonth === 'number' && (
        <span>
          {t('staff.usage.aiThisMonth', { count: usage.aiThisMonth })}
        </span>
      )}
      {typeof usage.aiTotal === 'number' && (
        <span>{t('staff.usage.aiTotal', { count: usage.aiTotal })}</span>
      )}
      <span className="col-span-2">{signedIn}</span>
    </span>
  )
}
