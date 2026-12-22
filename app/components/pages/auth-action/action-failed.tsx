import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { Button as UIButton } from '~/components/ui/button'
import { useDocumentTitle } from '~/lib/hooks/use-document-title'

import { ActionCard, ContinueLink } from './action-card'
import { TActionFailedProperties } from './type'

export const ActionFailed = (properties: TActionFailedProperties) => {
  const { description, canRequestNew } = properties
  const { t } = useTranslation()
  useDocumentTitle(t('auth.action.failed'))
  return (
    <ActionCard
      title={t('auth.action.failed')}
      description={description}
      footer={
        <>
          {canRequestNew && (
            <UIButton
              asChild
              className="w-full"
            >
              <Link to="/auth/forgot-password">
                {t('auth.action.resetPassword.requestNew')}
              </Link>
            </UIButton>
          )}
          <ContinueLink variant={canRequestNew ? 'outline' : 'default'} />
        </>
      }
    />
  )
}
