import {
  HeartPulse,
  ListTodo,
  LockKeyhole,
  LucideIcon,
  MonitorSmartphone,
  Sparkles,
  StickyNote,
  Wallet,
} from 'lucide-react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { InstallApp } from '~/components/base/install-app'
import { LanguageSelector } from '~/components/base/language-selector'
import { Logo } from '~/components/base/logo'
import { ModeToggle } from '~/components/base/mode-toggle'
import {
  FinancePreview,
  HealthPreview,
  NotePreview,
  TaskPreview,
} from '~/components/base/preview-card'
import { AboutFooter } from '~/components/layouts/about-footer'
import { Button } from '~/components/ui/button'
import { appName } from '~/lib/constants/metadata'
import { useInviteCode } from '~/lib/hooks/use-remember-referral'
import { signUpHref } from '~/lib/utils/referral'

import { LandingReferral } from './referral'
import { LandingStories } from './stories'
import { LandingVideo } from './video'

type TFeature = {
  key: string
  icon: LucideIcon
}

const features: TFeature[] = [
  { key: 'notes', icon: StickyNote },
  { key: 'tasks', icon: ListTodo },
  { key: 'finances', icon: Wallet },
  { key: 'health', icon: HeartPulse },
  { key: 'ai', icon: Sparkles },
  { key: 'private', icon: LockKeyhole },
  { key: 'everywhere', icon: MonitorSmartphone },
]

export const LandingPage = () => {
  const { t } = useTranslation()
  const inviteCode = useInviteCode()
  const createAccountTo = signUpHref(inviteCode)

  return (
    <div className="app-background flex min-h-dvh flex-col">
      <header className="sticky top-0 z-50">
        <div
          aria-hidden="true"
          className="glass-surface pointer-events-none absolute inset-0 -z-10 border-b"
        />
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 md:px-6">
          <Link
            to="/"
            className="mr-auto flex items-center gap-2 font-semibold whitespace-nowrap"
          >
            <Logo className="size-8" />
            {appName}
          </Link>
          <LanguageSelector />
          <ModeToggle />
          {/* Returning users sign in from here; new ones have the hero's button. */}
          <Button
            asChild
            variant="ghost"
            className="hidden sm:inline-flex"
          >
            <Link to={createAccountTo}>{t('landing.getStarted')}</Link>
          </Button>
          <Button
            asChild
            className="glass-surface glass-primary border"
          >
            <Link to="/auth/sign-in">{t('landing.signIn')}</Link>
          </Button>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 md:px-6 md:py-24 lg:grid-cols-2">
          <div className="space-y-6">
            <p className="text-sm font-medium text-primary">
              {t('landing.hero.eyebrow')}
            </p>
            <h1 className="text-4xl font-bold tracking-tight text-balance md:text-5xl">
              {t('landing.hero.title')}
            </h1>
            <p className="max-w-prose text-lg text-muted-foreground">
              <Trans
                i18nKey="landing.hero.description"
                values={{ appName }}
                components={{ span: <span className="text-primary" /> }}
              />
            </p>
            <p className="text-sm text-muted-foreground">
              {t(
                inviteCode
                  ? 'landing.referral.invitedNotice'
                  : 'landing.hero.trial',
              )}
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                asChild
                size="lg"
                className="glass-surface glass-primary border"
              >
                <Link to={createAccountTo}>{t('landing.getStarted')}</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="glass-surface"
              >
                <Link to="/auth/sign-in">{t('landing.signIn')}</Link>
              </Button>
              <InstallApp>
                {({ onClick, label, icon }) => (
                  <Button
                    size="lg"
                    variant="ghost"
                    className="gap-2"
                    onClick={onClick}
                  >
                    {icon}
                    {label}
                  </Button>
                )}
              </InstallApp>
            </div>
          </div>
          {/* Phones: the cards overlap down the page. Wider: two staggered
              columns, note and checklist on the left, health and the finance
              book on the right. */}
          <div className="relative mx-auto h-[61rem] w-full max-w-md sm:h-[36rem] sm:max-w-[35rem]">
            <NotePreview className="absolute top-0 left-0 z-10 -rotate-3 sm:top-12" />
            <HealthPreview className="absolute top-[12.5rem] right-0 z-20 rotate-2 sm:top-0" />
            <FinancePreview className="absolute top-[29rem] left-1 z-30 -rotate-1 sm:top-[16.5rem] sm:right-0 sm:left-auto sm:rotate-1" />
            <TaskPreview className="absolute top-[47rem] right-2 z-40 rotate-1 sm:top-[19rem] sm:right-auto sm:left-0 sm:z-20 sm:-rotate-2" />
          </div>
        </section>

        <LandingStories />

        <LandingVideo />

        <LandingReferral inviteCode={inviteCode} />

        <section
          aria-labelledby="features-title"
          className="border-t border-border/40 bg-background/40"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 md:px-6 md:py-20">
            <h2
              id="features-title"
              className="max-w-2xl text-3xl font-bold tracking-tight text-balance"
            >
              {t('landing.features.title')}
            </h2>
            <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ key, icon: Icon }) => (
                <li
                  key={key}
                  className="glass-surface rounded-xl border p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex size-10 items-center justify-center rounded-lg bg-primary/15 text-primary">
                      <Icon className="size-5" />
                    </span>
                  </div>
                  <h3 className="mt-4 font-semibold">
                    {t(`landing.features.${key}.title`)}
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t(`landing.features.${key}.description`)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 text-center md:px-6 md:py-20">
          <h2 className="text-3xl font-bold tracking-tight text-balance">
            {t('landing.cta.title')}
          </h2>
          <p className="mx-auto mt-3 max-w-prose text-muted-foreground">
            {t('landing.cta.description')}
          </p>
          <Button
            asChild
            size="lg"
            className="glass-surface glass-primary mt-6 border"
          >
            <Link to={createAccountTo}>{t('landing.getStarted')}</Link>
          </Button>
        </section>
      </main>

      <AboutFooter />
    </div>
  )
}
