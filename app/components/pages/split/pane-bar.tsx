import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/ui/button'
import { navs } from '~/lib/constants/navigation'
import { useUserData } from '~/lib/hooks/use-get-user'
import { cn } from '~/lib/utils/shadcn'
import { pageOfPath } from '~/lib/utils/split-view'

type TPaneBarProperties = {
  path: string
  onOpen: (path: string) => void
  onClose: () => void
}

// Above each pane: the main pages, to choose what it shows, and closing it.
export const PaneBar = (properties: TPaneBarProperties) => {
  const { path, onOpen, onClose } = properties
  const { t } = useTranslation()
  const { data: userData } = useUserData()

  return (
    <div className="flex shrink-0 items-center gap-1 border-b px-2 py-1">
      <nav
        aria-label={t('navigation.menu')}
        className="flex min-w-0 flex-1 gap-1"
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
                'min-w-0 px-2 text-muted-foreground',
                isActive && 'text-foreground [&_svg]:text-primary',
              )}
              onClick={() => onOpen(href)}
            >
              {Icon && <Icon aria-hidden="true" />}
              {/* Only the open page is named, so the bar fits any pane. */}
              <span className={cn(isActive ? 'truncate' : 'sr-only')}>
                {name}
              </span>
            </Button>
          )
        })}
      </nav>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="px-2 text-muted-foreground"
        aria-label={t('split.close')}
        title={t('split.close')}
        onClick={onClose}
      >
        <X />
      </Button>
    </div>
  )
}
