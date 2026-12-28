import { z } from 'zod'

import { linkContentSchema } from '~/lib/validations/ai'

// Dictation, reading a photo and reading a link write running text (notes)
// or one item per line (task lists).
export type TDictationKind = 'text' | 'list'

export type TLinkContent = z.infer<typeof linkContentSchema>
