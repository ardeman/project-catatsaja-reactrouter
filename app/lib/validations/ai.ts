import { z } from 'zod'

export const dictationSchema = z.object({
  text: z.string(),
})

export const photoTextSchema = z.object({
  text: z.string(),
})

// What a page became (`app/apis/ai/link-content.ts`); the title may be empty.
export const linkContentSchema = z.object({
  title: z.string(),
  text: z.string().min(1),
})
