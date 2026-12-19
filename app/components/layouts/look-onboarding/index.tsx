import { Monitor, Moon, Sun } from 'lucide-react'
import { ReactNode, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useRevalidator } from 'react-router'

import { readUserProfileFromServer } from '~/apis/firestore/user'
import { Button } from '~/components/base/button'
import { ChoiceCards } from '~/components/base/choice-cards'
import { LookPicker } from '~/components/base/look-picker'
import { isLook, TLook } from '~/lib/constants/looks'
import { Theme, useTheme } from '~/lib/contexts/theme'
import { useFinishLookOnboarding } from '~/lib/hooks/use-finish-look-onboarding'
import { useUserData } from '~/lib/hooks/use-get-user'
import { usePlan } from '~/lib/hooks/use-plan'
import { useUpdateAppearance } from '~/lib/hooks/use-update-appearance'

const themeIcons = { light: Sun, dark: Moon, system: Monitor }

// A profile made in the last few minutes may still be waiting for the
// server to grant the Plus trial.
const isFreshAccount = (createdAt?: { seconds: number }) =>
  !!createdAt && Date.now() - createdAt.seconds * 1000 < 15 * 60_000

// New accounts get three days of Plus, then choose a look before the app.
export const LookOnboarding = ({ children }: { children: ReactNode }) => {
  const { t } = useTranslation()
  const { data: userData } = useUserData()
  const { hasPlus } = usePlan()
  const { theme, size, setTheme, setStyle, startPreview, endPreview } =
    useTheme()
  const { mutate } = useUpdateAppearance()
  const finish = useFinishLookOnboarding()
  const { revalidate } = useRevalidator()
  const [chosenStyle, setChosenStyle] = useState<TLook>()
  const [chosenTheme, setChosenTheme] = useState<Theme>()
  const [isSaving, setIsSaving] = useState(false)

  const shouldChooseLook =
    !!userData?.plusTrial && userData.lookOnboardingDone !== true
  const isWaitingForTrial =
    !!userData &&
    !shouldChooseLook &&
    userData.lookOnboardingDone !== true &&
    !userData.plan &&
    isFreshAccount(userData.createdAt)
  const style =
    chosenStyle ?? (isLook(userData?.style) ? userData.style : 'default')
  const lookTheme = chosenTheme ?? userData?.theme ?? theme

  useEffect(() => {
    if (!isWaitingForTrial) return
    let isStopped = false
    const started = Date.now()
    const tick = async () => {
      await readUserProfileFromServer()
      if (!isStopped) void revalidate()
    }
    void tick()
    const timer = setInterval(() => {
      if (Date.now() - started > 20_000) {
        clearInterval(timer)
        return
      }
      void tick()
    }, 1000)
    return () => {
      isStopped = true
      clearInterval(timer)
    }
  }, [isWaitingForTrial, revalidate])

  if (!userData || !shouldChooseLook) return children

  const chooseStyle = (next: TLook) => {
    setChosenStyle(next)
    if (next === 'default') {
      endPreview()
      setStyle('default')
      return
    }
    startPreview(next)
  }

  const chooseTheme = (next: Theme) => {
    setChosenTheme(next)
    setTheme(next)
  }

  const continueOn = async () => {
    setIsSaving(true)
    const language = userData.language ?? 'en'
    const saved = await mutate({
      theme: lookTheme,
      size: userData.size ?? size,
      language,
      style: hasPlus ? style : 'default',
    })
    if (!saved) {
      setIsSaving(false)
      return
    }
    endPreview()
    if (hasPlus) setStyle(style)
    const finished = await finish()
    setIsSaving(false)
    if (!finished) return
  }

  return (
    <div className="flex flex-1 items-start justify-center p-4 md:items-center md:p-8">
      <section className="glass-surface grid w-full max-w-lg gap-5 rounded-2xl border p-6">
        <div className="grid gap-2">
          <h1 className="text-2xl font-semibold">
            {t('onboarding.look.title')}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t('onboarding.look.description')}
          </p>
        </div>
        <ChoiceCards<Theme>
          label={t('settings.appearance.form.theme.selector')}
          value={lookTheme}
          onChange={chooseTheme}
          className="grid-cols-3"
          options={(['light', 'dark', 'system'] as const).map((value) => {
            const Icon = themeIcons[value]
            return {
              value,
              label: t(`settings.appearance.form.theme.${value}`),
              visual: <Icon className="size-5" />,
            }
          })}
        />
        <div className="grid gap-2">
          <p className="text-sm font-medium">
            {t('settings.appearance.form.style.selector')}
          </p>
          <LookPicker
            value={style}
            onChange={chooseStyle}
          />
        </div>
        <Button
          isLoading={isSaving}
          onClick={() => void continueOn()}
        >
          {t('onboarding.look.continue')}
        </Button>
      </section>
    </div>
  )
}
