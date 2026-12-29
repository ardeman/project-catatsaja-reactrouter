import { useState } from 'react'
import { useNavigate } from 'react-router'

import { PlusInfo } from '~/components/base/plus-info'
import {
  Notifications,
  useNotifications,
} from '~/components/layouts/notifications'
import { useLogout } from '~/lib/hooks/use-logout'

import { AccountMenu } from './account-menu'

// The notifications and the account in split view, which has no side menu
// or bottom bar.
export const SplitMenu = () => {
  const navigate = useNavigate()
  const { mutate: mutateLogout } = useLogout()
  const notifications = useNotifications()
  const [isPlusOpen, setIsPlusOpen] = useState(false)

  return (
    <>
      <Notifications
        notifications={notifications}
        className="size-8"
      />
      <AccountMenu
        isCollapsed
        hasAllPages
        side="bottom"
        className="size-8 shrink-0 rounded-full"
        onOpenPlus={() => setIsPlusOpen(true)}
        onSignOut={() => {
          mutateLogout()
          void navigate('/', { replace: true })
        }}
      />
      <PlusInfo
        open={isPlusOpen}
        setOpen={setIsPlusOpen}
      />
    </>
  )
}
