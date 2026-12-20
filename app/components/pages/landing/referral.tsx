import { Gift } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { Button } from '~/components/ui/button'
import { signUpHref } from '~/lib/utils/referral'

export const LandingReferral = ({ inviteCode }: { inviteCode: string }) => {
  const { t } = useTranslation()

  return (
    <section
      aria-labelledby="referral-title"
      className="mx-auto max-w-6xl px-4 py-16 md:px-6 md:py-20"
    >
      <p className="flex items-center gap-2 text-sm font-medium text-primary">
        <Gift className="size-4" />
        {t('landing.referral.eyebrow')}
      </p>
      <h2
        id="referral-title"
        className="mt-3 max-w-2xl text-3xl font-bold tracking-tight text-balance"
      >
        {t('landing.referral.title')}
      </h2>
      <p className="mt-3 max-w-prose text-muted-foreground">
        {t('landing.referral.description')}
      </p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        <li className="glass-surface rounded-xl border p-6">
          <h3 className="font-semibold">
            {t('landing.referral.invitedTitle')}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('landing.referral.invitedDescription')}
          </p>
        </li>
        <li className="glass-surface rounded-xl border p-6">
          <h3 className="font-semibold">
            {t('landing.referral.inviterTitle')}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('landing.referral.inviterDescription')}
          </p>
        </li>
      </ul>
      <Button
        asChild
        size="lg"
        className="glass-surface glass-primary mt-8 border"
      >
        <Link to={signUpHref(inviteCode)}>{t('landing.getStarted')}</Link>
      </Button>
    </section>
  )
}
