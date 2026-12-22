import { z } from 'zod'

import { TLook } from '~/lib/constants/looks'
import { TMenuSide, TNavPage } from '~/lib/constants/navigation'
import { Theme, Size } from '~/lib/contexts/theme'
import { TDateFormat, TWeekStart } from '~/lib/types/date'
import { TBmiStandard, TLabUnits } from '~/lib/types/health'
import { TCurrencyFormatRequest } from '~/lib/types/settings'
import {
  changePasswordSchema,
  emailSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from '~/lib/validations/user'

import { TTime } from './common'

export type TSignInRequest = z.infer<ReturnType<typeof signInSchema>>
export type TSignUpRequest = z.infer<ReturnType<typeof signUpSchema>>
export type TEmailRequest = z.infer<ReturnType<typeof emailSchema>>
export type TChangePasswordRequest = z.infer<
  ReturnType<typeof changePasswordSchema>
>
export type TResetPasswordRequest = z.infer<
  ReturnType<typeof resetPasswordSchema>
>
export type TConfirmPasswordResetRequest = {
  oobCode: string
  password: string
}

// What a link in an account email asks for (`mode` in the link).
export type TEmailActionMode =
  'verifyEmail' | 'verifyAndChangeEmail' | 'recoverEmail'

// The account's email, and for an email change, the one it replaces.
export type TActionCodeResponse = {
  email: string
  previousEmail?: string
}

export type TUserResponse = {
  uid: string
  email: string
  displayName: string
  photoURL: string
  createdAt: TTime
  updatedAt: TTime
  defaultCurrency?: string
  numberFormat?: string
  language?: string
  theme?: Theme
  size?: Size
  style?: TLook
  // Set when the new-account look step is finished. The trial marker
  // `plusTrial` is written only by the server.
  lookOnboardingDone?: boolean
  plusTrial?: boolean
  dateFormat?: TDateFormat
  // First day of the calendar week. Missing follows the language.
  weekStartsOn?: TWeekStart
  currencyFormat?: TCurrencyFormatRequest
  // Main pages in the person's order, and the one the app opens on.
  navOrder?: TNavPage[]
  startPage?: TNavPage
  // The edge the desktop side menu sits on (left when unset).
  menuSide?: TMenuSide
  // How health values are judged and shown.
  // End-to-end encryption: the public key once it is turned on, and whether
  // the account must set it up (new accounts).
  publicKey?: string
  encryptionRequired?: boolean
  // The email its `userLookup` entry is filed under.
  lookupEmail?: string
  // Agreed that AI features send what they work on to Google (Gemini).
  aiConsent?: boolean
  // The newest release (changelog date) the person has seen in the
  // notifications.
  seenRelease?: string
  bmiStandard?: TBmiStandard
  labUnits?: TLabUnits
  // Catat Saja Plus and when it ends: written only by a server (a payment)
  // or by hand in the Firebase console, never by the app.
  plan?: 'plus'
  planEndsAt?: TTime
}
