import { ReactNode } from 'react'

import { TEmailActionMode } from '~/lib/types/user'

export type TActionCardProperties = {
  title: string
  description: ReactNode
  children?: ReactNode
  footer?: ReactNode
}

export type TActionCheckingProperties = {
  title: string
}

export type TContinueLinkProperties = {
  variant?: 'default' | 'outline'
}

export type TActionFailedProperties = {
  description: string
  // Offer a new reset password link (an old one can't be used again).
  canRequestNew?: boolean
}

export type TResetPasswordProperties = {
  oobCode: string
}

export type TEmailActionProperties = {
  mode: TEmailActionMode
  oobCode: string
}
