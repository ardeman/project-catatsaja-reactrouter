import { Search } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Input } from '~/components/ui/input'
import { cardEmojiGroups } from '~/lib/constants/card-style'
import { TCardStyle } from '~/lib/types/common'
import { animatedEmojiUrl } from '~/lib/utils/animated-emoji'
import { matchesWords } from '~/lib/utils/search'
import { cn } from '~/lib/utils/shadcn'
import enWords from '~/localization/locales/en/emojis.json'
import idWords from '~/localization/locales/id/emojis.json'
import { supportedLanguages } from '~/localization/resource'

type TWords = Record<NonNullable<TCardStyle['emoji']>, string>

// Each emoji's name, then more search words. Outside `common.json`, which
// every page loads.
const words: { en: TWords; id: TWords } = { en: enWords, id: idWords }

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
  const { t, i18n } = useTranslation()
  const names = i18n.language === 'id' ? words.id : words.en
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
              words.en[emoji],
              words.id[emoji],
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
                const name = names[emoji].split(',', 1)[0]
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

// `lazy` takes a default export.
export default EmojiPicker
