import { useTranslation } from 'react-i18next'

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { Hint } from '~/components/base/hint'
import { useGetStaffAudit } from '~/lib/hooks/use-get-staff-audit'

export const Audit = () => {
  const { t, i18n } = useTranslation()
  const { data: entries, isLoading } = useGetStaffAudit(true)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1">
          {t('staff.audit.title')}
          <Hint label={t('actions.about', { name: t('staff.audit.title') })}>
            {t('staff.audit.description')}
          </Hint>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">{t('loading')}</p>
        ) : (entries ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('staff.audit.empty')}
          </p>
        ) : (
          <ul className="grid gap-2 text-sm">
            {(entries ?? []).map((entry) => (
              <li
                key={entry.id}
                className="rounded-lg border px-3 py-2"
              >
                <p>
                  {t(
                    `staff.audit.actions.${entry.action.replace('.', '')}`,
                    entry.action,
                  )}
                </p>
                <p className="text-muted-foreground">
                  {entry.actorEmail}
                  {entry.targetEmail ? ` · ${entry.targetEmail}` : ''}
                  {entry.createdAt?.seconds
                    ? ` · ${new Intl.DateTimeFormat(i18n.language, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      }).format(new Date(entry.createdAt.seconds * 1000))}`
                    : ''}
                </p>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
