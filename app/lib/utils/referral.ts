const storageKey = 'referral-code'
const alphabet = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/

const normalizeReferralCode = (value: string | null | undefined) => {
  const code = value?.trim().toUpperCase() ?? ''
  return alphabet.test(code) ? code : undefined
}

// Keeps the invite code from the link until the new account is created.
export const rememberReferralCode = (value: string | null | undefined) => {
  const code = normalizeReferralCode(value)
  if (!code) return
  try {
    sessionStorage.setItem(storageKey, code)
  } catch {
    // Storage blocked: the sign-up link can still carry the code.
  }
  return code
}

export const savedReferralCode = () => {
  try {
    return normalizeReferralCode(sessionStorage.getItem(storageKey))
  } catch {
    return
  }
}

export const forgetReferralCode = () => {
  try {
    sessionStorage.removeItem(storageKey)
  } catch {
    // Already gone.
  }
}

export const referralLink = (code: string) =>
  `${location.origin}/auth/sign-up?ref=${code}`
