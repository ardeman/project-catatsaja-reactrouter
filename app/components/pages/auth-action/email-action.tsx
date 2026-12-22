import { Trans, useTranslation } from 'react-i18next'

import { Button } from '~/components/base/button'
import { useApplyActionCode } from '~/lib/hooks/use-apply-action-code'
import { useDocumentTitle } from '~/lib/hooks/use-document-title'
import { useForgotPassword } from '~/lib/hooks/use-forgot-password'

import { ActionCard, ActionChecking, ContinueLink } from './action-card'
import { ActionFailed } from './action-failed'
import { TEmailActionProperties } from './type'

export const EmailAction = (properties: TEmailActionProperties) => {
  const { mode, oobCode } = properties
  const { t } = useTranslation()
  useDocumentTitle(t(`auth.action.${mode}.title`))
  const { data, error, isLoading } = useApplyActionCode(oobCode)
  const {
    mutate: sendResetLink,
    isPending: isSending,
    isSuccess: isSent,
  } = useForgotPassword()

  if (isLoading) {
    return <ActionChecking title={t(`auth.action.${mode}.title`)} />
  }

  if (error || !data) {
    return <ActionFailed description={error ?? t('errors.unknown')} />
  }

  return (
    <ActionCard
      title={t(`auth.action.${mode}.done.title`)}
      description={
        <Trans
          i18nKey={`auth.action.${mode}.done.description`}
          values={{ email: data.email }}
          components={{ span: <strong className="text-foreground" /> }}
        />
      }
      footer={
        <>
          {/* Someone else changed the email: the password may be known too. */}
          {mode === 'recoverEmail' && (
            <Button
              containerClassName="w-full"
              className="w-full"
              disabled={isSending || isSent}
              isLoading={isSending}
              onClick={() => void sendResetLink({ email: data.email })}
            >
              {t('auth.action.recoverEmail.resetPassword')}
            </Button>
          )}
          <ContinueLink
            variant={mode === 'recoverEmail' ? 'outline' : 'default'}
          />
        </>
      }
    />
  )
}
