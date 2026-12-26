import { LucideIcon } from 'lucide-react'
import { HTMLAttributes, ReactNode } from 'react'
import { z } from 'zod'

import {
  cardColors,
  cardEmojis,
  cardPlusColors,
} from '~/lib/constants/card-style'
import { TPendingInviteResponse } from '~/lib/types/pending-invite'
import { TUserResponse } from '~/lib/types/user'
import { shareSchema } from '~/lib/validations/common'

export type TTime = {
  seconds: number
  nanoseconds: number
}

export type TShareForm = z.infer<ReturnType<typeof shareSchema>>

export type THandleSetPermission = {
  permission: 'read' | 'write' | 'delete'
  // Share an encrypted item with someone who hasn't turned encryption on:
  // it is stored plain again.
  allowPlain?: boolean
} & Pick<TUserResponse, 'uid'>

export type THandleDeletePermission = Pick<TUserResponse, 'uid' | 'email'>

// Who may read and write an item, or has been invited to.
export type TAccessLists = {
  read: string[]
  write: string[]
}

export type TPermissions = {
  read: string[]
  write: string[]
  // Invited and not accepted yet (shown as invited in the share dialog).
  invited?: TAccessLists
  // 'needsPlain': encrypted, and the person hasn't turned encryption on.
  // 'refused': they can't be invited by this person.
  handleShare: (
    parameters: THandleSetPermission,
  ) => Promise<
    'shared' | 'needsPlain' | 'refused' | 'failed' | undefined
  > | void
  handleUnshare: (parameters: Pick<THandleDeletePermission, 'uid'>) => void
  path?: string
  // The item, for inviting by email people who have no account yet.
  collection: TInvitation['name']
  id?: string
}

export type TParametersPermission = Pick<
  TUserResponse,
  'uid' | 'displayName' | 'photoURL' | 'email'
> & {
  // Unset for someone found by email who has no access yet.
  permission?: THandleSetPermission['permission']
  // Invited, and hasn't accepted yet.
  isInvited?: boolean
} & {
  handleDeletePermission: (parameters: THandleDeletePermission) => void
  handleSetPermission: (parameters: THandleSetPermission) => void
}

export type TParametersPendingInvite = {
  invite: TPendingInviteResponse
  handleSetPermission: (permission: 'read' | 'write') => void
  handleDelete: () => void
  handleShareLink: () => void
  // They signed up: their invitation can go now.
  handleSend: () => void
}

export type TActionProperties = {
  isOwner?: boolean
  isEditable?: boolean
  isPinned?: boolean
  // Archived by the person; with `handleArchive`, shows Archive / Restore.
  isArchived?: boolean
  handleArchive?: () => void
  className?: HTMLAttributes<HTMLDivElement>['className']
  handleDelete?: () => void
  handlePin?: () => void
  handleShare?: () => void
  handleUnlink?: () => void
  handleDuplicate?: () => void
  sharedCount?: number
  handleBack?: () => void
  isCreate?: boolean
  isLoading?: boolean
  disabled?: boolean
  handleToggleCheckAll?: () => void
  checkedAll?: boolean
  buttonClassName?: HTMLAttributes<HTMLButtonElement>['className']
  formId?: string
  // Undo and redo over the item's history (notes).
  handleUndo?: () => void
  handleRedo?: () => void
  canUndo?: boolean
  canRedo?: boolean
  // Shows or hides the text formatting row (notes).
  handleToggleFormat?: () => void
  isFormatting?: boolean
  // Opens or closes the floating calculator (finance books).
  handleToggleCalculator?: () => void
  isCalculating?: boolean
  // More buttons (such as a menu), drawn with the bar's button style.
  extra?: (buttonClassName: string) => ReactNode
  // The card's colour and emoji; with `handleCardStyle`, shows the picker
  // to people who can edit.
  cardStyle?: TCardStyle
  handleCardStyle?: (cardStyle: TCardStyle) => void
}

export type TMenu = {
  name: string
  href: string
  icon?: LucideIcon
}

// An item someone shared with the person, waiting for them to accept.
export type TInvitation = {
  name: 'notes' | 'tasks' | 'finances' | 'healthLogs'
  id: string
  owner: string
  // The item's title (a health log's name); empty when it has none.
  title: string
  access: 'read' | 'write'
  isEncrypted: boolean
}

export type TLiveSubscription<T> = (
  uid: string,
  onData: (data: T) => void,
  onError: (error: unknown) => void,
) => () => void

// A card's colour and background emoji, chosen by the owner or a writer and
// seen by everyone the item is shared with (stored with the content, so
// encrypted on an encrypted item).
export type TCardStyle = {
  color?: (typeof cardColors | typeof cardPlusColors)[number]
  emoji?: (typeof cardEmojis)[number]
  // Shows the emoji's animated picture, where there is one (Plus).
  animated?: boolean
}
