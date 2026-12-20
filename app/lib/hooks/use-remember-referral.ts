import { useEffect, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router'

import { readReferralCode, rememberReferralCode } from '~/lib/utils/referral'

const subscribe = () => () => {}
const noInviteCode = () => ''

// An invite link carries `?ref=`. Keep the code until the account is made.
export const useRememberReferral = () => {
  const location = useLocation()
  useEffect(() => {
    rememberReferralCode(new URLSearchParams(location.search).get('ref'))
  }, [location.search])
}

// Public pages are prerendered without a query string, so the invite code
// is read only in the browser. The URL is enough on the first paint;
// sessionStorage covers a later visit to sign-up.
export const useInviteCode = () => {
  const location = useLocation()
  return useSyncExternalStore(
    subscribe,
    () =>
      readReferralCode(new URLSearchParams(location.search).get('ref')) ?? '',
    noInviteCode,
  )
}
