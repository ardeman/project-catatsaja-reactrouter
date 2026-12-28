import { FirebaseError } from 'firebase/app'
import i18next from 'i18next'

// Firebase error codes mapped to `errors.*` keys in common.json.
const errorKeys: Record<string, string> = {
  'permission-denied': 'errors.permissionDenied',
  'functions/permission-denied': 'errors.permissionDenied',
  'functions/unauthenticated': 'errors.permissionDenied',
  'not-found': 'errors.notFound',
  'functions/not-found': 'errors.staffAccountMissing',
  'functions/invalid-argument': 'errors.staffInvalid',
  'functions/failed-precondition': 'errors.staffOwnerStays',
  unavailable: 'errors.offline',
  'functions/unavailable': 'errors.offline',
  'functions/internal': 'errors.unknown',
  'deadline-exceeded': 'errors.offline',
  'auth/network-request-failed': 'errors.offline',
  'resource-exhausted': 'errors.tooManyRequests',
  'functions/resource-exhausted': 'errors.feedbackTooMany',
  'auth/too-many-requests': 'errors.tooManyRequests',
  'auth/invalid-credential': 'errors.invalidCredential',
  'auth/wrong-password': 'errors.invalidCredential',
  'auth/user-not-found': 'errors.invalidCredential',
  'auth/invalid-email': 'errors.invalidEmail',
  'auth/email-already-in-use': 'errors.emailInUse',
  'auth/weak-password': 'errors.weakPassword',
  'auth/requires-recent-login': 'errors.recentLogin',
  'auth/popup-closed-by-user': 'errors.popupClosed',
  'auth/cancelled-popup-request': 'errors.popupClosed',
  'auth/credential-already-in-use': 'errors.credentialInUse',
  'auth/account-exists-with-different-credential': 'errors.accountExists',
  'auth/invalid-action-code': 'errors.invalidActionCode',
  'auth/expired-action-code': 'errors.expiredActionCode',
  'auth/user-disabled': 'errors.userDisabled',
  // End-to-end encryption (thrown by the app itself).
  'encryption/wrong-passphrase': 'errors.wrongPassphrase',
  'encryption/wrong-recovery-code': 'errors.wrongRecoveryCode',
  'encryption/passkey-failed': 'errors.passkeyFailed',
  'encryption/passkey-unsupported': 'errors.passkeyUnsupported',
  'encryption/locked': 'errors.encryptionLocked',
  'encryption/not-set-up': 'errors.encryptionNotSetUp',
  // Firebase AI Logic (Gemini), and what the app throws for its answers.
  'ai/limit': 'errors.aiLimit',
  'ai/monthly-limit': 'errors.aiMonthlyLimit',
  'fetch-error': 'errors.aiUnavailable',
  'api-not-enabled': 'errors.aiUnavailable',
  'response-error': 'errors.receiptUnreadable',
  'parse-failed': 'errors.receiptUnreadable',
  'invalid-content': 'errors.receiptUnreadable',
  'receipt/unreadable': 'errors.receiptUnreadable',
  'receipt/empty': 'errors.receiptEmpty',
  'image/unreadable': 'errors.imageUnreadable',
  'typed/unreadable': 'errors.typedUnreadable',
  'typed/empty': 'errors.typedEmpty',
  'note/unreadable': 'errors.noteUnreadable',
  'task/unreadable': 'errors.noteUnreadable',
  'dictation/unreadable': 'errors.noteUnreadable',
  'dictation/empty': 'errors.dictationEmpty',
  'dictation/microphone': 'errors.microphone',
  'dictation/unsupported': 'errors.dictationUnsupported',
  'photo/unreadable': 'errors.noteUnreadable',
  'photo/empty': 'errors.photoEmpty',
  'link/unreadable': 'errors.linkUnreadable',
  'link/empty': 'errors.linkEmpty',
  // A passkey prompt dismissed or timed out.
  NotAllowedError: 'errors.passkeyCancelled',
  // Change password (thrown by the app itself).
  'password/wrong-current': 'errors.wrongCurrentPassword',
  'staff/unavailable': 'errors.offline',
  'referral/unavailable': 'errors.offline',
  'feedback/unavailable': 'errors.offline',
  'account/unavailable': 'errors.offline',
  'account/staff': 'errors.accountStaff',
  'account/sign-in-again': 'errors.recentLogin',
}

// Codes the app throws itself, as the error's message.
const appCodes = [
  'encryption/',
  'ai/',
  'receipt/',
  'image/',
  'typed/',
  'note/',
  'task/',
  'dictation/',
  'photo/',
  'link/',
  'password/',
  'staff/',
  'referral/',
  'feedback/',
  'account/',
]

const codeOf = (error: unknown) => {
  if (error instanceof FirebaseError) {
    // Gemini's rate limit arrives as a fetch error with HTTP status 429.
    const { customErrorData } = error as {
      customErrorData?: { status?: number }
    }
    return customErrorData?.status === 429 ? 'ai/limit' : error.code
  }
  if (error instanceof DOMException) return error.name
  return error instanceof Error &&
    appCodes.some((prefix) => error.message.startsWith(prefix))
    ? error.message
    : ''
}

export const getErrorMessage = (error: unknown) =>
  i18next.t(errorKeys[codeOf(error)] ?? 'errors.unknown')
