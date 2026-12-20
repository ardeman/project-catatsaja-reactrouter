import { useEffect } from 'react'
import { useLocation } from 'react-router'

import { rememberReferralCode } from '~/lib/utils/referral'

// An invite link carries `?ref=`. Keep the code until the account is made.
export const useRememberReferral = () => {
  const location = useLocation()
  useEffect(() => {
    rememberReferralCode(new URLSearchParams(location.search).get('ref'))
  }, [location.search])
}
