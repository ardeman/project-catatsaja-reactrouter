import { TFunction } from 'i18next'
import { z } from 'zod'
export const shareSchema = (t: TFunction) =>
  z.object({
    user: z.string().min(1, {
      error: t('zod:errors.invalid_type_received_null'),
    }),
  })

// An address someone without an account can be invited at (firestore.rules
// checks the same shape).
export const inviteEmailSchema = z.email()
