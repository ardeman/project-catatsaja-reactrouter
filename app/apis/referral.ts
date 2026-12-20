import { httpsCallable } from 'firebase/functions'

import { functions } from '~/lib/configs/functions'

type TReferralEarning = {
  orderId: string
  months: number
  share: number
  status: 'holding' | 'payable' | 'paid' | 'void'
  payableAt: string | null
}

export type TMyReferral = {
  code: string | null
  days: number
  percent: number
  invited: number
  rewarded: number
  people: { name: string; rewarded: boolean }[]
  earnings: TReferralEarning[]
  holding: number
  payable: number
  paid: number
}

export type TStaffReferralShare = {
  orderId: string
  referrerEmail: string
  buyerEmail: string
  months: number
  share: number
  status: 'holding' | 'payable' | 'paid' | 'void'
  payableAt: string | null
}

const call = async <TRequest, TResponse>(name: string, data: TRequest) => {
  if (!functions) throw new Error('referral/unavailable')
  const result = await httpsCallable<TRequest, TResponse>(functions, name)(data)
  return result.data
}

export const ensureReferralCode = () =>
  call<Record<string, never>, { code: string }>('ensureReferralCode', {})

export const claimReferral = () =>
  call<Record<string, never>, { waiting: boolean }>('claimReferral', {})

export const getMyReferral = () =>
  call<Record<string, never>, TMyReferral>('myReferral', {})

export const listReferralShares = () =>
  call<Record<string, never>, { shares: TStaffReferralShare[] }>(
    'staffReferralShares',
    {},
  )

export const markReferralPaid = (orderId: string) =>
  call<{ orderId: string }, { ok: true }>('staffMarkReferralPaid', { orderId })
