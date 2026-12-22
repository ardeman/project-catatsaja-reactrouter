import { Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { AuthHeader } from '~/components/base/auth-header'
import { Card, CardContent, CardFooter } from '~/components/base/card'
import { Button as UIButton } from '~/components/ui/button'

import {
  TActionCardProperties,
  TActionCheckingProperties,
  TContinueLinkProperties,
} from './type'

export const ActionCard = (properties: TActionCardProperties) => {
  const { title, description, children, footer } = properties
  return (
    <Card className="relative w-full max-w-md rounded-2xl [&_a]:min-h-[44px] [&_button]:min-h-[44px] [&_input]:h-11 [&_input]:min-h-[44px] [&_input]:text-[max(1rem,16px)] md:[&_input]:text-sm">
      <AuthHeader
        title={title}
        description={description}
        showSize={false}
      />
      {children && <CardContent className="pb-4">{children}</CardContent>}
      {footer && <CardFooter className="grid gap-3">{footer}</CardFooter>}
    </Card>
  )
}

export const ActionChecking = (properties: TActionCheckingProperties) => {
  const { t } = useTranslation()
  return (
    <ActionCard
      title={properties.title}
      description={t('auth.action.checking')}
    >
      <div
        role="status"
        aria-label={t('auth.action.checking')}
        className="flex justify-center py-4"
      >
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    </ActionCard>
  )
}

// Signed-in people are sent on from the sign-in page to their start page.
export const ContinueLink = (properties: TContinueLinkProperties) => {
  const { t } = useTranslation()
  return (
    <UIButton
      asChild
      variant={properties.variant}
      className="w-full"
    >
      <Link to="/auth/sign-in">{t('auth.action.continue')}</Link>
    </UIButton>
  )
}
