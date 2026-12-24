import { useTranslation } from 'react-i18next'

import { Input } from '~/components/base/input'
import { Button } from '~/components/ui/button'

import { TSignInAgain } from './type'

// Signing in to the account again before a change that someone holding an
// unlocked device shouldn't make alone: the password, or Google's popup.
export const SignInAgain = ({ update }: { update: TSignInAgain }) => {
  const { t } = useTranslation()
  if (update.needsPassword)
    return (
      <Input
        name="password"
        type="password"
        label={t('encryption.settings.accountPassword')}
        autoComplete="current-password"
        required
      />
    )
  return (
    <div className="grid gap-2">
      <p className="text-sm text-muted-foreground">
        {t('encryption.settings.signInAgainHint')}
      </p>
      {update.hasSignedInAgain ? (
        <p className="text-sm">{t('encryption.settings.signedInAgain')}</p>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="w-fit"
          disabled={update.isPending}
          onClick={() => void update.signInAgain()}
        >
          {t('encryption.settings.signInAgain')}
        </Button>
      )}
    </div>
  )
}
