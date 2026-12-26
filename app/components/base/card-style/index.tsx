import { Check, Palette, Search } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { PlusNote } from '~/components/base/plus-note'
import { Button } from '~/components/ui/button'
import { Checkbox } from '~/components/ui/checkbox'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '~/components/ui/popover'
import {
  cardColors,
  cardEmojiGroups,
  cardPlusColors,
} from '~/lib/constants/card-style'
import { usePlan } from '~/lib/hooks/use-plan'
import { TCardStyle } from '~/lib/types/common'
import { animatedEmojiUrl } from '~/lib/utils/animated-emoji'
import { matchesWords } from '~/lib/utils/search'
import { cn } from '~/lib/utils/shadcn'
import { supportedLanguages } from '~/localization/resource'

// A card's emoji as its animated picture. The still emoji shows until the
// picture has loaded, so also offline, and for people who prefer reduced
// motion.
const AnimatedEmoji = (properties: { emoji: string; url: string }) => {
  const { emoji, url } = properties
  const [isLoaded, setIsLoaded] = useState(false)
  return (
    <>
      <span className={cn(isLoaded && 'hidden motion-reduce:inline')}>
        {emoji}
      </span>
      <img
        src={url}
        alt=""
        loading="lazy"
        onLoad={() => setIsLoaded(true)}
        className={cn(
          'size-[1em] max-w-none motion-reduce:hidden',
          !isLoaded && 'invisible absolute inset-0',
        )}
      />
    </>
  )
}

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
  // Still on a detail page, behind text being read.
  const url = emoji && animated && !isPage ? animatedEmojiUrl(emoji) : undefined
  if (!color && !emoji) return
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
          {url ? (
            <AnimatedEmoji
              key={url}
              emoji={emoji}
              url={url}
            />
          ) : (
            emoji
          )}
        </span>
      )}
    </div>
  )
}

// The background emojis by category, with a search field: by name or related
// words in either language, whichever one the app is shown in. Kept inside the
// popover, so the search starts empty each time it opens. While the card's
// emoji is animated, only those with an animated picture are listed.
const EmojiPicker = (properties: {
  emoji: TCardStyle['emoji']
  isAnimated: boolean
  onChange: (emoji: TCardStyle['emoji']) => void
}) => {
  const { emoji: chosen, isAnimated, onChange } = properties
  const { t } = useTranslation()
  const id = useId()
  const [query, setQuery] = useState('')
  const search = query.trim()
  // Only the categories with something to show.
  const groups = (
    Object.keys(cardEmojiGroups) as (keyof typeof cardEmojiGroups)[]
  )
    .map((key) => ({
      key,
      emojis: (
        [...cardEmojiGroups[key]] as NonNullable<TCardStyle['emoji']>[]
      ).filter(
        (emoji) =>
          (!isAnimated || !!animatedEmojiUrl(emoji)) &&
          matchesWords(
            [
              emoji,
              ...supportedLanguages.map((lng) =>
                t(`cardStyle.emojis.${emoji}`, { lng }),
              ),
              ...supportedLanguages.map((lng) =>
                t(`cardStyle.groups.${key}`, { lng }),
              ),
            ].join(' '),
            search,
          ),
      ),
    }))
    .filter(({ emojis }) => emojis.length > 0)

  return (
    <fieldset className="grid min-w-0 gap-2">
      <legend className="mb-2 text-xs text-muted-foreground">
        {t('cardStyle.emoji')}
      </legend>
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('cardStyle.search')}
          aria-label={t('cardStyle.search')}
          autoComplete="off"
          className="pl-8"
        />
      </div>
      {/* A fixed height, so the popover doesn't move while searching. */}
      <div className="-m-1 h-40 overflow-y-auto overscroll-contain p-1">
        {!search && (
          <div className="grid grid-cols-8 gap-1">
            <button
              type="button"
              aria-label={t('cardStyle.none')}
              title={t('cardStyle.none')}
              aria-pressed={!chosen}
              onClick={() => onChange(undefined)}
              className={cn(
                'grid aspect-square place-items-center rounded-md text-muted-foreground hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
                !chosen && 'bg-accent ring-1 ring-primary',
              )}
            >
              <span className="text-xs">∅</span>
            </button>
          </div>
        )}
        {groups.map(({ key, emojis }) => (
          <div
            key={key}
            role="group"
            aria-labelledby={`${id}-${key}`}
            className="mt-3 first:mt-0"
          >
            <h3
              id={`${id}-${key}`}
              className="mb-1 text-xs text-muted-foreground"
            >
              {t(`cardStyle.groups.${key}`)}
            </h3>
            <div className="grid grid-cols-8 gap-1">
              {emojis.map((emoji) => {
                const name = t(`cardStyle.emojis.${emoji}`).split(',', 1)[0]
                return (
                  <button
                    key={emoji}
                    type="button"
                    aria-label={name}
                    title={name}
                    aria-pressed={chosen === emoji}
                    onClick={() => onChange(emoji)}
                    className={cn(
                      'grid aspect-square place-items-center rounded-md text-lg hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
                      chosen === emoji && 'bg-accent ring-1 ring-primary',
                    )}
                  >
                    {emoji}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
        <p
          role="status"
          className="text-center text-sm wrap-anywhere text-muted-foreground"
        >
          {groups.length === 0 && t('cardStyle.nothing', { query: search })}
        </p>
      </div>
    </fieldset>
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
          <EmojiPicker
            emoji={cardStyle.emoji}
            isAnimated={!!cardStyle.animated}
            onChange={(emoji) => onChange({ ...cardStyle, emoji })}
          />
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
