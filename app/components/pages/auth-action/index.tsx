import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'

import { TEmailActionMode } from '~/lib/types/user'

import { ActionFailed } from './action-failed'
import { EmailAction } from './email-action'
import { ResetPassword } from './reset-password'

const emailActionModes = new Set<string>([
  'verifyEmail',
  'verifyAndChangeEmail',
  'recoverEmail',
] satisfies TEmailActionMode[])

const isEmailActionMode = (mode: string | null): mode is TEmailActionMode =>
  !!mode && emailActionModes.has(mode)

// Opened from the links in account emails: Cloudflare redirects Firebase's
// `/__/auth/action` here (README → Account email links).
export const AuthActionPage = () => {
  const { t } = useTranslation()
  const [searchParameters] = useSearchParams()
  const mode = searchParameters.get('mode')
  const oobCode = searchParameters.get('oobCode')

  if (oobCode && mode === 'resetPassword') {
    return (
      <ResetPassword
        key={oobCode}
        oobCode={oobCode}
      />
    )
  }

  if (oobCode && isEmailActionMode(mode)) {
    return (
      <EmailAction
        key={oobCode}
        mode={mode}
        oobCode={oobCode}
      />
    )
  }

  return <ActionFailed description={t('auth.action.incomplete')} />
}
