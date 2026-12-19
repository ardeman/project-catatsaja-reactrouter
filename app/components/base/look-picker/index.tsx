import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

import { looks, lookSwatches, TLook } from '~/lib/constants/looks'
import { loadLookPickerFonts } from '~/lib/utils/look'
import { cn } from '~/lib/utils/shadcn'

// The style swatches: each option wears that look's colours, type and corners.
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
      className="grid max-h-80 grid-cols-2 gap-2 overflow-y-auto overscroll-contain p-1 sm:grid-cols-3"
    >
      {looks.map((look) => {
        const swatch = lookSwatches[look]
        const isSelected = value === look
        return (
          <button
            key={look}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onChange(look)}
            className={cn(
              'flex min-h-16 flex-col items-start gap-1.5 border px-2 py-2 text-left text-sm transition-shadow hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
              isSelected && 'ring-2 ring-ring',
            )}
            style={{
              borderRadius: swatch.radius,
              fontFamily: swatch.font,
              background: swatch.background,
              color: swatch.foreground,
              borderColor: swatch.accent,
            }}
          >
            <span
              aria-hidden
              className="inline-flex h-8 items-center px-3 text-xs font-semibold"
              style={{
                borderRadius: swatch.radius,
                background: swatch.button,
                color: swatch.buttonForeground,
                fontFamily: swatch.font,
              }}
            >
              Aa
            </span>
            <span className="leading-tight font-medium">
              {t(`settings.appearance.form.style.${look}`)}
            </span>
          </button>
        )
      })}
    </div>
  )
}
