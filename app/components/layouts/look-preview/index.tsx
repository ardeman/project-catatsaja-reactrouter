import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { PlusInfo } from '~/components/base/plus-info'
import { Button } from '~/components/ui/button'
import { useTheme } from '~/lib/contexts/theme'
import { useUserData } from '~/lib/hooks/use-get-user'
import { usePlan } from '~/lib/hooks/use-plan'
import { useUpdateAppearance } from '~/lib/hooks/use-update-appearance'

// Shown while a free account is trying a Plus look, so they can walk the
// app and then keep it or go back.
export const LookPreview = () => {
  const { t } = useTranslation()
  const { previewStyle, endPreview, setStyle, theme, size } = useTheme()
  const { data: userData } = useUserData()
  const { hasPlus } = usePlan()
  const { mutate } = useUpdateAppearance()
  const [isPlusOpen, setIsPlusOpen] = useState(false)

  // The new-account look step previews a style itself; Continue is what
  // keeps it.
  const isChoosingLook =
    !!userData?.plusTrial && userData.lookOnboardingDone !== true

  if (!previewStyle || isChoosingLook) return null

  const keep = async () => {
    if (!hasPlus) {
      setIsPlusOpen(true)
      return
    }
    setStyle(previewStyle)
    endPreview()
    await mutate({
      theme,
      size,
      language: userData?.language || 'en',
      style: previewStyle,
    })
  }

  return (
    <>
      <div className="glass-surface sticky top-0 z-40 mx-4 mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm md:mx-8">
        <p>
          {t('settings.appearance.form.style.previewing', {
            name: t(`settings.appearance.form.style.${previewStyle}`),
          })}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={endPreview}
          >
            {t('settings.appearance.form.style.back')}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => void keep()}
          >
            {t('settings.appearance.form.style.keep')}
          </Button>
        </div>
      </div>
      <PlusInfo
        open={isPlusOpen}
        setOpen={setIsPlusOpen}
      />
    </>
  )
}
