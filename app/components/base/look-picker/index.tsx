import { Check } from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

import { looks, TLook } from '~/lib/constants/looks'
import { loadLookPickerFonts } from '~/lib/utils/look'
import { cn } from '~/lib/utils/shadcn'

// Each option is that look's card, so the sample matches the card after the
// style is applied. data-style scopes the look to the sample.
export const LookPicker = ({
  value,
  onChange,
}: {
  value: TLook
  onChange: (value: TLook) => void
}) => {
  const { t } = useTranslation()

  useEffect(() => {
    loadLookPickerFonts()
  }, [])

  return (
    <div
      role="radiogroup"
      aria-label={t('settings.appearance.form.style.selector')}
      className="grid max-h-96 grid-cols-2 gap-3 overflow-y-auto overscroll-contain p-2 sm:grid-cols-3"
    >
      {looks.map((look) => {
        const isSelected = value === look
        return (
          <button
            key={look}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onChange(look)}
            className={cn(
              'relative rounded-xl text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
              isSelected &&
                'ring-2 ring-ring ring-offset-2 ring-offset-background',
            )}
          >
            {isSelected && (
              <span
                aria-hidden
                className="absolute top-1.5 right-1.5 z-10 rounded-full bg-primary p-0.5 text-primary-foreground"
              >
                <Check className="size-3" />
              </span>
            )}
            <span
              data-style={look}
              className="block"
            >
              <span className="look-option-card glass-surface">
                <span
                  aria-hidden
                  className="look-option-mark inline-flex h-7 items-center px-2.5 text-xs font-medium shadow-sm"
                >
                  Aa
                </span>
                <span className="look-option-name text-sm">
                  {t(`settings.appearance.form.style.${look}`)}
                </span>
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
