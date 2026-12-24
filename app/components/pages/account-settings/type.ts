// The part of a hook that asks for the account's sign-in again.
export type TSignInAgain = {
  needsPassword: boolean
  hasSignedInAgain: boolean
  isPending: boolean
  signInAgain: () => Promise<unknown>
}
