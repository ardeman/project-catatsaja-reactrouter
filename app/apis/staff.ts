import { httpsCallable } from 'firebase/functions'

import { functions } from '~/lib/configs/functions'
import {
  TStaffAccount,
  TStaffAccountPage,
  TStaffAccountPageSize,
  TStaffAccountSort,
  TStaffDelivery,
  TStaffLookup,
  TStaffOverview,
  TStaffOverviewHistory,
} from '~/lib/types/staff'

const call = async <TRequest, TResponse>(name: string, data: TRequest) => {
  if (!functions) throw new Error('staff/unavailable')
  const result = await httpsCallable<TRequest, TResponse>(functions, name)(data)
  return result.data
}

export const lookupStaffAccount = (email: string) =>
  call<{ email: string }, TStaffLookup>('staffLookup', { email })

export const listStaffAccounts = (request: {
  cursor?: string
  seen?: string[]
  sort: TStaffAccountSort
  limit: TStaffAccountPageSize
  search?: string
}) => call<typeof request, TStaffAccountPage>('staffListAccounts', request)

export const getStaffOverview = () =>
  call<Record<string, never>, TStaffOverview>('staffOverview', {})

export const getStaffOverviewHistory = () =>
  call<Record<string, never>, TStaffOverviewHistory>('staffOverviewHistory', {})

export const setStaffPlus = (request: {
  uid: string
  months?: 1 | 3 | 12
  endsAt?: string
}) => call<typeof request, { account: TStaffAccount }>('staffSetPlus', request)

export const revokeStaffPlus = (uid: string) =>
  call<{ uid: string }, { account: TStaffAccount }>('staffRevokePlus', { uid })

// Takes back the time one order added and cancels the inviter's share.
export const refundStaffPlus = (request: { uid: string; orderId: string }) =>
  call<
    typeof request,
    { account: TStaffAccount; deliveries: TStaffDelivery[] }
  >('staffRevokePlus', request)

export const setStaffMaintenance = (request: {
  maintenance: boolean
  message?: string
  until?: string | null
  minAppVersion?: number | null
}) => call<typeof request, { ok: true }>('staffSetMaintenance', request)

export const setStaffAdmin = (email: string, isAdmin: boolean) =>
  call<{ email: string; admin: boolean }, { ok: true }>('staffSetAdmin', {
    email,
    admin: isAdmin,
  })
