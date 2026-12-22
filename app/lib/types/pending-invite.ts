import { TInvitation, TTime } from '~/lib/types/common'

// Someone invited by email who has no account yet. Once they sign in with
// that address (verified) their id is on it (`uid`), and the owner's app
// invites them as usual.
export type TPendingInviteResponse = {
  id: string
  owner: string
  email: string
  collection: TInvitation['name']
  item: string
  permission: 'read' | 'write'
  uid?: string
  // Set by the Cloud Function that emails the address: 'skipped' when a
  // limit held it back (the person can still be sent the link).
  emailStatus?: 'sent' | 'skipped' | 'failed'
  createdAt?: TTime
}

export type TCreatePendingInviteRequest = Pick<
  TPendingInviteResponse,
  'collection' | 'item' | 'email' | 'permission'
> & { lang: 'en' | 'id' }

export type TUpdatePendingInviteRequest = Pick<
  TPendingInviteResponse,
  'id' | 'permission'
>
