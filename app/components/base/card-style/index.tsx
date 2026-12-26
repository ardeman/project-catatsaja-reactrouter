import { Check, Palette } from 'lucide-react'
import { lazy, Suspense, useId } from 'react'
import { useTranslation } from 'react-i18next'

import { PlusNote } from '~/components/base/plus-note'
import { Button } from '~/components/ui/button'
import { Checkbox } from '~/components/ui/checkbox'
import { Label } from '~/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '~/components/ui/popover'
import { cardColors, cardPlusColors } from '~/lib/constants/card-style'
import { usePlan } from '~/lib/hooks/use-plan'
import { TCardStyle } from '~/lib/types/common'
import { cn } from '~/lib/utils/shadcn'

// Loaded when first needed, to keep them out of every page: the animated
// pictures' addresses, and the picker with its search words. Both are stored
// for offline use with the rest of the app.
const AnimatedEmoji = lazy(() => import('./animated-emoji'))
const EmojiPicker = lazy(() => import('./emoji-picker'))

// A card's colour and background emoji, behind its content: the emoji in the
// top corner, clear of the action bar at the bottom. The card needs
// `isolate` so this layer stays above its surface and below its text. On a
// detail page (`isPage`) it covers the whole screen behind the page, softer
// so long text stays easy to read; `main` is isolated for it. The
// emoji never moves there, behind text being read. Its height is
// set (`h-lvh`) because Chrome left `inset-0` alone 16px short of the bottom.
export const CardStyleLayer = (properties: {
  cardStyle?: TCardStyle
  isPage?: boolean
}) => {
  const { cardStyle, isPage = false } = properties
  const { color, emoji, animated } = cardStyle ?? {}
  if (!color && !emoji) return
  // Still on a detail page, behind text being read.
  const isMoving = animated && !isPage
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none inset-0 -z-10 overflow-hidden',
        isPage ? 'fixed h-lvh' : 'absolute',
      )}
    >
      {color && (
        <div
          className={cn('absolute inset-0', isPage && 'opacity-60')}
          style={{ background: `var(--card-${color})` }}
        />
      )}
      {emoji && (
        <span
          className={cn(
            'absolute rotate-12 leading-none opacity-25 select-none dark:opacity-30',
            isPage
              ? 'top-36 right-2 text-[10rem] opacity-15 md:top-28 md:right-8 md:text-[16rem] dark:opacity-20'
              : '-top-3 -right-3 text-[6rem]',
          )}
        >
          {isMoving ? (
            <Suspense fallback={emoji}>
              <AnimatedEmoji
                key={emoji}
                emoji={emoji}
              />
            </Suspense>
          ) : (
            emoji
          )}
        </span>
      )}
    </div>
  )
}

// The action bar's button for choosing a card's colour and emoji.
export const CardStylePicker = (properties: {
  cardStyle?: TCardStyle
  onChange: (cardStyle: TCardStyle) => void
  buttonClassName: string
}) => {
  const { cardStyle = {}, onChange, buttonClassName } = properties
  const { t } = useTranslation()
  const { hasPlus } = usePlan()
  const animatedId = useId()
  const swatchClassName =
    'relative grid size-7 place-items-center overflow-hidden rounded-full border border-border transition-transform enabled:hover:scale-110 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden'
  const swatch = (
    color: NonNullable<TCardStyle['color']>,
    isLocked = false,
  ) => (
    <button
      key={color}
      type="button"
      aria-label={t(`cardStyle.colors.${color}`)}
      title={t(`cardStyle.colors.${color}`)}
      aria-pressed={cardStyle.color === color}
      disabled={isLocked}
      onClick={() => onChange({ ...cardStyle, color })}
      className={swatchClassName}
      style={{
        background: `var(--card-${color})`,
        backgroundPosition: 'center',
      }}
    >
      {cardStyle.color === color && <Check className="size-4" />}
    </button>
  )

  return (
    <div className="flex flex-1 items-center">
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            aria-label={t('actions.cardStyle')}
            title={t('actions.cardStyle')}
            onClick={(event) => event.stopPropagation()}
            className={cn(
              buttonClassName,
              'flex items-center justify-center',
              (cardStyle.color || cardStyle.emoji) && 'text-primary',
            )}
          >
            <Palette />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          collisionPadding={16}
          className="glass-surface grid max-h-(--radix-popover-content-available-height) w-[min(18rem,calc(100vw-2rem))] gap-3 overflow-y-auto overscroll-contain rounded-xl p-3"
        >
          <h2 className="text-sm font-semibold">{t('cardStyle.title')}</h2>
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-xs text-muted-foreground">
              {t('cardStyle.color')}
            </legend>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                aria-label={t('cardStyle.none')}
                title={t('cardStyle.none')}
                aria-pressed={!cardStyle.color}
                onClick={() => onChange({ ...cardStyle, color: undefined })}
                className={cn(swatchClassName, 'bg-background')}
              >
                {!cardStyle.color && <Check className="size-4" />}
              </button>
              {cardColors.map((color) => swatch(color))}
            </div>
            <p className="text-xs text-muted-foreground">{t('plus.onSale')}</p>
            <div className="flex flex-wrap gap-1.5">
              {cardPlusColors.map((color) => swatch(color, !hasPlus))}
            </div>
          </fieldset>
          {/* As tall as the picker, so the popover doesn't move. */}
          <Suspense fallback={<div className="h-58" />}>
            <EmojiPicker
              emoji={cardStyle.emoji}
              isAnimated={!!cardStyle.animated}
              onChange={(emoji) => onChange({ ...cardStyle, emoji })}
            />
          </Suspense>
          <div className="flex items-center justify-between gap-2">
            <Label
              htmlFor={animatedId}
              className="text-xs font-normal"
            >
              {t('cardStyle.animated')}{' '}
              <span className="text-muted-foreground">
                · {t('plus.onSale')}
              </span>
            </Label>
            <Checkbox
              id={animatedId}
              checked={!!cardStyle.animated}
              disabled={!hasPlus && !cardStyle.animated}
              onCheckedChange={(state) =>
                onChange({
                  ...cardStyle,
                  animated: state === true || undefined,
                })
              }
            />
          </div>
          {!hasPlus && <PlusNote>{t('cardStyle.plus')}</PlusNote>}
        </PopoverContent>
      </Popover>
    </div>
  )
}
