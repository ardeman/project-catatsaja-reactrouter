import i18next from 'i18next'
import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'

import { fetchUserData } from '~/apis/firestore/user'
import { ScreenGuideProvider } from '~/components/base/screen-guide'
import { EncryptionGate } from '~/components/layouts/encryption-gate'
import { LookOnboarding } from '~/components/layouts/look-onboarding'
import { LookPreview } from '~/components/layouts/look-preview'
import { MaintenanceGate } from '~/components/layouts/maintenance-gate'
import { Navbar } from '~/components/layouts/navbar'
import { PullToRefresh } from '~/components/layouts/pull-to-refresh'
import { PushPrompt } from '~/components/layouts/push-prompt'
import { SplitPane } from '~/components/layouts/split-pane'
import { isLook } from '~/lib/constants/looks'
import { rememberStartPage } from '~/lib/constants/navigation'
import { useTheme } from '~/lib/contexts/theme'
import { useClaimPendingInvites } from '~/lib/hooks/use-claim-pending-invites'
import { useClaimReferral } from '~/lib/hooks/use-claim-referral'
import { useUserData } from '~/lib/hooks/use-get-user'
import { usePlan } from '~/lib/hooks/use-plan'
import { useRefreshUserData } from '~/lib/hooks/use-refresh-user-data'
import { useSendClaimedInvites } from '~/lib/hooks/use-send-claimed-invites'
import { forgetLook, rememberLook } from '~/lib/utils/look'
import { cn } from '~/lib/utils/shadcn'
import { isSplitPane, splitPath } from '~/lib/utils/split-view'

export const clientLoader = async () => {
  try {
    return await fetchUserData()
  } catch {
    return null
  }
}

// What the signed-in app does once per visit, in the background.
const Claims = () => {
  useClaimReferral()
  useClaimPendingInvites()
  useSendClaimedInvites()
  return null
}

const Main = () => {
  const { data: userData } = useUserData()
  const { hasPlus } = usePlan()
  const { pathname } = useLocation()
  const { setTheme, setSize, setStyle, setHasPlusLooks, setIsStylesActive } =
    useTheme()
  const savedTheme = userData?.theme
  const savedSize = userData?.size
  const savedStyle = isLook(userData?.style) ? userData.style : 'default'
  const savedLanguage = userData?.language
  const savedStartPage = userData?.startPage
  useRefreshUserData()

  useEffect(() => {
    setIsStylesActive(true)
    return () => setIsStylesActive(false)
  }, [setIsStylesActive])

  // Apply the saved appearance only when it changes (sign-in, saving). It
  // must not run on every render: the settings page previews other values,
  // and undoing them each render made the two fight (an endless loop).
  useEffect(() => {
    if (savedTheme) setTheme(savedTheme)
  }, [savedTheme, setTheme])

  useEffect(() => {
    if (savedSize) setSize(savedSize)
  }, [savedSize, setSize])

  useEffect(() => {
    setHasPlusLooks(hasPlus)
    if (!userData) return
    setStyle(savedStyle)
    // Keep the look in this browser only while Plus can use it, so the
    // next visit does not flash a look the account can no longer wear.
    if (hasPlus) rememberLook(savedStyle)
    else forgetLook()
  }, [hasPlus, savedStyle, setHasPlusLooks, setStyle, userData])

  useEffect(() => {
    if (savedLanguage && i18next.language !== savedLanguage)
      void i18next.changeLanguage(savedLanguage)
  }, [savedLanguage])

  // Kept in this browser too, so the installed app opens on it before the
  // profile loads (also after choosing it on another device).
  useEffect(() => {
    if (savedStartPage) rememberStartPage(savedStartPage)
  }, [savedStartPage])

  // In split view the page around the panes has the menu and asks the
  // one-time questions.
  if (isSplitPane())
    return (
      <ScreenGuideProvider>
        <main className="app-background isolate flex min-h-dvh w-full flex-col pb-4 md:pb-0">
          <SplitPane>
            <MaintenanceGate>
              <EncryptionGate>
                <Outlet />
              </EncryptionGate>
            </MaintenanceGate>
          </SplitPane>
        </main>
      </ScreenGuideProvider>
    )

  return (
    <ScreenGuideProvider>
      <Claims />
      <main
        className={cn(
          'app-background isolate flex min-h-dvh w-full flex-col pt-(--top-inset) pb-[calc(5rem+var(--nav-bottom))] md:flex-row md:pt-0 md:pb-0',
          // Split view has no bottom bar to keep clear of.
          pathname === splitPath && 'pb-[env(safe-area-inset-bottom)]',
        )}
      >
        <Navbar />
        <div className="flex min-w-0 flex-1 flex-col">
          <LookPreview />
          <PullToRefresh />
          <MaintenanceGate>
            <EncryptionGate>
              <LookOnboarding>
                <PushPrompt>
                  <Outlet />
                </PushPrompt>
              </LookOnboarding>
            </EncryptionGate>
          </MaintenanceGate>
        </div>
      </main>
    </ScreenGuideProvider>
  )
}

// Keeps the app's document (theme, language) when a signed-in page fails.
export { ErrorPage as ErrorBoundary } from '~/components/pages/error'

export default Main
