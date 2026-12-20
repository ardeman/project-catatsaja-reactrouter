// Referral rewards. Both sides get 7 days of Plus once the new account's
// email is verified. A later Plus purchase by that account credits the
// referrer 20% of the catalog price, held for the 7-day refund window.

export const REFERRAL_DAYS = 7
export const SHARE_PERCENT = 20
export const CLAIM_WINDOW_MS = 30 * 24 * 60 * 60 * 1000
export const REFUND_HOLD_MS = 7 * 24 * 60 * 60 * 1000

// Catalog prices in rupiah, matching Dahlunas (1 / 3 / 12 months).
const plusPrices: Record<number, number> = {
  1: 19_000,
  3: 49_000,
  12: 149_000,
}

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export const normalizeReferralCode = (value: unknown) => {
  if (typeof value !== 'string') return
  const code = value.trim().toUpperCase()
  if (
    !/^[A-Z2-9]{8}$/.test(code) ||
    [...code].some((character) => !alphabet.includes(character))
  )
    return
  return code
}

export const referralShare = (months: number) => {
  const price = plusPrices[months]
  if (price === undefined) return
  return {
    price,
    share: Math.round((price * SHARE_PERCENT) / 100),
  }
}

// A share is payable once the refund window has passed; paid and void stay.
export const referralShareStatus = (
  status: unknown,
  payableAt: Date | undefined,
  now: Date,
) => {
  if (status === 'paid' || status === 'void') return status
  return payableAt && payableAt <= now ? 'payable' : 'holding'
}

export const extendByDays = (
  now: Date,
  current: Date | undefined,
  days: number,
) => {
  const start = current !== undefined && current > now ? current : now
  return new Date(start.getTime() + days * 24 * 60 * 60 * 1000)
}
