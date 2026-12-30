import { ArrowLeftRight, ArrowUpDown, X } from 'lucide-react'
import { RefObject } from 'react'
import { useTranslation } from 'react-i18next'

import { Search, SplitMenu } from '~/components/layouts/navbar'
import { Button } from '~/components/ui/button'
import { navs } from '~/lib/constants/navigation'
import { useUserData } from '~/lib/hooks/use-get-user'
import { cn } from '~/lib/utils/shadcn'
import { pageOfPath } from '~/lib/utils/split-view'

type TPaneBarProperties = {
  path: string
  // The bar in the screen's top right corner also has the notifications and
  // the account; the other one, with more room, has the button to swap them.
  isCorner: boolean
  isTall: boolean
  swapRef: RefObject<HTMLButtonElement | null>
  hasSearchShortcut: boolean
  onOpen: (path: string) => void
  onSwap: () => void
  onClose: () => void
}

// Above each pane, in place of the app's menu: the main pages and the search,
// to choose what it shows, swapping the panes and closing it.
export const PaneBar = (properties: TPaneBarProperties) => {
  const {
    path,
    isCorner,
    isTall,
    swapRef,
    hasSearchShortcut,
    onOpen,
    onSwap,
    onClose,
  } = properties
  const { t } = useTranslation()
  const { data: userData } = useUserData()

  return (
    <div className="@container flex h-11 shrink-0 items-center gap-1 border-b px-2">
      <nav
        aria-label={t('navigation.menu')}
        className="flex min-w-0 flex-1 [scrollbar-width:none] gap-1 overflow-x-auto"
      >
        {navs(t, userData?.navOrder).map(({ name, href, icon: Icon }) => {
          const isActive = `/${pageOfPath(path)}` === href
          return (
            <Button
              key={href}
              type="button"
              variant="ghost"
              size="sm"
              title={name}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'shrink-0 px-2 text-muted-foreground',
                isActive && 'text-foreground [&_svg]:text-primary',
              )}
              onClick={() => onOpen(href)}
            >
              {Icon && <Icon aria-hidden="true" />}
              {/* Only the open page is named, so the bar fits any pane. */}
              <span className={cn(isActive ? '@max-sm:sr-only' : 'sr-only')}>
                {name}
              </span>
            </Button>
          )
        })}
      </nav>
      <Search
        isPalette
        isCompact
        hasShortcut={hasSearchShortcut}
        buttonClassName="size-8 shrink-0 border-0 bg-transparent hover:bg-accent dark:bg-transparent"
        onOpenPath={onOpen}
      />
      {isCorner ? (
        <SplitMenu />
      ) : (
        <Button
          ref={swapRef}
          type="button"
          variant="ghost"
          size="sm"
          className="shrink-0 px-2 text-muted-foreground"
          aria-label={t('split.swap')}
          title={t('split.swap')}
          onClick={onSwap}
        >
          {isTall ? <ArrowUpDown /> : <ArrowLeftRight />}
        </Button>
      )}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="shrink-0 px-2 text-muted-foreground"
        aria-label={t('split.close')}
        title={t('split.close')}
        onClick={onClose}
      >
        <X />
      </Button>
    </div>
  )
}
