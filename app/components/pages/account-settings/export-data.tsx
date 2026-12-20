import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { Button } from '~/components/base/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { Hint } from '~/components/base/hint'
import { useEncryptionSession } from '~/lib/hooks/use-encryption-session'
import { useExportData } from '~/lib/hooks/use-export-data'
import { useUserData } from '~/lib/hooks/use-get-user'

// A backup file, decrypted on this device. Trash stays a separate page.
export const ExportData = () => {
  const { t } = useTranslation()
  const { data: userData } = useUserData()
  const encryption = useEncryptionSession()
  const { mutate, isPending } = useExportData()
  const navigate = useNavigate()
  const isUnlockRequired =
    !!userData?.publicKey && encryption.status !== 'unlocked'

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-1">
          {t('settings.export.title')}
          <Hint
            label={t('actions.about', { name: t('settings.export.title') })}
          >
            {t('settings.export.description')}
          </Hint>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        {isUnlockRequired && (
          <p className="text-sm text-muted-foreground">
            {t('settings.export.locked')}
          </p>
        )}
        <Button
          containerClassName="w-full sm:w-fit"
          disabled={isUnlockRequired}
          isLoading={isPending}
          onClick={() => void mutate()}
        >
          {t('settings.export.action')}
        </Button>
        <Button
          variant="outline"
          containerClassName="w-full sm:w-fit"
          onClick={() => navigate('/trash')}
        >
          {t('settings.export.trash')}
        </Button>
      </CardContent>
    </Card>
  )
}
