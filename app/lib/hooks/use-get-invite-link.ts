import { useCallback } from 'react'

import { ensureReferralCode } from '~/apis/referral'
import { referralLink } from '~/lib/utils/referral'

// The link to send someone invited by email: the person's invite link, so
// signing up through it also counts as their referral. Without it (offline,
// Functions not deployed) the landing page.
export const useGetInviteLink = () =>
  useCallback(async () => {
    try {
      const { code } = await ensureReferralCode()
      return referralLink(code)
    } catch {
      return `${location.origin}/`
    }
  }, [])
