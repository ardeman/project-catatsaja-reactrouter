import { TFunction } from 'i18next'
import {
  Bug,
  Columns2,
  Crown,
  Settings,
  Shield,
  Trash2,
  UserPlus,
} from 'lucide-react'

import { readStartPage } from '~/lib/constants/navigation'
import { TMenu } from '~/lib/types/common'
import { TStaffResponse } from '~/lib/types/staff'
import { TUserResponse } from '~/lib/types/user'
import { cn } from '~/lib/utils/shadcn'
import { splitLink } from '~/lib/utils/split-view'

export const isExternal = (href: string) => href.startsWith('http')

// Whether the desktop side menu is folded to icons, kept per browser.
export const sideMenuStorageKey = 'side-menu-collapsed'

// A link in the desktop side menu: icon and name, or the icon alone when
// the menu is folded.
export const sideItemClassName = (isActive: boolean, isCollapsed: boolean) =>
  cn(
    'relative flex h-9 items-center gap-3 rounded-md border border-transparent px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
    isCollapsed && 'size-10 justify-center px-0',
    isActive &&
      'bg-background text-foreground shadow-xs hover:bg-background dark:border-input dark:bg-card/30 [&_svg]:text-primary',
  )

// Split view, opening with the current page and the start page in it.
export const splitMenu = (
  t: TFunction,
  pathname: string,
  isTall: boolean,
  user?: Pick<TUserResponse, 'startPage' | 'navOrder'> | null,
): TMenu => ({
  name: t('navigation.split'),
  href: splitLink(
    pathname,
    user?.startPage ?? readStartPage(),
    isTall,
    user?.navOrder,
  ),
  icon: Columns2,
})

export const userMenus = (t: TFunction): TMenu[] => [
  {
    name: t('navigation.settings'),
    href: '/settings',
    icon: Settings,
  },
  {
    name: t('navigation.referral'),
    href: '/referral',
    icon: UserPlus,
  },
  {
    name: t('navigation.reportIssues'),
    href: '/feedback',
    icon: Bug,
  },
  {
    name: t('navigation.trash'),
    href: '/trash',
    icon: Trash2,
  },
]

// Staff pages: Find account for anyone named as staff, Manage site for the owner.
export const staffMenus = (t: TFunction, staff?: TStaffResponse): TMenu[] => {
  if (!staff) return []
  const menus: TMenu[] = [
    {
      name: t('navigation.admin'),
      href: '/find-account',
      icon: Shield,
    },
  ]
  if (staff.role === 'owner')
    menus.push({
      name: t('navigation.owner'),
      href: '/manage-site',
      icon: Crown,
    })
  return menus
}

export const aboutMenus = (t: TFunction): TMenu[] => [
  {
    name: t('navigation.about'),
    href: '/about',
  },
  {
    name: t('navigation.help'),
    href: '/help',
  },
  {
    name: t('navigation.changelog'),
    href: '/changelog',
  },
  {
    name: t('navigation.privacyPolicy'),
    href: '/privacy',
  },
  {
    name: t('navigation.termsOfService'),
    href: '/terms',
  },
]
