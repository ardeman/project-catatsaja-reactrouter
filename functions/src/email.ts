import { logger } from 'firebase-functions'
import { defineSecret } from 'firebase-functions/params'

// Emails sent with Cloudflare Email Sending. Set both secrets in Secret
// Manager before deploying, and list them in `secrets` of every function
// that sends.
const emailToken = defineSecret('CLOUDFLARE_EMAIL_TOKEN')
const emailAccount = defineSecret('CLOUDFLARE_ACCOUNT_ID')
export const emailSecrets = [emailToken, emailAccount]

export const SITE = 'https://catatsaja.ardeman.com'
const FROM = { address: 'noreply@catatsaja.ardeman.com', name: 'Catat Saja' }

export type TEmail = {
  to: string
  replyTo?: string
  subject: string
  text: string
  html: string
}

// Whether Cloudflare accepted the email. A refusal is logged, never thrown.
export const sendEmail = async ({ to, replyTo, ...words }: TEmail) => {
  try {
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${emailAccount.value()}/email/sending/send`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${emailToken.value()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to,
          from: FROM,
          ...(replyTo && { reply_to: replyTo }),
          ...words,
        }),
      },
    )
    let body: { success?: boolean; errors?: unknown } | undefined
    try {
      body = (await response.json()) as typeof body
    } catch {
      // Not JSON: refused below by its status.
    }
    if (response.ok && body?.success) return true
    logger.error('Email refused', response.status, body?.errors)
  } catch (error) {
    logger.error('Email failed', error)
  }
  return false
}
